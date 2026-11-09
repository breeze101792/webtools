import os

import pytest

from backend import config
from backend.util import root_token

CORRUPT_SETTINGS = '{"broken": true'

WRONG_TYPES = [
    pytest.param({"root": 5}, id="root-int"),
    pytest.param({"root": []}, id="root-list"),
    pytest.param({"last_tool": 5}, id="last-tool-int"),
    pytest.param({"last_tool": ["adc/scope.html"]}, id="last-tool-list"),
]


def _get_settings(client):
    response = client.get("/apps/html-render/api/settings")
    assert response.status_code == 200, response.get_json()
    body = response.get_json()
    assert body["ok"] is True
    return body["data"]


def _put_settings(client, payload):
    return client.put("/apps/html-render/api/settings", json=payload)


def test_get_settings_fresh_returns_nulls(authed):
    data = _get_settings(authed)

    assert data == {"root": None, "last_tool": None, "folders": [], "token": None}


def test_put_stores_root_and_last_tool(authed, tool_tree):
    response = _put_settings(
        authed, {"root": str(tool_tree), "last_tool": "adc/scope.html"}
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    data = body["data"]
    assert data["root"] == os.path.realpath(str(tool_tree))
    assert data["last_tool"] == "adc/scope.html"
    assert data["token"] == root_token(str(tool_tree))
    assert isinstance(data["token"], str) and len(data["token"]) == config.ROOT_TOKEN_LEN

    assert _get_settings(authed) == data


def test_put_null_root_clears_root_and_last_tool(authed, tool_tree):
    _put_settings(authed, {"root": str(tool_tree), "last_tool": "index.html"})

    response = _put_settings(authed, {"root": None})

    assert response.status_code == 200
    data = response.get_json()["data"]
    assert data == {"root": None, "last_tool": None, "folders": [], "token": None}
    assert _get_settings(authed) == data


def test_put_root_outside_allowed_roots_returns_403(authed, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()

    response = _put_settings(authed, {"root": str(outside)})

    assert response.status_code == 403
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)

    assert _get_settings(authed)["root"] is None


def test_put_rejects_missing_directory_as_root(authed, tool_tree):
    response = _put_settings(authed, {"root": str(tool_tree / "missing")})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_put_rejects_unknown_keys(authed):
    response = _put_settings(authed, {"bogus": "value"})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


@pytest.mark.parametrize("payload", WRONG_TYPES)
def test_put_rejects_wrong_types(authed, payload):
    response = _put_settings(authed, payload)

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


@pytest.mark.parametrize(
    "last_tool",
    ["/etc/passwd", "../secret.html", "adc/../../secret.html"],
    ids=["absolute", "dotdot", "nested-dotdot"],
)
def test_put_rejects_bad_last_tool(authed, last_tool):
    response = _put_settings(authed, {"last_tool": last_tool})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_put_rejects_non_object_body(authed):
    response = authed.put("/apps/html-render/api/settings", data="not json", content_type="text/plain")

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_corrupt_settings_reads_as_empty(authed, app):
    (app.data_directory / "settings.json").write_text(CORRUPT_SETTINGS, encoding="utf-8")

    data = _get_settings(authed)

    assert data == {"root": None, "last_tool": None, "folders": [], "token": None}


def test_legacy_settings_are_migrated_under_the_first_app(authed, app, tool_tree):
    import json

    (app.data_directory / "settings.json").write_text(
        json.dumps({"root": str(tool_tree), "last_tool": "index.html"}),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["root"] == str(tool_tree)
    assert data["last_tool"] == "index.html"
    document = json.loads((app.data_directory / "settings.json").read_text(encoding="utf-8"))
    assert document["version"] == 1
    assert document["apps"]["html-render"]["root"] == str(tool_tree)
    assert "root" not in document


def test_settings_document_is_namespaced(authed, app, tool_tree):
    import json

    _put_settings(authed, {"root": str(tool_tree)})

    document = json.loads((app.data_directory / "settings.json").read_text(encoding="utf-8"))
    assert set(document) == {"version", "portal", "apps"}
    assert document["apps"]["html-render"]["root"] == str(tool_tree)


def test_put_stores_saved_folders(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()

    response = _put_settings(
        authed, {"folders": [str(extra), str(tool_tree), str(extra)]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(extra.resolve()), "name": "second"},
        {"path": str(tool_tree.resolve()), "name": "tools"},
    ]


def test_put_stores_folder_nickname(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": "  Work tools  "}]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Work tools"}
    ]


def test_put_defaults_empty_nickname_to_basename(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": "   "}]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools"}
    ]


def test_put_rejects_overlong_nickname(authed, tool_tree):
    nickname = "x" * (config.MAX_FOLDER_NAME_LEN + 1)

    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": nickname}]}
    )

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_legacy_string_folders_gain_a_name(authed, app, tool_tree):
    import json

    (app.data_directory / "settings.json").write_text(
        json.dumps({"version": 1, "portal": {}, "apps": {"html-render": {"folders": [str(tool_tree)]}}}),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["folders"] == [{"path": str(tool_tree.resolve()), "name": "tools"}]


def test_put_rejects_folder_outside_allowed_roots(authed):
    response = _put_settings(authed, {"folders": ["/etc"]})

    assert response.status_code == 403
    body = response.get_json()
    assert body["ok"] is False


def test_put_rejects_non_list_folders(authed, tool_tree):
    response = _put_settings(authed, {"folders": str(tool_tree)})

    assert response.status_code == 400


def test_put_rejects_non_string_folder(authed):
    response = _put_settings(authed, {"folders": [5]})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False


def test_put_rejects_folder_entry_with_unknown_keys(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": "tools", "extra": 1}]}
    )

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_put_rejects_non_string_nickname(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": 5}]}
    )

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_put_rejects_more_than_max_folders(authed, tool_tree, monkeypatch):
    extra = tool_tree / "second"
    extra.mkdir()
    monkeypatch.setattr(config, "MAX_SAVED_FOLDERS", 1)

    response = _put_settings(
        authed, {"folders": [str(tool_tree), str(extra)]}
    )

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_legacy_malformed_folders_are_skipped(authed, app, tool_tree):
    import json

    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "folders": [5, {"name": "x"}, {"path": ""}, {"path": str(tool_tree), "name": 5}, str(tool_tree)]
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["folders"] == [{"path": str(tool_tree.resolve()), "name": "tools"}]


def test_get_settings_includes_saved_folders(authed, tool_tree):
    _put_settings(authed, {"folders": [{"path": str(tool_tree), "name": "Tools"}]})

    data = _get_settings(authed)

    assert data["folders"] == [{"path": str(tool_tree.resolve()), "name": "Tools"}]
