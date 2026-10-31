from flask import Blueprint, redirect, render_template, url_for

from .. import auth, config, layout
from ..apps import app_entries

bp = Blueprint("pages", __name__)


def _home_layout(entries):
    known = [entry["slug"] for entry in entries]
    document = layout.load(known)
    groups, ungrouped = layout.build_sections(document, entries)
    return groups, ungrouped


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
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    entries = app_entries()
    known = [entry["slug"] for entry in entries]
    document = layout.load(known)
    return render_template(
        "settings.html",
        version=config.APP_VERSION,
        app_count=len(entries),
        group_count=len(document["groups"]),
        ungrouped_count=len(document["ungrouped"]),
        max_groups=config.MAX_LAYOUT_GROUPS,
        data_dir=str(config.data_dir()),
    )


@bp.get("/settings/groups")
def settings_groups():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    return render_template("groups.html", max_groups=config.MAX_LAYOUT_GROUPS)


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
