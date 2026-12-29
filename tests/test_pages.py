import json
import re

import pytest

from backend import config

RENDERER_PATH = "/apps/html-render"
GROUPS_PAGE = "/settings/groups"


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


def test_renderer_has_edge_toggle_and_fullscreen(authed):
    response = authed.get(RENDERER_PATH)
    body = response.get_data(as_text=True)

    assert 'id="rail-toggle"' not in body
    assert 'aria-controls="tool-rail"' not in body
    assert 'id="tool-rail"' in body
    assert 'id="fullscreen-button"' in body
    assert "Full screen" in body


def test_renderer_calls_the_list_files(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert ">Files<" in body
    assert ">Tools<" not in body
    assert "Filter files" in body


def test_renderer_has_one_shared_resizer(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert body.count('id="rail-resizer"') == 1
    assert "Resize the folder manager" not in body
    assert 'role="separator"' in body
    assert 'aria-orientation="vertical"' in body
    assert 'aria-label="Resize the sidebar"' in body
    assert 'aria-valuemin="180"' in body
    assert 'aria-valuemax="520"' in body
    assert 'aria-valuenow="280"' in body
    assert body.index('id="folder-manager"') < body.index('id="rail-resizer"')
    assert body.index('id="tool-rail"') < body.index('id="rail-resizer"')
    assert body.index('id="rail-resizer"') < body.index('class="pane"')


def test_renderer_has_a_narrow_drawer_scrim(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert body.count('id="rail-scrim"') == 1
    assert re.search(
        r'<button[^>]*type="button"[^>]*id="rail-scrim"', body
    ) is not None
    assert 'class="rail-scrim"' in body
    assert 'aria-label="Close the sidebar"' in body
    assert 'title="Close the sidebar"' in body
    assert body.index('id="rail-resizer"') < body.index('id="rail-scrim"')
    assert body.index('id="rail-scrim"') < body.index('class="pane"')


def test_css_has_the_scrim_token_and_narrow_drawer(authed):
    css = authed.get("/static/css/app.css").get_data(as_text=True)

    assert "--scrim: rgba(16, 20, 28, 0.42);" in css
    assert "--scrim: rgba(0, 0, 0, 0.55);" in css
    assert ".rail-scrim" in css
    assert "--drawer-w: min(360px, calc(100vw - var(--handle-w)));" in css


def test_manager_toggle_is_outside_the_header(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    header = body[body.index("<header"):body.index("</header>")]

    assert "manager-toggle" not in header
    assert body.index('id="manager-toggle"') > body.index("<main")
    assert 'class="edge-toggle"' in body


def test_renderer_has_a_folder_manager_and_no_selector(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert 'class="edge-strip"' in body
    assert 'id="manager-toggle"' in body
    assert 'class="sidebar folder-manager"' in body
    assert 'id="folder-manager"' in body
    assert 'aria-label="Folder manager"' in body
    assert 'class="sidebar rail"' in body
    assert 'id="tool-rail"' in body
    assert 'id="folder-select"' not in body
    assert 'class="folder-select"' not in body
    assert 'id="folder-picker-path"' not in body
    assert "folder-picker" not in body


def test_renderer_has_edge_strip_tab_hooks(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    start = body.index('class="edge-strip"')
    strip = body[start:body.index('class="sidebar folder-manager"', start)]

    assert 'class="edge-sep" role="separator" hidden' in strip
    assert 'id="edge-tabs"' in strip
    assert re.search(r'<div[^>]*id="edge-tabs"[^>]*\bhidden\b', strip) is not None
    assert 'class="edge-tabs"' in strip
    assert 'role="group"' in strip
    assert 'aria-label="Open folders"' in strip
    assert "folder-tabs" not in body
    assert 'id="rail-toggle"' not in strip
    assert strip.index('id="manager-toggle"') < strip.index('class="edge-sep"')
    assert strip.index('class="edge-sep"') < strip.index('id="edge-tabs"')


def test_manager_toggle_uses_an_icon(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    start = body.index('id="manager-toggle"')
    button = body[start:body.index("</button>", start)]

    assert "<svg" in button
    assert 'aria-hidden="true"' in button
    assert 'aria-label="Toggle the folder manager"' in button
    assert ">Files<" not in button


def test_file_list_has_a_reload_control(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    start = body.index('class="rail-filter-row"')
    row = body[start:body.index('class="rail-sort-row"', start)]

    assert 'id="filter-input"' in row
    assert row.index('id="filter-input"') < row.index('id="reload-files"')
    assert 'id="reload-files"' in row
    assert 'class="folder-reload"' in row
    assert 'aria-label="Reload the file list"' in row
    assert 'title="Reload the file list"' in row
    assert 'viewBox="0 0 16 16"' in row
    assert row.count("<path ") == 2
    assert re.search(
        r'<button[^>]*id="reload-files"[^>]*\bdisabled\b', row
    ) is not None
    assert 'for="folder-select"' not in row
    assert body.index('id="reload-files"') > body.index('id="tool-rail"')
    assert body.index('id="rail-heading"') < body.index('id="filter-input"')
    sort_start = body.index('class="rail-sort-row"')
    sort_row = body[sort_start:body.index("</div>", sort_start)]
    assert 'id="sort-select"' in sort_row
    assert 'for="sort-select"' in sort_row
    assert 'class="rail-heading-row"' not in body


def test_sidebars_share_one_header(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    manager = body[body.index('id="folder-manager"'):]
    manager = manager[:manager.index("</aside>")]
    files = body[body.index('id="tool-rail"'):]
    files = files[:files.index("</aside>")]

    for aside, title, close_label, first_child in (
        (manager, '<h2 class="sidebar-title">Folder manager</h2>',
         "Close the folder manager", 'class="folder-add"'),
        (files, '<h2 id="rail-heading" class="sidebar-title">Files</h2>',
         "Close the file list", 'class="rail-filter-row"'),
    ):
        assert aside.count('class="sidebar-header"') == 1
        assert aside.index("<header") < aside.index(first_child)
        assert title in aside
        assert aside.count('class="sidebar-close"') == 1
        assert f'aria-label="{close_label}"' in aside
        assert f'title="{close_label}"' in aside
        start = aside.rindex("<button", 0, aside.index('class="sidebar-close"'))
        button = aside[start:aside.index("</button>", start)]
        assert 'type="button"' in button
        assert "<svg" in button
        assert "aria-expanded" not in button
        assert 'aria-hidden="true"' in button

    assert '<h3 class="rail-heading">Saved folders</h3>' in manager
    assert '<h2 class="rail-heading">' not in manager
    css = authed.get("/static/css/app.css").get_data(as_text=True)
    assert css.count(".sidebar-header {") == 1
    assert ".sidebar-close" in css
    assert ".rail-heading-row" not in css


def test_manager_toggle_ships_the_open_state(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)
    start = body.index('id="manager-toggle"')
    button = body[start:body.index("</button>", start)]

    assert 'aria-controls="folder-manager"' in button
    assert 'aria-expanded="true"' in button
    assert 'aria-label="Toggle the folder manager"' in button
    assert 'title="Hide the folder manager"' in button


def test_no_file_list_toggle(authed):
    body = authed.get(RENDERER_PATH).get_data(as_text=True)

    assert 'id="rail-toggle"' not in body
    assert 'aria-label="Toggle the file list"' not in body


def test_app_css_shows_one_rail_at_a_time(authed):
    response = authed.get("/static/css/app.css")
    css = response.get_data(as_text=True)

    assert response.status_code == 200
    for selector in (
        'body[data-active-rail="files"] .folder-manager',
        'body[data-active-rail="none"] .folder-manager',
        'body[data-active-rail="none"] .rail',
        'body[data-active-rail="none"] #rail-resizer',
    ):
        start = css.index(selector)
        block = css[css.index("{", start):css.index("}", start)]
        assert "display: none" in block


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

    assert _card_indices(body) == ["1", "2", "3", "4", "5"]
    assert 'class="app-kbd"' in body
    assert '<kbd class="app-kbd">5</kbd>' in body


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


# Home layout


def _card_slugs(body):
    return re.findall(r'data-slug="([^"]+)"', body)


def _card_indices(body):
    return re.findall(r'data-index="(\d+)"', body)


def _write_settings(app, layout_value):
    document = {
        "version": 1,
        "portal": {"title": "Web Tools", "layout": layout_value},
        "apps": {},
    }
    (app.data_directory / "settings.json").write_text(
        json.dumps(document), encoding="utf-8"
    )


def test_home_without_a_layout_is_a_flat_grid(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "data-group-id" not in body
    assert "Ungrouped" not in body
    assert "app-group-flat" in body
    assert _card_slugs(body) == [
        "html-render",
        "scratchpad",
        "host-info",
        "timezone",
        "calculator",
    ]
    assert _card_indices(body) == ["1", "2", "3", "4", "5"]


def test_home_renders_groups_and_ungrouped_in_display_order(authed):
    authed.put(
        "/api/settings/portal",
        json={
            "layout": {
                "groups": [
                    {
                        "id": "g-1",
                        "name": "Daily",
                        "apps": ["host-info", "scratchpad"],
                    }
                ],
                "ungrouped": ["html-render"],
            }
        },
    )

    body = authed.get("/").get_data(as_text=True)

    assert '<h3 class="app-group-title">Daily</h3>' in body
    assert 'data-group-id="g-1"' in body
    assert "Ungrouped" in body
    assert body.index('data-group-id="g-1"') < body.index("data-ungrouped")
    assert _card_slugs(body) == [
        "host-info",
        "scratchpad",
        "html-render",
        "timezone",
        "calculator",
    ]
    assert _card_indices(body) == ["1", "2", "3", "4", "5"]


def test_home_keeps_group_array_order(authed):
    authed.put(
        "/api/settings/portal",
        json={
            "layout": {
                "groups": [
                    {"id": "g-1", "name": "Alpha", "apps": ["scratchpad"]},
                    {"id": "g-2", "name": "Beta", "apps": ["html-render"]},
                ],
                "ungrouped": ["host-info"],
            }
        },
    )

    body = authed.get("/").get_data(as_text=True)

    assert body.index("Alpha") < body.index("Beta")
    assert _card_slugs(body) == [
        "scratchpad",
        "html-render",
        "host-info",
        "timezone",
        "calculator",
    ]
    assert _card_indices(body) == ["1", "2", "3", "4", "5"]


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param("garbage", id="string"),
        pytest.param({"groups": "nope"}, id="groups-not-list"),
    ],
)
def test_corrupt_stored_layout_renders_flat(authed, app, stored):
    _write_settings(app, stored)

    body = authed.get("/").get_data(as_text=True)

    assert "data-group-id" not in body
    assert "Ungrouped" not in body
    assert _card_slugs(body) == [
        "html-render",
        "scratchpad",
        "host-info",
        "timezone",
        "calculator",
    ]
    assert _card_indices(body) == ["1", "2", "3", "4", "5"]


def test_partial_stored_layout_puts_missing_apps_in_ungrouped(authed, app):
    _write_settings(
        app,
        {
            "groups": [{"id": "g-1", "name": "Daily", "apps": ["html-render"]}],
            "ungrouped": ["scratchpad"],
        },
    )

    body = authed.get("/").get_data(as_text=True)

    assert "Ungrouped" in body
    assert _card_slugs(body) == [
        "html-render",
        "scratchpad",
        "host-info",
        "timezone",
        "calculator",
    ]
    assert _card_indices(body) == ["1", "2", "3", "4", "5"]


def test_home_loads_the_home_module(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "/static/js/home.js" in body


# Settings


def test_settings_redirects_to_setup_when_unconfigured(client):
    response = client.get("/settings")

    _assert_redirect(response, "/setup")


def test_settings_redirects_to_login_when_unauthenticated(authed):
    authed.post("/api/auth/logout")

    response = authed.get("/settings")

    _assert_redirect(response, "/login")


def test_settings_redirects_to_general_when_signed_in(authed):
    response = authed.get("/settings")

    _assert_redirect(response, "/settings/general")


def test_settings_groups_redirects_to_setup_when_unconfigured(client):
    response = client.get(GROUPS_PAGE)

    _assert_redirect(response, "/setup")


def test_settings_groups_redirects_to_login_when_unauthenticated(authed):
    authed.post("/api/auth/logout")

    response = authed.get(GROUPS_PAGE)

    _assert_redirect(response, "/login")


def test_settings_groups_redirects_to_apps_when_signed_in(authed):
    response = authed.get(GROUPS_PAGE)

    _assert_redirect(response, "/settings/apps")


def test_settings_groups_never_renders_a_page(authed):
    response = authed.get(GROUPS_PAGE)

    assert response.status_code == 302
    assert b"groups-panel" not in response.data
    assert b"/static/js/groups.js" not in response.data


@pytest.mark.parametrize("path", ["/settings/general", "/settings/apps"])
def test_settings_subpages_redirect_to_setup_when_unconfigured(client, path):
    response = client.get(path)

    _assert_redirect(response, "/setup")


@pytest.mark.parametrize("path", ["/settings/general", "/settings/apps"])
def test_settings_subpages_redirect_to_login_when_unauthenticated(authed, path):
    authed.post("/api/auth/logout")

    response = authed.get(path)

    _assert_redirect(response, "/login")


def test_settings_general_renders_its_sections(authed):
    response = authed.get("/settings/general")
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert body.count("<h1") == 1
    assert '<h1 class="brand">Settings</h1>' in body
    for heading in ("portal-heading", "data-heading", "about-heading"):
        assert f'id="{heading}"' in body
    assert body.index('id="portal"') < body.index('id="data"')
    assert body.index('id="data"') < body.index('id="about"')
    assert 'id="apps-groups-body"' not in body
    assert "/static/js/settings/layout.js" not in body
    assert "/static/js/settings/apps.js" not in body


def test_settings_general_renders_the_shared_subnav(authed):
    body = authed.get("/settings/general").get_data(as_text=True)

    assert 'aria-label="Settings pages"' in body
    nav_start = body.index('aria-label="Settings pages"')
    nav_end = body.index("</nav>", nav_start)
    nav = body[nav_start:nav_end]
    assert nav.index('href="/settings/general"') < nav.index(
        'href="/settings/apps"'
    )
    assert 'href="/settings/general" aria-current="page">General' in nav
    assert 'aria-current="page">Apps &amp; groups' not in nav


def test_settings_general_loads_only_the_general_module(authed):
    body = authed.get("/settings/general").get_data(as_text=True)

    assert "/static/js/settings/general.js" in body
    assert "/static/js/settings/apps.js" not in body
    assert "/static/js/settings/index.js" not in body


def test_settings_general_has_data_and_about_values(authed, app):
    body = authed.get("/settings/general").get_data(as_text=True)

    assert "Export settings" in body
    assert "Import settings" in body
    assert "Import replaces all settings." in body
    assert config.APP_VERSION in body
    assert str(app.data_directory) in body
    assert '<dt>Version</dt>' in body
    assert '<dt>Apps</dt>' in body
    assert '<dt>Data directory</dt>' in body


def test_settings_general_has_no_standalone_logout_button(authed):
    body = authed.get("/settings/general").get_data(as_text=True)

    assert body.count('id="logout-button"') == 1
    assert body.index("data-user-menu") < body.index('id="logout-button"')


def test_settings_general_has_no_inline_script_or_style(authed):
    body = authed.get("/settings/general").get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_settings_apps_renders_the_loading_state(authed):
    response = authed.get("/settings/apps")
    body = response.get_data(as_text=True)

    assert response.status_code == 200
    assert body.count("<h1") == 1
    assert '<h1 class="brand">Settings</h1>' in body
    assert 'id="apps-groups-body" data-state="loading"' in body
    assert body.count('class="skeleton-row"') == 5
    assert 'aria-busy="true"' in body
    assert "Loading apps and groups…" in body
    assert 'id="layout-save" data-state="saved" hidden' in body
    assert 'id="new-group"' not in body


def test_settings_apps_renders_the_shared_subnav(authed):
    body = authed.get("/settings/apps").get_data(as_text=True)

    assert 'aria-label="Settings pages"' in body
    nav_start = body.index('aria-label="Settings pages"')
    nav_end = body.index("</nav>", nav_start)
    nav = body[nav_start:nav_end]
    assert 'href="/settings/general">General' in nav
    assert 'href="/settings/apps" aria-current="page">Apps &amp; groups' in nav
    assert 'aria-current="page">General' not in nav


def test_settings_apps_loads_only_the_apps_module(authed):
    body = authed.get("/settings/apps").get_data(as_text=True)

    assert "/static/js/settings/apps.js" in body
    assert "/static/js/settings/general.js" not in body
    assert "/static/js/settings/index.js" not in body


def test_settings_apps_does_not_render_general_controls(authed):
    body = authed.get("/settings/apps").get_data(as_text=True)

    assert 'id="portal-form"' not in body
    assert 'id="portal-title"' not in body
    assert 'id="export-button"' not in body
    assert 'id="about-heading"' not in body


def test_settings_apps_has_no_inline_script_or_style(authed):
    body = authed.get("/settings/apps").get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_home_removes_group_editing_controls(authed):
    body = authed.get("/").get_data(as_text=True)

    assert 'id="new-group"' not in body
    assert "data-group-rename" not in body
    assert "data-group-delete" not in body


def test_home_has_context_menus_but_no_more_buttons(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "home-more" not in body
    assert "app-group-more" not in body
    assert 'id="context-menu"' in body
    assert 'id="context-submenu"' in body
    assert "/static/js/home.js" in body
    assert "/static/js/shell.js" in body
    home_module = authed.get("/static/js/home.js").get_data(as_text=True)
    assert './home/menu.js' in home_module
    assert 'id="palette"' in body
    assert body.count('id="status"') == 1
    assert (
        "Right-click or Shift+F10 for group actions · 1–9 open · "
        "Ctrl+click selects · drag to arrange"
    ) in body


def test_home_group_head_shows_name_and_count_without_more_button(authed):
    authed.put(
        "/api/settings/portal",
        json={
            "layout": {
                "groups": [
                    {"id": "g-1", "name": "Daily", "apps": ["scratchpad"]}
                ],
                "ungrouped": ["html-render", "host-info"],
            }
        },
    )

    body = authed.get("/").get_data(as_text=True)

    assert '<h3 class="app-group-title">Daily</h3>' in body
    assert '<span class="app-group-count muted">1</span>' in body
    assert "app-group-more" not in body
    assert 'id="context-menu"' in body
    assert 'id="context-submenu"' in body


@pytest.mark.parametrize(
    "path",
    [
        "/static/js/settings/general.js",
        "/static/js/settings/apps.js",
        "/static/js/settings/title.js",
        "/static/js/settings/layout.js",
        "/static/js/settings/data.js",
        "/static/js/home/menu.js",
    ],
)
def test_settings_static_modules_are_served(authed, path):
    response = authed.get(path)

    assert response.status_code == 200
    assert "javascript" in response.content_type
    assert response.data


@pytest.mark.parametrize(
    "path",
    [
        "/static/js/groups.js",
        "/static/js/settings.js",
        "/static/js/settings/index.js",
    ],
)
def test_retired_settings_modules_are_gone(authed, path):
    response = authed.get(path)

    assert response.status_code == 404


def test_home_manage_groups_goes_to_the_apps_page(authed):
    module = authed.get("/static/js/home.js").get_data(as_text=True)

    assert 'window.location.assign("/settings/apps")' in module
    assert 'window.location.assign("/settings#apps")' not in module
    assert 'window.location.assign("/settings/groups")' not in module


def test_settings_entry_modules_import_only_their_own_helpers(authed):
    general = authed.get("/static/js/settings/general.js").get_data(as_text=True)
    apps = authed.get("/static/js/settings/apps.js").get_data(as_text=True)

    assert 'from "./title.js"' in general
    assert 'from "./data.js"' in general
    assert 'from "./layout.js"' not in general
    assert 'from "./layout.js"' in apps
    assert 'from "./title.js"' not in apps
    assert 'from "./data.js"' not in apps


def test_settings_import_returns_to_the_general_page(authed):
    module = authed.get("/static/js/settings/data.js").get_data(as_text=True)

    assert 'const SETTINGS_PATH = "/settings/general";' in module
