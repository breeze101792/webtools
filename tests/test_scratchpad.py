import re

from backend.apps.scratchpad import blueprint as scratchpad

APP_PATH = "/apps/scratchpad"


def test_page_requires_auth(client):
    response = client.get(APP_PATH)

    assert response.status_code == 302
    assert response.headers["Location"] == "/login"


def test_page_renders(authed):
    response = authed.get(APP_PATH)
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert "Scratchpad" in body
    assert "/static/js/apps/scratchpad/index.js" in body


def test_page_has_no_inline_script_or_style(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_get_note_requires_json_auth(client):
    response = client.get(f"{APP_PATH}/api/note")

    assert response.status_code == 401
    assert response.is_json
    assert response.get_json()["ok"] is False


def test_get_note_is_empty_on_a_fresh_app(authed):
    response = authed.get(f"{APP_PATH}/api/note")

    assert response.status_code == 200
    assert response.get_json()["data"] == {"text": ""}


def test_put_stores_the_note(authed):
    response = authed.put(f"{APP_PATH}/api/note", json={"text": "hello there"})

    assert response.status_code == 200
    assert response.get_json()["data"]["text"] == "hello there"
    assert authed.get(f"{APP_PATH}/api/note").get_json()["data"]["text"] == "hello there"


def test_page_renders_the_stored_note(authed):
    authed.put(f"{APP_PATH}/api/note", json={"text": "saved text"})

    body = authed.get(APP_PATH).get_data(as_text=True)

    assert "saved text" in body


def test_page_escapes_markup_in_the_note(authed):
    authed.put(f"{APP_PATH}/api/note", json={"text": "<script>x</script>"})

    body = authed.get(APP_PATH).get_data(as_text=True)

    assert "<script>x</script>" not in body
    assert "&lt;script&gt;" in body


def test_put_rejects_a_missing_text(authed):
    response = authed.put(f"{APP_PATH}/api/note", json={})

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_put_rejects_a_non_string_text(authed):
    response = authed.put(f"{APP_PATH}/api/note", json={"text": 5})

    assert response.status_code == 400


def test_put_rejects_a_non_object_body(authed):
    response = authed.put(
        f"{APP_PATH}/api/note", data="not json", content_type="text/plain"
    )

    assert response.status_code == 400


def test_put_rejects_an_oversized_note(authed, monkeypatch):
    monkeypatch.setattr(scratchpad, "MAX_TEXT_LENGTH", 4)

    response = authed.put(f"{APP_PATH}/api/note", json={"text": "12345"})

    assert response.status_code == 400


def test_home_lists_the_app(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "Scratchpad" in body
    assert f'href="{APP_PATH}"' in body
