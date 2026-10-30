from flask import Blueprint, redirect, render_template, url_for

from .. import auth, config
from ..apps import app_entries

bp = Blueprint("pages", __name__)


@bp.get("/")
def index():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    return render_template(
        "index.html",
        username=auth.current_user(),
        apps=app_entries(),
    )


@bp.get("/login")
def login():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if auth.current_user():
        return redirect(url_for("pages.index"))
    return render_template("login.html")


@bp.get("/setup")
def setup():
    if auth.configured():
        return redirect(url_for("pages.login"))
    return render_template("setup.html", min_password_length=config.MIN_PASSWORD_LENGTH)
