from dataclasses import dataclass

from . import html_render


@dataclass(frozen=True)
class PortalApp:
    slug: str
    name: str
    description: str
    page_endpoint: str


APPS = (
    PortalApp(
        slug=html_render.SLUG,
        name=html_render.NAME,
        description=html_render.DESCRIPTION,
        page_endpoint="html_render.page",
    ),
)


def get_app(slug):
    for app in APPS:
        if app.slug == slug:
            return app
    return None


def app_entries():
    from flask import url_for

    return [
        {
            "slug": app.slug,
            "name": app.name,
            "description": app.description,
            "url": url_for(app.page_endpoint),
        }
        for app in APPS
    ]
