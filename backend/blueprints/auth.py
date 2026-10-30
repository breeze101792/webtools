import re

from flask import Blueprint, current_app, request, session
from werkzeug.security import check_password_hash

from .. import auth, config, db
from ..util import err, ok

bp = Blueprint("auth_api", __name__, url_prefix="/api/auth")

CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")
UNKNOWN_CREDENTIALS = "Wrong username or password"
CORRUPT_ACCOUNT = "Account storage is unreadable"


def _json_body():
    payload = request.get_json(silent=True)
    return payload if isinstance(payload, dict) else None


@bp.get("/status")
def status():
    try:
        configured = db.load_users() is not None
    except db.CorruptState:
        configured = True
    username = session.get("username")
    return ok(
        {
            "configured": configured,
            "authenticated": bool(username),
            "username": username,
        }
    )


@bp.post("/setup")
def setup():
    try:
        existing = db.load_users()
        corrupt = False
    except db.CorruptState:
        existing = None
        corrupt = True

    if corrupt or existing is not None:
        return err("Already configured", 409)

    payload = _json_body()
    if payload is None:
        return err("Invalid request body", 400)

    username = payload.get("username")
    password = payload.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return err("Username and password are required", 400)

    username = username.strip()
    if (
        not username
        or len(username) > config.MAX_USERNAME_LEN
        or CONTROL_CHARS.search(username)
    ):
        return err("Invalid username", 400)
    if len(password) < config.MIN_PASSWORD_LENGTH:
        return err(
            f"Password must be at least {config.MIN_PASSWORD_LENGTH} characters", 400
        )
    if len(password) > config.MAX_PASSWORD_LENGTH:
        return err("Password is too long", 400)

    db.create_user(username, password)
    session.clear()
    session["username"] = username
    return ok({"username": username})


@bp.post("/login")
def login():
    payload = _json_body()
    if payload is None:
        return err("Invalid request body", 400)

    username = payload.get("username")
    password = payload.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return err("Username and password are required", 400)

    try:
        user = db.load_users()
    except db.CorruptState:
        current_app.logger.exception("users.json is corrupt")
        return err(CORRUPT_ACCOUNT, 500)

    if (
        user is None
        or user["username"] != username.strip()
        or not check_password_hash(user["password_hash"], password)
    ):
        return err(UNKNOWN_CREDENTIALS, 401)

    session.clear()
    session["username"] = user["username"]
    return ok({"username": user["username"]})


@bp.post("/logout")
@auth.login_required
def logout():
    session.clear()
    return ok({})
