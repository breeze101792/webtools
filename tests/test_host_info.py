import re

APP_PATH = "/apps/host-info"


def test_page_requires_auth(client):
    response = client.get(APP_PATH)

    assert response.status_code == 302
    assert response.headers["Location"] == "/login"


def test_page_renders(authed):
    response = authed.get(APP_PATH)
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert "Host Info" in body
    assert "/static/js/apps/host-info/index.js" in body


def test_page_has_no_inline_script_or_style(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_info_requires_json_auth(client):
    response = client.get(f"{APP_PATH}/api/info")

    assert response.status_code == 401
    assert response.is_json
    assert response.get_json()["ok"] is False


def test_info_returns_host_facts(authed):
    response = authed.get(f"{APP_PATH}/api/info")

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert isinstance(data["hostname"], str) and data["hostname"]
    assert isinstance(data["python"], str)
    assert isinstance(data["kernel"], str)
    assert isinstance(data["platform"], str)
    assert isinstance(data["cpu_count"], int)
    assert data["uptime_seconds"] is None or isinstance(data["uptime_seconds"], int)
    assert data["load_1m"] is None or isinstance(data["load_1m"], float)
    assert set(data["disk"]) == {"total", "used", "free"}
    assert all(isinstance(value, int) for value in data["disk"].values())


def test_info_disk_total_matches_the_data_directory(authed, app):
    import shutil

    data = authed.get(f"{APP_PATH}/api/info").get_json()["data"]

    assert data["disk"]["total"] == shutil.disk_usage(str(app.data_directory)).total


def test_home_lists_the_app(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "Host Info" in body
    assert f'href="{APP_PATH}"' in body
