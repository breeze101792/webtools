from flask import Blueprint, render_template, request

from ... import auth, db
from ...util import err, ok
from ..icons import icon_url
from . import NAME, SLUG

bp = Blueprint("scratchpad", __name__, url_prefix=f"/apps/{SLUG}")

DEFAULT_SETTINGS = {"text": ""}
MAX_TEXT_LENGTH = 100_000


def _text():
    raw = db.get_app_settings(SLUG, DEFAULT_SETTINGS).get("text")
    return raw if isinstance(raw, str) else ""


@bp.get("", strict_slashes=False)
@auth.login_required
def page():
    return render_template(
        "apps/scratchpad.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
        text=_text(),
    )


@bp.get("/api/note")
@auth.login_required
def get_note():
    return ok({"text": _text()})


@bp.put("/api/note")
@auth.login_required
def put_note():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("text"), str):
        return err("A text string is required", 400)

    text = payload["text"]
    if len(text) > MAX_TEXT_LENGTH:
        return err(f"Note is limited to {MAX_TEXT_LENGTH} characters", 400)

    db.update_app_settings(SLUG, {"text": text})
    return ok({"text": text})
