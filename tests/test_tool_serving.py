import os

import pytest

from backend import config

HTML_BODY = "<h1>index</h1>"


def _make_symlink_or_skip(target, link):
    try:
        os.symlink(target, link)
    except (OSError, NotImplementedError) as exc:
        pytest.skip(f"filesystem does not support symlinks: {exc}")


def _configure(client, root):
    response = client.put("/apps/html-render/api/settings", json={"root": str(root)})
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert body["ok"] is True
    token = body["data"]["token"]
    assert isinstance(token, str)
    return token


def _get_tool(client, token, rel):
    return client.get(f"/apps/html-render/tool/{token}/{rel}")


def test_serves_html_with_text_html(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "index.html")

    assert response.status_code == 200
    assert response.mimetype == "text/html"
    assert response.get_data(as_text=True) == HTML_BODY


def test_serves_css_with_text_css(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "style.css")

    assert response.status_code == 200
    assert response.mimetype == "text/css"
    assert response.get_data(as_text=True) == "body { margin: 0; }"


def test_unknown_extension_serves_octet_stream(authed, tool_tree):
    (tool_tree / "blob.weird").write_text("raw bytes", encoding="utf-8")
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "blob.weird")

    assert response.status_code == 200
    assert response.mimetype == "application/octet-stream"
    assert response.get_data(as_text=True) == "raw bytes"


def test_token_mismatch_returns_404(authed, tool_tree):
    _configure(authed, tool_tree)

    response = _get_tool(authed, "deadbeefdeadbeef", "index.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_token_from_previous_root_returns_404(authed, tool_tree):
    previous = _configure(authed, tool_tree)
    _configure(authed, tool_tree / "adc")

    response = _get_tool(authed, previous, "index.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_symlink_leaving_allowed_roots_returns_403(authed, tool_tree, tmp_path):
    target = tmp_path / "outside.html"
    target.write_text("<h1>outside</h1>", encoding="utf-8")
    _make_symlink_or_skip(target, tool_tree / "escape.html")
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "escape.html")

    assert response.status_code == 403
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_symlink_leaving_configured_folder_returns_403(
    authed, tool_tree, tmp_path, monkeypatch
):
    # Widen the allowed roots so only the configured-folder check can reject.
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(tmp_path))
    target = tmp_path / "sibling.html"
    target.write_text("<h1>sibling</h1>", encoding="utf-8")
    _make_symlink_or_skip(target, tool_tree / "sibling.html")
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "sibling.html")

    assert response.status_code == 403
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_dangling_symlink_inside_root_returns_404(authed, tool_tree):
    _make_symlink_or_skip(tool_tree / "missing.html", tool_tree / "dangling.html")
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "dangling.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


@pytest.mark.parametrize(
    "rel",
    ["adc/../index.html", "../index.html", "%2e%2e/index.html"],
    ids=["nested-dotdot", "leading-dotdot", "encoded-dotdot"],
)
def test_traversal_rel_returns_404(authed, tool_tree, rel):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, rel)

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_dotfile_rel_returns_404(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, ".hidden.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_missing_file_returns_404(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "nope.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_directory_rel_returns_404(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "adc")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_no_root_configured_returns_404(authed):
    response = _get_tool(authed, "deadbeefdeadbeef", "index.html")

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_unauthenticated_returns_401(client):
    response = client.get("/apps/html-render/tool/deadbeefdeadbeef/index.html")

    assert response.status_code == 401
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_tool_response_carries_security_headers(authed, tool_tree):
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "index.html")

    assert response.status_code == 200
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["Referrer-Policy"] == "no-referrer"
    assert response.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert response.headers["Cache-Control"] == "no-store"


def test_file_above_max_bytes_returns_413(authed, tool_tree, monkeypatch):
    monkeypatch.setattr(config, "MAX_TOOL_BYTES", 1)
    token = _configure(authed, tool_tree)

    response = _get_tool(authed, token, "index.html")

    assert response.status_code == 413
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)
