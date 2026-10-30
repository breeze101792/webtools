import json
import os
from datetime import datetime, timezone

from werkzeug.security import generate_password_hash

from . import config
from .apps import APPS
from .util import atomic_write_json

SETTINGS_VERSION = 1
APPS_KEY = "apps"
DEFAULT_APP_SETTINGS = {"root": None, "last_tool": None, "folders": []}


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
    return {"version": SETTINGS_VERSION, APPS_KEY: {}}


def _normalise_app_settings(payload):
    if not isinstance(payload, dict):
        return dict(DEFAULT_APP_SETTINGS)
    root = payload.get("root") if isinstance(payload.get("root"), str) else None
    last_tool = (
        payload.get("last_tool") if isinstance(payload.get("last_tool"), str) else None
    )
    raw_folders = payload.get("folders")
    folders = []
    if isinstance(raw_folders, list):
        for entry in raw_folders:
            if isinstance(entry, str) and entry and entry not in folders:
                folders.append(entry)
    return {"root": root, "last_tool": last_tool, "folders": folders}


def _migrate_legacy(payload):
    """Move pre-portal top-level root/last_tool keys under the first app."""
    if not any(key in payload for key in DEFAULT_APP_SETTINGS):
        return None
    migrated = _empty_document()
    migrated[APPS_KEY][APPS[0].slug] = _normalise_app_settings(payload)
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
    apps = payload.get(APPS_KEY)
    if isinstance(apps, dict):
        document[APPS_KEY] = {
            slug: _normalise_app_settings(values) for slug, values in apps.items()
        }
    return document


def get_app_settings(slug):
    document = _load_document()
    return _normalise_app_settings(document[APPS_KEY].get(slug))


def update_app_settings(slug, changes):
    document = _load_document()
    current = _normalise_app_settings(document[APPS_KEY].get(slug))
    current.update(changes)
    document[APPS_KEY][slug] = current
    atomic_write_json(settings_path(), document)
    return current
