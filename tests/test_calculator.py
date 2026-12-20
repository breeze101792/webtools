import re

APP_PATH = "/apps/calculator"
API_PATH = "/apps/calculator/api/settings"

# docs/architecture/calculator-frontend.md §10: the template renders these; every
# other id and every data-* hook is filled by index.js and is not asserted here.
TEMPLATE_HOOKS = (
    "calc-tabs",
    "calc-tab-standard",
    "calc-tab-scientific",
    "calc-tab-programmer",
    "calc-panel",
    "calc-expression",
    "calc-result",
    "calc-announcer",
    "calc-notice",
    "calc-memory-marker",
    "calc-history",
    "calc-history-empty",
    "calc-clear-history",
)


def test_page_redirects_to_setup_when_unconfigured(client):
    response = client.get(APP_PATH)

    assert response.status_code == 302
    assert response.headers["Location"] == "/setup"


def test_page_redirects_to_login_when_signed_out(client, credentials):
    client.post("/api/auth/setup", json=credentials)
    with client.session_transaction() as session:
        session.clear()

    response = client.get(APP_PATH)

    assert response.status_code == 302
    assert response.headers["Location"] == "/login"


def test_page_renders(authed):
    response = authed.get(APP_PATH)
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert response.content_type.startswith("text/html")
    assert body.count("<h1") == 1
    assert '<h1 class="brand">Calculator</h1>' in body
    assert "<title>Calculator — Web Tools</title>" in body


def test_page_loads_its_own_module(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert "/static/js/apps/calculator/index.js" in body
    assert "/static/js/home.js" not in body
    assert "/static/js/apps/html-render/index.js" not in body


def test_page_serves_the_icon(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)
    response = authed.get("/static/img/apps/calculator.svg")

    assert "/static/img/apps/calculator.svg" in body
    assert response.status_code == 200
    assert response.content_type.startswith("image/svg+xml")
    assert b"<svg" in response.data


def test_page_accepts_a_trailing_slash(authed):
    response = authed.get(f"{APP_PATH}/")

    assert response.status_code == 200
    assert '<h1 class="brand">Calculator</h1>' in response.get_data(as_text=True)


def test_page_has_the_template_owned_hooks(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    for hook in TEMPLATE_HOOKS:
        assert f'id="{hook}"' in body


def _tag(body, hook):
    """Return the whole open tag that carries ``id="<hook>"``."""
    start = body.index(f'id="{hook}"')
    return body[body.rindex("<", 0, start) : body.index(">", start) + 1]


def test_page_has_one_tablist_with_three_tabs(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)
    start = body.index('id="calc-tabs"')
    tabs = body[start : body.index("</div>", start)]

    assert 'role="tablist"' in _tag(body, "calc-tabs")
    assert 'aria-label="Calculator mode"' in _tag(body, "calc-tabs")
    assert tabs.count('role="tab"') == 3
    assert 'aria-controls="calc-panel"' in tabs
    assert body.count('role="tabpanel"') == 1
    for mode in ("standard", "scientific", "programmer"):
        assert f'data-mode="{mode}"' in tabs


def test_panel_ships_the_layout_mode_hook(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    # app.css §6.6 keys the Programmer split off this attribute; render.js keeps
    # it current after a mode switch.
    assert 'data-mode="standard"' in _tag(body, "calc-panel")


def test_page_ships_the_empty_display_and_the_history_shell(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert re.search(r'<output[^>]*id="calc-result"[^>]*>0</output>', body) is not None
    assert re.search(r'<output[^>]*aria-live="off"', body) is not None
    assert 'aria-label="Result"' in body
    assert 'aria-label="Expression"' in body
    assert "No calculations yet." in body
    assert ">History<" in body
    assert ">Clear history<" in body


def test_page_has_one_polite_announcer(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)
    tag = _tag(body, "calc-announcer")

    assert 'role="status"' in tag
    assert 'aria-live="polite"' in tag
    assert 'aria-atomic="true"' in tag
    assert body.count('id="calc-announcer"') == 1


def test_page_has_a_status_region_for_notices(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)
    tag = _tag(body, "calc-notice")

    assert 'role="status"' in tag
    assert " hidden" in tag


def test_page_has_no_form(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert "<form" not in body


def test_page_has_no_inline_script_or_style(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_page_carries_the_portal_csp(authed):
    from backend import config

    response = authed.get(APP_PATH)

    assert response.headers["Content-Security-Policy"] == config.PORTAL_CSP


def test_page_is_not_a_tool_frame(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert "<iframe" not in body
    assert "/apps/html-render/tool/" not in body


def test_api_settings_returns_the_json_404_envelope(authed):
    response = authed.get(API_PATH)

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Not found"


def test_api_settings_404_is_json_without_auth(client):
    response = client.get(API_PATH)

    assert response.status_code == 404
    assert response.is_json
    assert response.get_json()["ok"] is False


def test_every_api_subpath_returns_json(authed):
    for path in (
        f"{API_PATH}/extra",
        "/apps/calculator/api/",
        "/apps/calculator/api/nothing",
    ):
        response = authed.get(path)

        assert response.status_code == 404, path
        assert response.is_json, path
        assert response.get_json()["ok"] is False, path


def test_api_settings_rejects_a_write_with_json(authed):
    response = authed.post(API_PATH, json={"mode": "programmer"})

    assert response.status_code == 404
    assert response.is_json
    assert response.get_json()["ok"] is False
