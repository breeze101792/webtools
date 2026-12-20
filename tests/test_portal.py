import json

import pytest

from backend import config

APPS_PATH = "/api/apps"
EXPORT_PATH = "/api/settings/export"
IMPORT_PATH = "/api/settings/import"
HEALTH_PATH = "/healthz"
SETTINGS_PAGE = "/settings/general"


def test_apps_api_requires_auth(client):
    response = client.get(APPS_PATH)

    assert response.status_code == 401
    assert response.is_json


def test_apps_api_lists_every_registered_app(authed):
    response = authed.get(APPS_PATH)

    assert response.status_code == 200
    apps = response.get_json()["data"]["apps"]
    slugs = [app["slug"] for app in apps]
    assert slugs == ["html-render", "scratchpad", "host-info", "timezone", "calculator"]
    for app in apps:
        assert app["url"] == f"/apps/{app['slug']}"
        assert app["icon_url"] == f"/static/img/apps/{app['slug']}.svg"
    calculator = next(app for app in apps if app["slug"] == "calculator")
    assert calculator["name"] == "Calculator"
    assert calculator["description"] == "Standard, scientific, and programmer calculator."


def test_health_is_public_and_reports_status(client):
    response = client.get(HEALTH_PATH)

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["status"] == "ok"
    assert data["version"] == config.APP_VERSION
    assert data["apps"] == 5
    assert data["data_writable"] is True


def test_health_does_not_leak_the_data_path(client):
    body = client.get(HEALTH_PATH).get_data(as_text=True)

    assert str(config.data_dir()) not in body


def test_settings_page_redirects_to_setup_when_unconfigured(client):
    response = client.get(SETTINGS_PAGE)

    assert response.status_code == 302
    assert response.headers["Location"] == "/setup"


def test_settings_page_requires_auth(authed):
    authed.post("/api/auth/logout")

    response = authed.get(SETTINGS_PAGE)

    assert response.status_code == 302
    assert response.headers["Location"] == "/login"


def test_settings_page_renders(authed):
    response = authed.get(SETTINGS_PAGE)
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert "Export settings" in body
    assert config.APP_VERSION in body


def test_export_requires_auth(client):
    response = client.get(EXPORT_PATH)

    assert response.status_code == 401


def test_export_returns_the_settings_document(authed):
    authed.put("/apps/scratchpad/api/note", json={"text": "keep me"})

    response = authed.get(EXPORT_PATH)

    assert response.status_code == 200
    document = response.get_json()["data"]["settings"]
    assert document["version"] == 1
    assert document["apps"]["scratchpad"]["text"] == "keep me"


def test_import_restores_settings(authed):
    authed.put("/apps/scratchpad/api/note", json={"text": "original"})
    original = authed.get(EXPORT_PATH).get_json()["data"]["settings"]
    authed.put("/apps/scratchpad/api/note", json={"text": "changed"})

    response = authed.post(IMPORT_PATH, json={"settings": original})

    assert response.status_code == 200
    assert response.get_json()["data"]["imported"] is True
    note = authed.get("/apps/scratchpad/api/note").get_json()["data"]["text"]
    assert note == "original"


def test_import_rejects_an_unknown_app(authed):
    document = {
        "version": 1,
        "apps": {"not-an-app": {"value": 1}},
    }

    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_import_rejects_a_wrong_version(authed):
    response = authed.post(
        IMPORT_PATH, json={"settings": {"version": 99, "apps": {}}}
    )

    assert response.status_code == 400


def test_import_rejects_a_missing_document(authed):
    response = authed.post(IMPORT_PATH, json={})

    assert response.status_code == 400


def test_import_requires_auth(client):
    response = client.post(IMPORT_PATH, json={"settings": {"version": 1, "apps": {}}})

    assert response.status_code == 401


def test_static_assets_are_revalidated(authed):
    response = authed.get("/static/css/app.css")

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == config.STATIC_CACHE_CONTROL


def test_settings_document_round_trips_through_json(authed):
    document = authed.get(EXPORT_PATH).get_json()["data"]["settings"]

    assert json.loads(json.dumps(document)) == document


def test_default_brand_is_web_tools(client):
    body = client.get("/setup").get_data(as_text=True)

    assert "Web Tools" in body


def test_brand_appears_on_home_and_app_pages(authed):
    home = authed.get("/").get_data(as_text=True)
    app_page = authed.get("/apps/scratchpad").get_data(as_text=True)

    assert '<h1 class="brand" data-brand>Web Tools</h1>' in home
    assert "<title>Scratchpad — Web Tools</title>" in app_page


def test_portal_title_can_be_changed(authed):
    response = authed.put("/api/settings/portal", json={"title": "Bench Tools"})

    assert response.status_code == 200
    assert response.get_json()["data"]["portal"]["title"] == "Bench Tools"
    assert "Bench Tools" in authed.get("/").get_data(as_text=True)
    assert "<title>Bench Tools</title>" in authed.get("/").get_data(as_text=True)


def test_portal_title_is_trimmed(authed):
    response = authed.put("/api/settings/portal", json={"title": "  Bench  "})

    assert response.get_json()["data"]["portal"]["title"] == "Bench"


def test_portal_title_rejects_empty(authed):
    response = authed.put("/api/settings/portal", json={"title": "   "})

    assert response.status_code == 400


def test_portal_title_rejects_too_long(authed, monkeypatch):
    from backend import config

    monkeypatch.setattr(config, "MAX_BRAND_LEN", 5)

    response = authed.put("/api/settings/portal", json={"title": "too long"})

    assert response.status_code == 400


def test_portal_title_rejects_non_string(authed):
    response = authed.put("/api/settings/portal", json={"title": 5})

    assert response.status_code == 400


def test_portal_title_requires_auth(client):
    response = client.put("/api/settings/portal", json={"title": "X"})

    assert response.status_code == 401


def test_portal_title_survives_export_and_import(authed):
    authed.put("/api/settings/portal", json={"title": "Bench Tools"})
    document = authed.get(EXPORT_PATH).get_json()["data"]["settings"]
    assert document["portal"]["title"] == "Bench Tools"

    authed.put("/api/settings/portal", json={"title": "Other"})
    authed.post(IMPORT_PATH, json={"settings": document})

    assert authed.get("/").get_data(as_text=True).count("Bench Tools") >= 1


# Home layout


PORTAL_PATH = "/api/settings/portal"


def _put_layout(client, value):
    return client.put(PORTAL_PATH, json={"layout": value})


def _write_settings(app, layout_value):
    document = {
        "version": 1,
        "portal": {"title": "Web Tools", "layout": layout_value},
        "apps": {},
    }
    (app.data_directory / "settings.json").write_text(
        json.dumps(document), encoding="utf-8"
    )


_THIRTEEN_GROUPS = [
    {"id": f"g-{index}", "name": f"Group {index}", "apps": []}
    for index in range(13)
]

INVALID_LAYOUTS = [
    pytest.param("not an object", id="not-object"),
    pytest.param({"groups": [], "extra": 1}, id="unknown-layout-key"),
    pytest.param({"ungrouped": []}, id="groups-missing"),
    pytest.param({"groups": None}, id="groups-null"),
    pytest.param({"groups": "nope"}, id="groups-not-list"),
    pytest.param({"groups": _THIRTEEN_GROUPS}, id="too-many-groups"),
    pytest.param({"groups": ["nope"]}, id="group-not-object"),
    pytest.param(
        {"groups": [{"id": "g-1", "name": "Daily", "apps": [], "extra": 1}]},
        id="unknown-group-key",
    ),
    pytest.param(
        {"groups": [{"id": "bad id", "name": "Daily", "apps": []}]}, id="bad-id"
    ),
    pytest.param(
        {"groups": [{"id": "g-1", "name": "", "apps": []}]}, id="blank-name"
    ),
    pytest.param(
        {"groups": [{"id": "g-1", "name": "Daily", "apps": "nope"}]},
        id="apps-not-list",
    ),
    pytest.param(
        {"groups": [{"id": "g-1", "name": "Daily", "apps": ["ghost"]}]},
        id="unknown-slug",
    ),
    pytest.param(
        {
            "groups": [
                {"id": "g-1", "name": "Daily", "apps": ["html-render", "html-render"]}
            ]
        },
        id="duplicate-slug",
    ),
    pytest.param(
        {
            "groups": [
                {"id": "g-1", "name": "One", "apps": ["html-render"]},
                {"id": "g-2", "name": "Two", "apps": ["html-render"]},
            ]
        },
        id="duplicate-slug-across-groups",
    ),
    pytest.param(
        {
            "groups": [{"id": "g-1", "name": "One", "apps": ["html-render"]}],
            "ungrouped": ["html-render"],
        },
        id="duplicate-slug-in-ungrouped",
    ),
    pytest.param({"groups": [], "ungrouped": "nope"}, id="ungrouped-not-list"),
    pytest.param({"groups": [], "ungrouped": ["ghost"]}, id="unknown-ungrouped"),
]


def test_layout_put_returns_the_canonical_layout(authed):
    response = _put_layout(
        authed,
        {
            "groups": [{"id": "g-1", "name": "  Daily  ", "apps": ["scratchpad"]}],
            "ungrouped": ["html-render"],
        },
    )

    assert response.status_code == 200, response.get_json()
    portal = response.get_json()["data"]["portal"]
    assert portal["title"] == "Web Tools"
    assert portal["layout"] == {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}],
        "ungrouped": ["html-render", "host-info", "timezone", "calculator"],
    }


def test_layout_put_accepts_an_empty_layout(authed):
    response = _put_layout(authed, {"groups": []})

    assert response.status_code == 200
    assert response.get_json()["data"]["portal"]["layout"] == {
        "groups": [],
        "ungrouped": ["html-render", "scratchpad", "host-info", "timezone", "calculator"],
    }


def test_apps_api_follows_the_stored_layout(authed):
    _put_layout(
        authed,
        {
            "groups": [{"id": "g-1", "name": "Daily", "apps": ["host-info"]}],
            "ungrouped": ["scratchpad", "html-render"],
        },
    )

    response = authed.get(APPS_PATH)

    assert response.status_code == 200
    slugs = [app["slug"] for app in response.get_json()["data"]["apps"]]
    assert slugs == ["host-info", "scratchpad", "html-render", "timezone", "calculator"]


@pytest.mark.parametrize("layout_value", INVALID_LAYOUTS)
def test_layout_put_rejects_every_invalid_layout(authed, layout_value):
    response = _put_layout(authed, layout_value)

    assert response.status_code == 400, response.get_json()
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_portal_put_rejects_an_unknown_top_level_field(authed):
    response = authed.put(
        PORTAL_PATH, json={"layout": {"groups": []}, "bogus": 1}
    )

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Unknown field: bogus"


@pytest.mark.parametrize(
    "request_kwargs",
    [
        pytest.param({"json": {}}, id="empty-object"),
        pytest.param(
            {"data": "", "content_type": "application/json"}, id="no-body"
        ),
    ],
)
def test_portal_put_rejects_an_empty_body(authed, request_kwargs):
    response = authed.put(PORTAL_PATH, **request_kwargs)

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_title_only_put_preserves_the_layout(authed):
    document = {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["host-info"]}],
        "ungrouped": ["scratchpad", "html-render", "timezone", "calculator"],
    }
    _put_layout(authed, document)

    response = authed.put(PORTAL_PATH, json={"title": "Bench"})

    assert response.status_code == 200
    exported = authed.get(EXPORT_PATH).get_json()["data"]["settings"]
    assert exported["portal"]["title"] == "Bench"
    assert exported["portal"]["layout"] == document


def test_layout_only_put_preserves_the_title(authed):
    authed.put(PORTAL_PATH, json={"title": "Bench"})

    response = _put_layout(
        authed,
        {
            "groups": [],
            "ungrouped": ["scratchpad", "html-render", "host-info"],
        },
    )

    assert response.status_code == 200
    assert response.get_json()["data"]["portal"]["title"] == "Bench"
    exported = authed.get(EXPORT_PATH).get_json()["data"]["settings"]
    assert exported["portal"]["title"] == "Bench"


def test_export_normalizes_a_stored_layout_with_an_unknown_slug(authed, app):
    _write_settings(
        app,
        {
            "groups": [
                {"id": "g-1", "name": "Daily", "apps": ["ghost", "scratchpad"]}
            ],
            "ungrouped": ["html-render"],
        },
    )

    exported = authed.get(EXPORT_PATH).get_json()["data"]["settings"]

    assert exported["portal"]["layout"] == {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}],
        "ungrouped": ["html-render", "host-info", "timezone", "calculator"],
    }


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param("corrupt", id="string"),
        pytest.param({"groups": "nope"}, id="groups-not-list"),
        pytest.param(
            {"groups": [{"id": "__proto__", "name": "X", "apps": []}]},
            id="bad-group-id",
        ),
    ],
)
def test_export_normalizes_a_corrupt_stored_layout(authed, app, stored):
    _write_settings(app, stored)

    exported = authed.get(EXPORT_PATH).get_json()["data"]["settings"]

    assert exported["portal"]["layout"] == {
        "groups": [],
        "ungrouped": ["html-render", "scratchpad", "host-info", "timezone", "calculator"],
    }


def test_layout_round_trips_through_export_and_import(authed):
    original = {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["host-info"]}],
        "ungrouped": ["scratchpad", "html-render", "timezone", "calculator"],
    }
    _put_layout(authed, original)
    document = authed.get(EXPORT_PATH).get_json()["data"]["settings"]

    _put_layout(
        authed,
        {
            "groups": [],
            "ungrouped": ["html-render", "scratchpad", "host-info", "timezone", "calculator"],
        },
    )
    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 200
    slugs = [
        app["slug"] for app in authed.get(APPS_PATH).get_json()["data"]["apps"]
    ]
    assert slugs == ["host-info", "scratchpad", "html-render", "timezone", "calculator"]
    exported = authed.get(EXPORT_PATH).get_json()["data"]["settings"]
    assert exported["portal"]["layout"] == original


def test_import_rejects_an_invalid_title(authed):
    document = {
        "version": 1,
        "apps": {},
        "portal": {"title": "   "},
    }

    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"].startswith("Settings contain an invalid title:")


def test_import_rejects_an_unknown_portal_field(authed):
    document = {
        "version": 1,
        "apps": {},
        "portal": {"title": "Bench", "extra": True},
    }

    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 400
    assert response.get_json()["error"] == (
        "Settings contain an unknown portal field"
    )


def test_import_trims_a_valid_title(authed):
    document = {
        "version": 1,
        "apps": {},
        "portal": {"title": "  Bench Tools  "},
    }

    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 200
    portal = authed.get(PORTAL_PATH).get_json()["data"]["portal"]
    assert portal["title"] == "Bench Tools"


def test_import_rejects_an_invalid_layout(authed):
    document = {
        "version": 1,
        "apps": {},
        "portal": {"layout": {"groups": "nope"}},
    }

    response = authed.post(IMPORT_PATH, json={"settings": document})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"].startswith("Settings contain an invalid layout:")


def test_layout_put_requires_auth(client):
    response = client.put(PORTAL_PATH, json={"layout": {"groups": []}})

    assert response.status_code == 401
    assert response.is_json


def test_export_drops_unknown_app_entries_and_layout_slugs(authed, app):
    document = {
        "version": 1,
        "portal": {
            "title": "Web Tools",
            "layout": {
                "groups": [
                    {
                        "id": "g-1",
                        "name": "Daily",
                        "apps": ["ghost-app", "scratchpad"],
                    }
                ],
                "ungrouped": ["html-render"],
            },
        },
        "apps": {
            "ghost-app": {"note": "drop me"},
            "scratchpad": {"text": "keep me"},
        },
    }
    (app.data_directory / "settings.json").write_text(
        json.dumps(document), encoding="utf-8"
    )

    response = authed.get(EXPORT_PATH)

    assert response.status_code == 200
    exported = response.get_json()["data"]["settings"]
    assert "ghost-app" not in exported["apps"]
    assert exported["apps"] == {"scratchpad": {"text": "keep me"}}
    assert exported["portal"]["layout"] == {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}],
        "ungrouped": ["html-render", "host-info", "timezone", "calculator"],
    }

    imported = authed.post(IMPORT_PATH, json={"settings": exported})

    assert imported.status_code == 200, imported.get_json()
    assert imported.get_json()["data"]["imported"] is True


# GET /api/settings/portal


def test_get_portal_requires_auth(client):
    response = client.get(PORTAL_PATH)

    assert response.status_code == 401
    assert response.is_json


def test_get_portal_returns_the_canonical_portal(authed):
    response = authed.get(PORTAL_PATH)

    assert response.status_code == 200
    data = response.get_json()["data"]
    portal = data["portal"]
    assert set(data) == {"portal"}
    assert set(portal) == {"title", "layout"}
    assert portal == {
        "title": "Web Tools",
        "layout": {
            "groups": [],
            "ungrouped": ["html-render", "scratchpad", "host-info", "timezone", "calculator"],
        },
    }


def test_get_portal_normalizes_the_stored_layout_and_title(authed, app):
    document = {
        "version": 1,
        "portal": {
            "title": "Bench Tools",
            "layout": {
                "groups": [
                    {"id": "g-1", "name": "  Daily  ", "apps": ["scratchpad"]}
                ],
                "ungrouped": [],
            },
        },
        "apps": {},
    }
    (app.data_directory / "settings.json").write_text(
        json.dumps(document), encoding="utf-8"
    )

    response = authed.get(PORTAL_PATH)

    assert response.status_code == 200
    portal = response.get_json()["data"]["portal"]
    assert set(portal) == {"title", "layout"}
    assert portal["title"] == "Bench Tools"
    assert portal["layout"] == {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}],
        "ungrouped": ["html-render", "host-info", "timezone", "calculator"],
    }


def test_get_portal_normalizes_a_corrupt_stored_layout(authed, app):
    document = {
        "version": 1,
        "portal": {"title": "Bench Tools", "layout": "not a layout"},
        "apps": {},
    }
    (app.data_directory / "settings.json").write_text(
        json.dumps(document), encoding="utf-8"
    )

    response = authed.get(PORTAL_PATH)

    assert response.status_code == 200
    portal = response.get_json()["data"]["portal"]
    assert portal["title"] == "Bench Tools"
    assert portal["layout"] == {
        "groups": [],
        "ungrouped": ["html-render", "scratchpad", "host-info", "timezone", "calculator"],
    }


def test_get_portal_reflects_a_real_title_put(authed):
    authed.put(PORTAL_PATH, json={"title": "Bench Tools"})

    response = authed.get(PORTAL_PATH)

    assert response.status_code == 200
    portal = response.get_json()["data"]["portal"]
    assert portal["title"] == "Bench Tools"


def test_get_portal_reflects_a_real_layout_put(authed):
    authed.put(
        PORTAL_PATH,
        json={
            "layout": {
                "groups": [
                    {"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}
                ],
                "ungrouped": ["html-render"],
            }
        },
    )

    response = authed.get(PORTAL_PATH)

    assert response.status_code == 200
    portal = response.get_json()["data"]["portal"]
    assert portal["layout"] == {
        "groups": [{"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}],
        "ungrouped": ["html-render", "host-info", "timezone", "calculator"],
    }
