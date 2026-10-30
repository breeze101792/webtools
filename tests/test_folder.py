import os

import pytest

from backend import config
from backend.util import root_token

EXPECTED_RELS = ["adc/scope.html", "index.html", "uart.html"]


def _scan(client, path=None, **kwargs):
    if path is None:
        return client.get("/apps/html-render/api/folder", **kwargs)
    return client.get("/apps/html-render/api/folder", query_string={"path": path}, **kwargs)


def _scan_ok(client, path):
    response = _scan(client, path)
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert body["ok"] is True
    return body["data"]


def _make_symlink_or_skip(target, link):
    try:
        os.symlink(target, link)
    except (OSError, NotImplementedError) as exc:
        pytest.skip(f"filesystem does not support symlinks: {exc}")


def test_lists_html_recursively_sorted(authed, tool_tree):
    data = _scan_ok(authed, str(tool_tree))

    assert data["root"] == os.path.realpath(str(tool_tree))
    assert data["token"] == root_token(str(tool_tree))
    assert isinstance(data["token"], str) and len(data["token"]) == config.ROOT_TOKEN_LEN
    assert data["truncated"] is False

    rels = [item["rel"] for item in data["tools"]]
    assert rels == EXPECTED_RELS
    assert rels == sorted(rels)

    names = [item["name"] for item in data["tools"]]
    assert names == ["scope.html", "index.html", "uart.html"]
    assert all(isinstance(item["size"], int) for item in data["tools"])
    assert all(isinstance(item["mtime"], int) for item in data["tools"])
    assert data["tools"][0]["size"] == len("<h1>scope</h1>")


def test_matches_uppercase_extension(authed, tool_tree):
    (tool_tree / "UPPER.HTML").write_text("<h1>upper</h1>", encoding="utf-8")

    data = _scan_ok(authed, str(tool_tree))

    rels = [item["rel"] for item in data["tools"]]
    assert "UPPER.HTML" in rels
    assert rels == sorted(rels)


def test_ignores_non_html_and_dot_entries(authed, tool_tree):
    (tool_tree / "script.js").write_text("console.log(1);", encoding="utf-8")
    (tool_tree / "readme.txt").write_text("text", encoding="utf-8")

    data = _scan_ok(authed, str(tool_tree))

    rels = [item["rel"] for item in data["tools"]]
    for excluded in (
        "notes.md",
        "style.css",
        "script.js",
        "readme.txt",
        ".hidden.html",
        ".git/config.html",
    ):
        assert excluded not in rels
    assert rels == EXPECTED_RELS


def test_tilde_expands(authed, tool_tree, monkeypatch):
    home = tool_tree.parent
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(home))

    data = _scan_ok(authed, "~")

    assert data["root"] == os.path.realpath(str(home))
    rels = [item["rel"] for item in data["tools"]]
    assert "tools/index.html" in rels


def test_allowed_root_itself_scans(authed, tool_tree):
    data = _scan_ok(authed, str(tool_tree))

    assert data["root"] == os.path.realpath(str(tool_tree))
    assert [item["rel"] for item in data["tools"]] == EXPECTED_RELS


def test_missing_folder_returns_404(authed, tool_tree):
    response = _scan(authed, str(tool_tree / "does-not-exist"))

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_file_path_returns_404(authed, tool_tree):
    response = _scan(authed, str(tool_tree / "index.html"))

    assert response.status_code == 404
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_folder_outside_allowed_roots_returns_403(authed, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()

    response = _scan(authed, str(outside))

    assert response.status_code == 403
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_parent_traversal_returns_403(authed, tool_tree):
    response = _scan(authed, str(tool_tree / ".."))

    assert response.status_code == 403
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


@pytest.mark.parametrize("query", [{}, {"path": ""}], ids=["missing", "empty"])
def test_missing_or_empty_path_returns_400(authed, query):
    response = authed.get("/apps/html-render/api/folder", query_string=query)

    assert response.status_code == 400
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_empty_folder_returns_empty_list(authed, tool_tree):
    empty = tool_tree / "empty"
    empty.mkdir()

    data = _scan_ok(authed, str(empty))

    assert data["tools"] == []
    assert data["truncated"] is False


def test_scan_truncates_at_max_entries(authed, tool_tree, monkeypatch):
    monkeypatch.setattr(config, "MAX_TOOL_ENTRIES", 1)

    data = _scan_ok(authed, str(tool_tree))

    assert data["truncated"] is True
    assert len(data["tools"]) == 1


def test_symlinked_directory_outside_root_is_skipped(authed, tool_tree, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "leak.html").write_text("<h1>leak</h1>", encoding="utf-8")
    _make_symlink_or_skip(outside, tool_tree / "linkdir")

    data = _scan_ok(authed, str(tool_tree))

    rels = [item["rel"] for item in data["tools"]]
    assert not any(rel.startswith("linkdir/") for rel in rels)
    assert "leak.html" not in rels
    assert rels == EXPECTED_RELS


def test_lists_htm_extension(authed, tool_tree):
    (tool_tree / "probe.htm").write_text("<h1>probe</h1>", encoding="utf-8")

    data = _scan_ok(authed, str(tool_tree))

    rels = [item["rel"] for item in data["tools"]]
    assert "probe.htm" in rels
    assert rels == sorted(rels)


def test_roots_lists_allowed_roots(authed, tool_tree):
    response = authed.get("/apps/html-render/api/roots")

    assert response.status_code == 200
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"]["roots"] == [
        {"path": os.path.realpath(str(tool_tree)), "name": "tools"}
    ]



def test_default_allowed_root_is_home(tmp_path, monkeypatch):
    monkeypatch.delenv("WEBTOOLS_ALLOWED_ROOTS", raising=False)
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.setenv("WEBTOOLS_DATA_DIR", str(tmp_path / "data"))

    from backend import config

    assert config.allowed_roots() == [str(tmp_path.resolve())]


def test_symlink_inside_allowed_root_is_scanned(authed, tmp_path, monkeypatch):
    home = tmp_path / "home"
    outside = tmp_path / "outside"
    home.mkdir()
    outside.mkdir()
    (outside / "tool.html").write_text("<h1>x</h1>", encoding="utf-8")
    (home / "link").symlink_to(outside, target_is_directory=True)
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(home))

    response = authed.get(
        "/apps/html-render/api/folder", query_string={"path": str(home / "link")}
    )

    assert response.status_code == 200, response.get_json()
    assert [tool["rel"] for tool in response.get_json()["data"]["tools"]] == ["tool.html"]


def test_symlink_target_outside_allowed_root_is_rejected(authed, tmp_path, monkeypatch):
    home = tmp_path / "home"
    outside = tmp_path / "outside"
    home.mkdir()
    outside.mkdir()
    (outside / "tool.html").write_text("<h1>x</h1>", encoding="utf-8")
    (home / "link").symlink_to(outside, target_is_directory=True)
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(home))

    response = authed.get(
        "/apps/html-render/api/folder", query_string={"path": str(outside)}
    )

    assert response.status_code == 403


def test_tool_served_through_symlinked_root(authed, tmp_path, monkeypatch):
    home = tmp_path / "home"
    outside = tmp_path / "outside"
    home.mkdir()
    outside.mkdir()
    (outside / "tool.html").write_text("<h1>x</h1>", encoding="utf-8")
    (home / "link").symlink_to(outside, target_is_directory=True)
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(home))
    link = str(home / "link")

    scan = authed.get("/apps/html-render/api/folder", query_string={"path": link})
    token = scan.get_json()["data"]["token"]
    put = authed.put("/apps/html-render/api/settings", json={"root": link})
    assert put.status_code == 200

    response = authed.get(f"/apps/html-render/tool/{token}/tool.html")

    assert response.status_code == 200
    assert response.get_data(as_text=True) == "<h1>x</h1>"
