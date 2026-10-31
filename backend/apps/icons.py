from flask import url_for


def icon_filename(slug):
    return f"img/apps/{slug}.svg"


def icon_url(slug):
    return url_for("static", filename=icon_filename(slug))
