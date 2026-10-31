import re

from flask import Blueprint, request

from .. import auth, config, db, layout
from ..apps import APPS, app_entries
from ..util import err, ok

bp = Blueprint("portal", __name__, url_prefix="/api")

KNOWN_SLUG_ORDER = [entry.slug for entry in APPS]
KNOWN_SLUGS = frozenset(KNOWN_SLUG_ORDER)
BRAND_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")
PORTAL_KEYS = frozenset({"title", "layout"})


def _portal_payload(stored=None):
    source = stored if isinstance(stored, dict) else db.get_portal_settings()
    return {
        "title": source.get("title", db.DEFAULT_BRAND),
        "layout": layout.normalize(source.get("layout"), KNOWN_SLUG_ORDER),
    }


def _title_error(value):
    if not isinstance(value, str):
        return "A title is required"
    title = value.strip()
    if not title or len(title) > config.MAX_BRAND_LEN:
        return f"Title must be 1-{config.MAX_BRAND_LEN} characters"
    if BRAND_CONTROL_CHARS.search(title):
        return "Title contains control characters"
    return None


@bp.get("/apps")
@auth.login_required
def apps():
    entries = app_entries()
    document = layout.load(KNOWN_SLUG_ORDER)
    return ok({"apps": layout.ordered_entries(document, entries)})


@bp.get("/settings/portal")
@auth.login_required
def get_portal():
    return ok({"portal": _portal_payload()})


@bp.put("/settings/portal")
@auth.login_required
def update_portal():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return err("A JSON object is required", 400)

    for key in payload:
        if key not in PORTAL_KEYS:
            return err(f"Unknown field: {key}", 400)
    if not payload:
        return err("At least one of title or layout is required", 400)

    changes = {}

    if "title" in payload:
        message = _title_error(payload["title"])
        if message:
            return err(message, 400)
        changes["title"] = payload["title"].strip()

    if "layout" in payload:
        try:
            changes["layout"] = layout.validate(payload["layout"], KNOWN_SLUG_ORDER)
        except layout.LayoutError as exc:
            return err(str(exc), 400)

    current = db.update_portal_settings(changes)
    return ok({"portal": _portal_payload(current)})


@bp.get("/settings/export")
@auth.login_required
def export_settings():
    document = db.export_settings()
    portal = document["portal"]
    portal["layout"] = layout.normalize(portal.get("layout"), KNOWN_SLUG_ORDER)
    apps = document["apps"]
    document["apps"] = {
        slug: values for slug, values in apps.items() if slug in KNOWN_SLUGS
    }
    return ok({"settings": document})


@bp.post("/settings/import")
@auth.login_required
def import_settings():
    payload = request.get_json(silent=True)
    document = payload.get("settings") if isinstance(payload, dict) else None
    if not isinstance(document, dict):
        return err("A settings document is required", 400)

    apps = document.get("apps")
    if isinstance(apps, dict):
        unknown = set(apps) - KNOWN_SLUGS
        if unknown:
            return err("Settings contain an unknown app", 400)

    portal = document.get("portal")
    if isinstance(portal, dict):
        unknown = set(portal) - PORTAL_KEYS
        if unknown:
            return err("Settings contain an unknown portal field", 400)
        if "title" in portal:
            message = _title_error(portal["title"])
            if message:
                return err(f"Settings contain an invalid title: {message}", 400)
            portal["title"] = portal["title"].strip()
        if "layout" in portal:
            try:
                portal["layout"] = layout.validate(
                    portal["layout"], KNOWN_SLUG_ORDER
                )
            except layout.LayoutError as exc:
                return err(f"Settings contain an invalid layout: {exc}", 400)

    try:
        db.import_settings(document)
    except ValueError as exc:
        return err(str(exc), 400)

    return ok({"imported": True})
