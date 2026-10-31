import re

from flask import Blueprint, request

from .. import auth, config, db
from ..apps import APPS, app_entries
from ..util import err, ok

bp = Blueprint("portal", __name__, url_prefix="/api")

KNOWN_SLUGS = frozenset(entry.slug for entry in APPS)
BRAND_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


@bp.get("/apps")
@auth.login_required
def apps():
    return ok({"apps": app_entries()})


@bp.put("/settings/portal")
@auth.login_required
def update_portal():
    payload = request.get_json(silent=True)
    title = payload.get("title") if isinstance(payload, dict) else None
    if not isinstance(title, str):
        return err("A title is required", 400)

    title = title.strip()
    if not title or len(title) > config.MAX_BRAND_LEN:
        return err(f"Title must be 1-{config.MAX_BRAND_LEN} characters", 400)
    if BRAND_CONTROL_CHARS.search(title):
        return err("Title contains control characters", 400)

    db.update_portal_settings({"title": title})
    return ok({"portal": db.get_portal_settings()})


@bp.get("/settings/export")
@auth.login_required
def export_settings():
    return ok({"settings": db.export_settings()})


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

    try:
        db.import_settings(document)
    except ValueError as exc:
        return err(str(exc), 400)

    return ok({"imported": True})
