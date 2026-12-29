import os

import pytest

from backend import config
from backend.util import root_token

CORRUPT_SETTINGS = '{"broken": true'

DOCUMENTED_FOLDER_ICONS = (
    "code",
    "chip",
    "book",
    "chart",
    "doc",
    "image",
    "folder",
    "star",
    "terminal",
    "gear",
    "waveform",
    "bug",
    "home",
    "clock",
    "wrench",
    "database",
    "calendar",
    "camera",
    "cloud",
    "flask",
    "globe",
    "key",
    "layers",
    "link",
    "lock",
    "mail",
    "music",
    "puzzle",
    "rocket",
    "search",
    "shield",
    "video",
)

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

    assert data == {
        "root": None,
        "last_tool": None,
        "folders": [],
        "tabs": [],
        "token": None,
    }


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
    assert data == {
        "root": None,
        "last_tool": None,
        "folders": [],
        "tabs": [],
        "token": None,
    }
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

    assert data == {
        "root": None,
        "last_tool": None,
        "folders": [],
        "tabs": [],
        "token": None,
    }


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
        {"path": str(extra.resolve()), "name": "second", "icon": None},
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None},
    ]


def test_put_stores_folder_nickname(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": "  Work tools  "}]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Work tools", "icon": None}
    ]


def test_put_defaults_empty_nickname_to_basename(authed, tool_tree):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "name": "   "}]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None}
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

    assert data["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None}
    ]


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

    assert data["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None}
    ]


def test_get_settings_includes_saved_folders(authed, tool_tree):
    _put_settings(authed, {"folders": [{"path": str(tool_tree), "name": "Tools"}]})

    data = _get_settings(authed)

    assert data["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Tools", "icon": None}
    ]


def test_put_stores_folder_icon_from_allowlist(authed, tool_tree):
    response = _put_settings(
        authed,
        {"folders": [{"path": str(tool_tree), "name": "Tools", "icon": "chip"}]},
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Tools", "icon": "chip"}
    ]
    assert _get_settings(authed)["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Tools", "icon": "chip"}
    ]


@pytest.mark.parametrize(
    "entry",
    [
        pytest.param({}, id="omitted"),
        pytest.param({"icon": None}, id="null"),
    ],
)
def test_put_returns_null_icon_when_not_set(authed, tool_tree, entry):
    payload = {"path": str(tool_tree), **entry}

    response = _put_settings(authed, {"folders": [payload]})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None}
    ]


@pytest.mark.parametrize(
    "icon", ["anchor", "Code", "", 5, ["code"]], ids=["unknown", "case", "empty", "int", "list"]
)
def test_put_rejects_invalid_folder_icon(authed, tool_tree, icon):
    response = _put_settings(
        authed, {"folders": [{"path": str(tool_tree), "icon": icon}]}
    )

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Invalid folder"


def test_folder_icons_match_the_documented_thirty_two():
    assert config.FOLDER_ICONS == DOCUMENTED_FOLDER_ICONS
    assert len(config.FOLDER_ICONS) == len(set(config.FOLDER_ICONS))


@pytest.mark.parametrize("icon", DOCUMENTED_FOLDER_ICONS)
def test_put_accepts_every_documented_folder_icon(authed, tool_tree, icon):
    response = _put_settings(
        authed,
        {"folders": [{"path": str(tool_tree), "name": "Tools", "icon": icon}]},
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Tools", "icon": icon}
    ]
    assert _get_settings(authed)["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "Tools", "icon": icon}
    ]


def test_stored_unknown_icon_reads_back_as_null(authed, app, tool_tree):
    import json

    second = tool_tree / "second"
    second.mkdir()
    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "folders": [
                            {"path": str(tool_tree), "name": "tools", "icon": "anchor"},
                            {"path": str(second), "name": "second", "icon": 5},
                        ]
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["folders"] == [
        {"path": str(tool_tree.resolve()), "name": "tools", "icon": None},
        {"path": str(second.resolve()), "name": "second", "icon": None},
    ]


def test_put_stores_tabs_in_open_order(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(tool_tree), str(extra)]})

    response = _put_settings(authed, {"tabs": [str(extra), str(tool_tree)]})

    assert response.status_code == 200, response.get_json()
    data = response.get_json()["data"]
    assert data["tabs"] == [str(extra.resolve()), str(tool_tree.resolve())]
    assert _get_settings(authed)["tabs"] == data["tabs"]


def test_put_deduplicates_tabs_keeping_the_first(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(tool_tree), str(extra)]})

    response = _put_settings(
        authed, {"tabs": [str(extra), str(tool_tree), str(extra), str(tool_tree)]}
    )

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [
        str(extra.resolve()),
        str(tool_tree.resolve()),
    ]


def test_put_rejects_non_list_tabs(authed, tool_tree):
    _put_settings(authed, {"folders": [str(tool_tree)]})

    response = _put_settings(authed, {"tabs": str(tool_tree)})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Invalid tab list"


@pytest.mark.parametrize(
    "tab", [5, None, "", "   "], ids=["int", "null", "empty", "blank"]
)
def test_put_rejects_invalid_tab_entry(authed, tool_tree, tab):
    _put_settings(authed, {"folders": [str(tool_tree)]})

    response = _put_settings(authed, {"tabs": [tab]})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Invalid tab"


def test_put_rejects_more_than_max_tabs(authed, tool_tree, monkeypatch):
    _put_settings(authed, {"folders": [str(tool_tree)]})
    monkeypatch.setattr(config, "MAX_SAVED_FOLDERS", 1)

    response = _put_settings(authed, {"tabs": [str(tool_tree), str(tool_tree)]})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Invalid tab list"


def test_put_rejects_tab_not_in_saved_folders(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(tool_tree)]})

    response = _put_settings(authed, {"tabs": [str(extra)]})

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == "Tab is not a saved folder"


def test_put_rejects_tab_outside_allowed_roots(authed, tool_tree):
    _put_settings(authed, {"folders": [str(tool_tree)]})

    response = _put_settings(authed, {"tabs": ["/etc"]})

    assert response.status_code == 403
    body = response.get_json()
    assert body["ok"] is False


def test_put_closes_a_tab_whose_folder_vanished(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(tool_tree), str(extra)]})
    _put_settings(authed, {"tabs": [str(tool_tree), str(extra)]})
    extra.rmdir()

    response = _put_settings(authed, {"tabs": [str(tool_tree)]})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [str(tool_tree.resolve())]


def test_put_folders_without_tabs_prunes_unsaved_tabs(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(tool_tree), str(extra)]})
    _put_settings(authed, {"tabs": [str(extra), str(tool_tree)]})

    response = _put_settings(authed, {"folders": [str(tool_tree)]})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [str(tool_tree.resolve())]


def test_put_folders_and_tabs_together_use_the_new_folders(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()

    rejected = _put_settings(
        authed, {"folders": [str(tool_tree)], "tabs": [str(extra)]}
    )

    assert rejected.status_code == 400
    assert rejected.get_json()["error"] == "Tab is not a saved folder"

    accepted = _put_settings(
        authed, {"folders": [str(tool_tree), str(extra)], "tabs": [str(extra)]}
    )

    assert accepted.status_code == 200, accepted.get_json()
    assert accepted.get_json()["data"]["tabs"] == [str(extra.resolve())]


def test_put_saved_root_appends_it_to_tabs(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(extra), str(tool_tree)]})
    _put_settings(authed, {"tabs": [str(extra)]})

    response = _put_settings(authed, {"root": str(tool_tree)})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [
        str(extra.resolve()),
        str(tool_tree.resolve()),
    ]


def test_put_unsaved_root_adds_no_tab(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(authed, {"folders": [str(extra)]})
    _put_settings(authed, {"tabs": [str(extra)]})

    response = _put_settings(authed, {"root": str(tool_tree)})

    assert response.status_code == 200, response.get_json()
    data = response.get_json()["data"]
    assert data["root"] == str(tool_tree.resolve())
    assert data["tabs"] == [str(extra.resolve())]


def test_put_tabs_keeps_the_existing_root(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(
        authed,
        {"root": str(tool_tree), "folders": [str(tool_tree), str(extra)]},
    )

    response = _put_settings(authed, {"tabs": [str(extra)]})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [
        str(extra.resolve()),
        str(tool_tree.resolve()),
    ]


def test_put_echoing_stored_tabs_keeps_a_saved_root_tab(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(
        authed,
        {"root": str(tool_tree), "folders": [str(tool_tree), str(extra)]},
    )
    stored = _get_settings(authed)["tabs"]

    response = _put_settings(authed, {"tabs": stored})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == stored


def test_put_null_root_leaves_tabs_unchanged(authed, tool_tree):
    extra = tool_tree / "second"
    extra.mkdir()
    _put_settings(
        authed,
        {"root": str(tool_tree), "folders": [str(tool_tree), str(extra)]},
    )
    _put_settings(authed, {"tabs": [str(extra), str(tool_tree)]})

    response = _put_settings(authed, {"root": None})

    assert response.status_code == 200, response.get_json()
    assert response.get_json()["data"]["tabs"] == [
        str(extra.resolve()),
        str(tool_tree.resolve()),
    ]


def test_stored_tabs_read_back_normalised(authed, app, tool_tree):
    import json

    second = tool_tree / "second"
    second.mkdir()
    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "root": str(tool_tree),
                        "folders": [
                            {"path": str(tool_tree), "name": "tools"},
                            {"path": str(second), "name": "second"},
                        ],
                        "tabs": [
                            5,
                            None,
                            str(second),
                            str(second),
                            str(tool_tree / "vanished"),
                            str(tool_tree),
                        ],
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["tabs"] == [str(second.resolve()), str(tool_tree.resolve())]


def test_stored_unsaved_root_adds_no_tab(authed, app, tool_tree):
    import json

    second = tool_tree / "second"
    second.mkdir()
    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "root": str(tool_tree),
                        "folders": [{"path": str(second), "name": "second"}],
                        "tabs": [str(second)],
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["root"] == str(tool_tree)
    assert data["tabs"] == [str(second.resolve())]


def test_stored_tabs_without_the_root_get_it_appended(authed, app, tool_tree):
    import json

    second = tool_tree / "second"
    second.mkdir()
    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "root": str(tool_tree),
                        "folders": [
                            {"path": str(tool_tree), "name": "tools"},
                            {"path": str(second), "name": "second"},
                        ],
                        "tabs": [str(second)],
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["tabs"] == [str(second.resolve()), str(tool_tree.resolve())]


def test_stored_non_list_tabs_read_as_empty(authed, app, tool_tree):
    import json

    (app.data_directory / "settings.json").write_text(
        json.dumps(
            {
                "version": 1,
                "portal": {},
                "apps": {
                    "html-render": {
                        "root": str(tool_tree),
                        "folders": [{"path": str(tool_tree), "name": "tools"}],
                        "tabs": str(tool_tree),
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    data = _get_settings(authed)

    assert data["tabs"] == [str(tool_tree.resolve())]
