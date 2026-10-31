from flask import Blueprint, redirect, render_template, url_for

from .. import auth, config, layout
from ..apps import app_entries

bp = Blueprint("pages", __name__)


def _home_layout(entries):
    known = [entry["slug"] for entry in entries]
    document = layout.load(known)
    groups, ungrouped = layout.build_sections(document, entries)
    return groups, ungrouped


def _settings_guard():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    return None


@bp.get("/")
def index():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    entries = app_entries()
    groups, ungrouped = _home_layout(entries)
    return render_template(
        "index.html",
        groups=groups,
        ungrouped=ungrouped,
        has_groups=bool(groups),
        max_groups=config.MAX_LAYOUT_GROUPS,
    )


@bp.get("/settings")
def settings():
    response = _settings_guard()
    if response:
        return response
    return redirect(url_for("pages.settings_general"))


@bp.get("/settings/general")
def settings_general():
    response = _settings_guard()
    if response:
        return response
    entries = app_entries()
    return render_template(
        "settings_general.html",
        settings_page="general",
        version=config.APP_VERSION,
        app_count=len(entries),
        max_brand_len=config.MAX_BRAND_LEN,
        data_dir=str(config.data_dir()),
    )


@bp.get("/settings/apps")
def settings_apps():
    response = _settings_guard()
    if response:
        return response
    return render_template("settings_apps.html", settings_page="apps")


@bp.get("/settings/groups")
def settings_groups():
    response = _settings_guard()
    if response:
        return response
    return redirect(url_for("pages.settings_apps"))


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
