from flask import Blueprint, redirect, render_template, url_for

from ... import auth
from ..icons import icon_url
from . import NAME, SLUG

bp = Blueprint("calculator", __name__, url_prefix=f"/apps/{SLUG}")


@bp.get("", strict_slashes=False)
def page():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    return render_template(
        "apps/calculator.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
    )
