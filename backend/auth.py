from functools import wraps

from flask import current_app, redirect, request, session, url_for

from . import db
from .util import err, wants_json


def configured():
    try:
        return db.load_users() is not None
    except db.CorruptState:
        current_app.logger.exception("users.json is corrupt; refusing setup")
        return True


def current_user():
    return session.get("username")


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not current_user():
            if wants_json(request.path):
                return err("Authentication required", 401)
            return redirect(url_for("pages.login"))
        return view(*args, **kwargs)

    return wrapped
