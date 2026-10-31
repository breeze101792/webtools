import re

from backend import config

RENDERER_PATH = "/apps/html-render"


def _assert_redirect(response, location):
    assert response.status_code == 302
    assert response.headers["Location"] == location


def test_index_redirects_to_setup_when_unconfigured(client):
    response = client.get("/")

    _assert_redirect(response, "/setup")


def test_index_redirects_to_login_when_unauthenticated(authed):
    authed.post("/api/auth/logout")

    response = authed.get("/")

    _assert_redirect(response, "/login")


def test_home_lists_registered_apps(authed):
    response = authed.get("/")
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert response.content_type.startswith("text/html")
    assert "HTML Renderer" in body
    assert f'href="{RENDERER_PATH}"' in body


def test_home_has_no_inline_script_or_style(authed):
    response = authed.get("/")
    body = response.get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_login_redirects_to_setup_when_unconfigured(client):
    response = client.get("/login")

    _assert_redirect(response, "/setup")


def test_login_redirects_home_when_authenticated(authed):
    response = authed.get("/login")

    _assert_redirect(response, "/")


def test_setup_redirects_to_login_when_configured(authed):
    response = authed.get("/setup")

    _assert_redirect(response, "/login")


def test_setup_page_renders_when_unconfigured(client):
    response = client.get("/setup")

    assert response.status_code == 200
    assert response.content_type.startswith("text/html")


def test_renderer_page_requires_auth(client):
    response = client.get(RENDERER_PATH)

    _assert_redirect(response, "/login")


def test_renderer_page_renders_when_authenticated(authed):
    response = authed.get(RENDERER_PATH)

    assert response.status_code == 200
    assert response.content_type.startswith("text/html")
    assert "HTML Renderer" in response.get_data(as_text=True)


def test_renderer_page_loads_its_own_module(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    assert "/static/js/apps/html-render/index.js" in body
    assert "/static/js/home.js" not in body


def test_renderer_iframe_sandbox_omits_allow_same_origin(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    sandbox = re.search(r'<iframe[^>]*\bsandbox="([^"]*)"', body)
    assert sandbox is not None
    tokens = sandbox.group(1).split()
    assert "allow-same-origin" not in tokens
    assert "allow-scripts" in tokens


def test_renderer_has_lang_iframe_title_and_csp(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    assert re.search(r'<html[^>]*\blang="en"', body) is not None
    assert re.search(r'<iframe[^>]*\btitle="[^"]+"', body) is not None
    assert response.headers["Content-Security-Policy"] == config.PORTAL_CSP
    assert "allow-same-origin" not in body


def test_renderer_has_no_inline_script_or_style(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_login_page_also_carries_csp(authed):
    authed.post("/api/auth/logout")

    response = authed.get("/login")

    assert response.status_code == 200
    assert response.headers["Content-Security-Policy"] == config.PORTAL_CSP


def test_renderer_has_rail_toggle_and_fullscreen(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    assert 'id="rail-toggle"' in body
    assert 'aria-controls="tool-rail"' in body
    assert 'id="tool-rail"' in body
    assert 'id="fullscreen-button"' in body
    assert "Full screen" in body


def test_renderer_calls_the_list_files(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert ">Files<" in body
    assert ">Tools<" not in body
    assert "Filter files" in body


def test_renderer_has_rail_resizer(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert 'id="rail-resizer"' in body
    assert 'role="separator"' in body
    assert 'aria-orientation="vertical"' in body


def test_rail_toggle_is_outside_the_header(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    header = body[body.index("<header"):body.index("</header>")]

    assert "rail-toggle" not in header
    assert body.index('id="rail-toggle"') > body.index("<main")
    assert 'class="rail-handle"' in body


def test_rail_toggle_uses_an_icon(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    start = body.index('id="rail-toggle"')
    button = body[start:body.index("</button>", start)]

    assert "<svg" in button
    assert 'aria-hidden="true"' in button
    assert 'aria-label="Toggle the file list"' in button
    assert ">Files<" not in button


def test_favicon_is_served(authed):
    response = authed.get("/static/img/favicon.svg")

    assert response.status_code == 200
    assert response.content_type.startswith("image/svg+xml")
    assert b"<svg" in response.data


def test_authenticated_pages_link_the_favicon(authed):
    home = authed.get("/").get_data(as_text=True)
    renderer = authed.get(RENDERER_PATH).get_data(as_text=True)
    authed.post("/api/auth/logout")
    login = authed.get("/login").get_data(as_text=True)

    for body in (home, renderer, login):
        assert 'rel="icon"' in body
        assert "/static/img/favicon.svg" in body


def test_setup_page_links_the_favicon(client):
    body = client.get("/setup").get_data(as_text=True)

    assert 'rel="icon"' in body
    assert "/static/img/favicon.svg" in body


def test_home_shows_app_icons(authed):
    body = authed.get("/").get_data(as_text=True)

    assert 'class="app-icon"' in body
    assert "/static/img/apps/html-render.svg" in body


def test_renderer_header_shows_the_app_icon(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert 'class="brand-icon"' in body
    assert "/static/img/apps/html-render.svg" in body


def test_app_icon_is_served(authed):
    response = authed.get("/static/img/apps/html-render.svg")

    assert response.status_code == 200
    assert response.content_type.startswith("image/svg+xml")


def test_home_loads_the_shell_and_palette(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "/static/js/shell.js" in body
    assert 'id="palette"' in body
    assert 'id="palette-input"' in body
    assert "data-palette-open" in body


def test_home_has_number_shortcuts(authed):
    body = authed.get("/").get_data(as_text=True)

    assert 'data-index="1"' in body
    assert 'class="app-kbd"' in body


def test_home_has_one_logout_and_one_status_region(authed):
    body = authed.get("/").get_data(as_text=True)

    assert body.count('id="logout-button"') == 1
    assert body.count('id="status"') == 1


def test_app_page_loads_the_shell_and_palette(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert "/static/js/shell.js" in body
    assert 'id="palette"' in body
    assert body.count('id="logout-button"') == 1
    assert body.count('id="status"') == 1


def test_login_page_has_no_palette_button(authed):
    authed.post("/api/auth/logout")

    body = authed.get("/login").get_data(as_text=True)

    assert 'data-auth="false"' in body
    assert "data-palette-open" not in body


def test_username_moved_to_the_bar(authed, app):
    body = authed.get("/").get_data(as_text=True)
    header = body[body.index("<header"):body.index("</header>")]
    main = body[body.index("<main"):body.index("</main>")]

    assert app.credentials["username"] in header
    assert 'class="user-name"' in header
    assert app.credentials["username"] not in main


def test_user_menu_holds_settings_and_logout(authed):
    body = authed.get("/").get_data(as_text=True)

    assert 'href="/settings"' in body
    assert 'id="logout-button"' in body
    assert 'role="menu"' in body
    assert 'aria-haspopup="menu"' in body


def test_app_page_has_the_user_menu(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert 'data-user-menu' in body
    assert 'class="user-name"' in body
    assert 'href="/settings"' in body


def test_login_page_has_no_user_menu(authed):
    authed.post("/api/auth/logout")

    body = authed.get("/login").get_data(as_text=True)

    assert "data-user-menu" not in body


def test_theme_script_loads_before_the_stylesheet(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "/static/js/theme.js" in body
    assert body.index("/static/js/theme.js") < body.index("/static/css/app.css")


def test_theme_script_is_served(authed):
    response = authed.get("/static/js/theme.js")

    assert response.status_code == 200
    assert "javascript" in response.content_type


def test_user_menu_has_one_theme_toggle(authed):
    body = authed.get("/").get_data(as_text=True)

    assert body.count('id="theme-toggle"') == 1
    assert 'class="theme-label"' in body
    assert 'aria-label="Theme: Auto. Switch to Light."' in body
    assert 'data-theme-set=' not in body
