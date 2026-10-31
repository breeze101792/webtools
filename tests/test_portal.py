import json

from backend import config

APPS_PATH = "/api/apps"
EXPORT_PATH = "/api/settings/export"
IMPORT_PATH = "/api/settings/import"
HEALTH_PATH = "/healthz"
SETTINGS_PAGE = "/settings"


def test_apps_api_requires_auth(client):
    response = client.get(APPS_PATH)

    assert response.status_code == 401
    assert response.is_json


def test_apps_api_lists_every_registered_app(authed):
    response = authed.get(APPS_PATH)

    assert response.status_code == 200
    apps = response.get_json()["data"]["apps"]
    slugs = [app["slug"] for app in apps]
    assert slugs == ["html-render", "scratchpad", "host-info"]
    for app in apps:
        assert app["url"] == f"/apps/{app['slug']}"
        assert app["icon_url"] == f"/static/img/apps/{app['slug']}.svg"


def test_health_is_public_and_reports_status(client):
    response = client.get(HEALTH_PATH)

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data["status"] == "ok"
    assert data["version"] == config.APP_VERSION
    assert data["apps"] == 3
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
