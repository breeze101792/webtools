from dataclasses import dataclass

from flask import Blueprint, url_for

from . import calculator, host_info, html_render, scratchpad, timezone
from .calculator.blueprint import bp as calculator_bp
from .host_info.blueprint import bp as host_info_bp
from .html_render.blueprint import bp as html_render_bp
from .icons import icon_url
from .scratchpad.blueprint import bp as scratchpad_bp
from .timezone.blueprint import bp as timezone_bp


@dataclass(frozen=True)
class PortalApp:
    slug: str
    name: str
    description: str
    blueprint: Blueprint


APPS = (
    PortalApp(
        slug=html_render.SLUG,
        name=html_render.NAME,
        description=html_render.DESCRIPTION,
        blueprint=html_render_bp,
    ),
    PortalApp(
        slug=scratchpad.SLUG,
        name=scratchpad.NAME,
        description=scratchpad.DESCRIPTION,
        blueprint=scratchpad_bp,
    ),
    PortalApp(
        slug=host_info.SLUG,
        name=host_info.NAME,
        description=host_info.DESCRIPTION,
        blueprint=host_info_bp,
    ),
    PortalApp(
        slug=timezone.SLUG,
        name=timezone.NAME,
        description=timezone.DESCRIPTION,
        blueprint=timezone_bp,
    ),
    PortalApp(
        slug=calculator.SLUG,
        name=calculator.NAME,
        description=calculator.DESCRIPTION,
        blueprint=calculator_bp,
    ),
)


def get_app(slug):
    for app in APPS:
        if app.slug == slug:
            return app
    return None


def app_entries():
    return [
        {
            "slug": app.slug,
            "name": app.name,
            "description": app.description,
            "url": url_for(f"{app.blueprint.name}.page"),
            "icon_url": icon_url(app.slug),
        }
        for app in APPS
    ]
