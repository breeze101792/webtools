import json
import os
import threading
from datetime import datetime, timezone

from werkzeug.security import generate_password_hash

from . import config
from .util import atomic_write_json

SETTINGS_VERSION = 1
APPS_KEY = "apps"
PORTAL_KEY = "portal"
DEFAULT_BRAND = "Web Tools"
LEGACY_APP_SLUG = "html-render"
LEGACY_KEYS = ("root", "last_tool")

_SETTINGS_LOCK = threading.RLock()


class CorruptState(Exception):
    pass


def users_path():
    return os.path.join(str(config.data_dir()), config.USERS_FILE)


def settings_path():
    return os.path.join(str(config.data_dir()), config.SETTINGS_FILE)


def load_users():
    path = users_path()
    if not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as handle:
            payload = json.load(handle)
    except (OSError, ValueError) as exc:
        raise CorruptState(str(exc)) from exc
    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("username"), str)
        or not payload["username"]
        or not isinstance(payload.get("password_hash"), str)
        or not payload["password_hash"]
    ):
        raise CorruptState("users.json is malformed")
    return payload


def create_user(username, password):
    payload = {
        "username": username,
        "password_hash": generate_password_hash(password),
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    atomic_write_json(users_path(), payload)
    return payload


def _empty_document():
    return {"version": SETTINGS_VERSION, PORTAL_KEY: {}, APPS_KEY: {}}


def _migrate_legacy(payload):
    """Move pre-portal top-level root/last_tool keys under the HTML Renderer."""
    if not any(key in payload for key in LEGACY_KEYS):
        return None
    migrated = _empty_document()
    migrated[APPS_KEY][LEGACY_APP_SLUG] = {
        key: payload[key] for key in LEGACY_KEYS if key in payload
    }
    return migrated


def _load_document():
    try:
        with open(settings_path(), encoding="utf-8") as handle:
            payload = json.load(handle)
    except (OSError, ValueError):
        return _empty_document()

    if not isinstance(payload, dict):
        return _empty_document()

    migrated = _migrate_legacy(payload)
    if migrated is not None:
        atomic_write_json(settings_path(), migrated)
        return migrated

    document = _empty_document()
    portal = payload.get(PORTAL_KEY)
    if isinstance(portal, dict):
        document[PORTAL_KEY] = dict(portal)
    apps = payload.get(APPS_KEY)
    if isinstance(apps, dict):
        document[APPS_KEY] = {
            slug: dict(values) for slug, values in apps.items() if isinstance(values, dict)
        }
    return document


def get_portal_settings(defaults=None):
    settings = {"title": DEFAULT_BRAND}
    if defaults is not None:
        settings.update(defaults)
    document = _load_document()
    stored = document[PORTAL_KEY]
    if isinstance(stored, dict):
        settings.update(stored)
    return settings


def update_portal_settings(changes):
    with _SETTINGS_LOCK:
        document = _load_document()
        stored = document[PORTAL_KEY]
        current = dict(stored) if isinstance(stored, dict) else {}
        current.update(changes)
        document[PORTAL_KEY] = current
        atomic_write_json(settings_path(), document)
        return current


def get_app_settings(slug, defaults=None):
    document = _load_document()
    settings = dict(defaults or {})
    stored = document[APPS_KEY].get(slug)
    if isinstance(stored, dict):
        settings.update(stored)
    return settings


def export_settings():
    return _load_document()


def import_settings(document):
    if not isinstance(document, dict):
        raise ValueError("Settings must be a JSON object")
    if document.get("version") != SETTINGS_VERSION:
        raise ValueError(f"Settings version must be {SETTINGS_VERSION}")
    portal = document.get(PORTAL_KEY, {})
    if not isinstance(portal, dict):
        raise ValueError("Settings portal entry must be an object")

    apps = document.get(APPS_KEY)
    if not isinstance(apps, dict):
        raise ValueError("Settings must contain an apps object")

    cleaned = {}
    for slug, values in apps.items():
        if not isinstance(slug, str) or not slug:
            raise ValueError("Every app key must be a non-empty string")
        if not isinstance(values, dict):
            raise ValueError("Every app entry must be an object")
        cleaned[slug] = values

    payload = {"version": SETTINGS_VERSION, PORTAL_KEY: portal, APPS_KEY: cleaned}
    with _SETTINGS_LOCK:
        atomic_write_json(settings_path(), payload)
    return payload


def update_app_settings(slug, changes):
    with _SETTINGS_LOCK:
        document = _load_document()
        stored = document[APPS_KEY].get(slug)
        current = dict(stored) if isinstance(stored, dict) else {}
        current.update(changes)
        document[APPS_KEY][slug] = current
        atomic_write_json(settings_path(), document)
        return current
