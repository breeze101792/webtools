import pytest

from backend import config, layout

KNOWN = ["html-render", "scratchpad", "host-info"]


def _group(gid, name, apps=None):
    return {"id": gid, "name": name, "apps": [] if apps is None else list(apps)}


def _layout(groups=None, ungrouped=None):
    value = {"groups": [] if groups is None else groups}
    if ungrouped is not None:
        value["ungrouped"] = ungrouped
    return value


def _validate_and_check(value, known=KNOWN):
    normalized = layout.normalize(value, known)
    assert layout.validate(normalized, known) == normalized
    return normalized


# normalize


@pytest.mark.parametrize(
    "raw",
    [None, "not a dict", 5, [], {}, {"groups": "nope"}, {"groups": None}],
    ids=["null", "string", "int", "list", "empty-dict", "groups-string", "groups-null"],
)
def test_normalize_missing_or_bad_root_yields_all_ungrouped(raw):
    normalized = _validate_and_check(raw)

    assert normalized["groups"] == []
    assert normalized["ungrouped"] == KNOWN


@pytest.mark.parametrize(
    "bad_group",
    [
        pytest.param("not a group", id="not-dict"),
        pytest.param({"name": "Daily", "apps": []}, id="missing-id"),
        pytest.param({"id": "", "name": "Daily", "apps": []}, id="empty-id"),
        pytest.param({"id": 5, "name": "Daily", "apps": []}, id="int-id"),
        pytest.param({"id": "x" * 65, "name": "Daily", "apps": []}, id="long-id"),
        pytest.param({"id": "bad id", "name": "Daily", "apps": []}, id="space-id"),
        pytest.param({"id": "-bad", "name": "Daily", "apps": []}, id="leading-dash-id"),
        pytest.param({"id": "__proto__", "name": "Daily", "apps": []}, id="proto-id"),
        pytest.param({"id": "g-1", "apps": []}, id="missing-name"),
        pytest.param({"id": "g-1", "name": 5, "apps": []}, id="int-name"),
        pytest.param({"id": "g-1", "name": "", "apps": []}, id="empty-name"),
        pytest.param({"id": "g-1", "name": "   ", "apps": []}, id="blank-name"),
        pytest.param({"id": "g-1", "name": "x" * 41, "apps": []}, id="long-name"),
        pytest.param({"id": "g-1", "name": "bad\nname", "apps": []}, id="control-name"),
        pytest.param({"id": "g-1", "name": "Daily"}, id="missing-apps"),
        pytest.param({"id": "g-1", "name": "Daily", "apps": "nope"}, id="apps-string"),
    ],
)
def test_normalize_drops_malformed_groups(bad_group):
    normalized = _validate_and_check({"groups": [bad_group], "ungrouped": []})

    assert normalized["groups"] == []
    assert normalized["ungrouped"] == KNOWN


def test_normalize_drops_unknown_slugs_inside_groups_and_ungrouped():
    raw = {
        "groups": [_group("g-1", "Daily", ["ghost", "html-render"])],
        "ungrouped": ["nope", "scratchpad"],
    }

    normalized = _validate_and_check(raw)

    assert normalized["groups"] == [_group("g-1", "Daily", ["html-render"])]
    assert normalized["ungrouped"] == ["scratchpad", "host-info"]


def test_normalize_duplicate_group_id_keeps_first():
    raw = {
        "groups": [
            _group("g-1", "First", ["html-render"]),
            _group("g-1", "Second", ["scratchpad"]),
        ],
        "ungrouped": [],
    }

    normalized = _validate_and_check(raw)

    assert normalized["groups"] == [_group("g-1", "First", ["html-render"])]
    assert normalized["ungrouped"] == ["scratchpad", "host-info"]


def test_normalize_duplicate_group_name_is_case_insensitive_and_keeps_first():
    raw = {
        "groups": [
            _group("g-1", "Daily", ["html-render"]),
            _group("g-2", "DAILY", ["scratchpad"]),
        ],
        "ungrouped": [],
    }

    normalized = _validate_and_check(raw)

    assert normalized["groups"] == [_group("g-1", "Daily", ["html-render"])]
    assert normalized["ungrouped"] == ["scratchpad", "host-info"]


def test_normalize_duplicate_slug_keeps_first_inside_and_across_groups():
    known = ["a", "b", "c"]
    raw = {
        "groups": [
            _group("g-1", "One", ["a", "a", "b"]),
            _group("g-2", "Two", ["b", "c"]),
        ],
        "ungrouped": ["a", "c"],
    }

    normalized = _validate_and_check(raw, known)

    assert normalized["groups"] == [
        _group("g-1", "One", ["a", "b"]),
        _group("g-2", "Two", ["c"]),
    ]
    assert normalized["ungrouped"] == []


def test_normalize_truncates_to_max_groups_and_moves_their_apps_to_ungrouped():
    known = [f"app-{index}" for index in range(15)]
    raw_groups = [
        _group(f"g-{index}", f"Group {index}", [f"app-{index}"])
        for index in range(13)
    ]

    normalized = _validate_and_check({"groups": raw_groups, "ungrouped": []}, known)

    assert len(normalized["groups"]) == config.MAX_LAYOUT_GROUPS
    assert normalized["groups"][-1]["apps"] == ["app-11"]
    assert normalized["ungrouped"] == ["app-12", "app-13", "app-14"]


def test_normalize_preserves_stored_ungrouped_order():
    known = ["a", "b", "c"]
    normalized = _validate_and_check(
        _layout(groups=[], ungrouped=["c", "a"]), known
    )

    assert normalized["ungrouped"] == ["c", "a", "b"]


def test_normalize_appends_missing_known_slugs_in_registry_order():
    known = ["a", "b", "c"]
    normalized = _validate_and_check(
        _layout(groups=[_group("g-1", "One", ["b"])], ungrouped=["c"]), known
    )

    assert normalized["groups"] == [_group("g-1", "One", ["b"])]
    assert normalized["ungrouped"] == ["c", "a"]


@pytest.mark.parametrize(
    "raw",
    [
        None,
        "junk",
        5,
        [],
        {},
        {"groups": "junk", "ungrouped": "junk"},
        {"groups": [None, 5, "x", {"id": "__proto__"}]},
        {"groups": [{"id": "g", "name": "N", "apps": [5, None, "ghost"]}]},
        {"groups": [_group("g-1", "Daily", ["html-render"])], "ungrouped": ["html-render"]},
        {
            "groups": [
                _group(f"g-{index}", f"Group {index}", ["html-render"])
                for index in range(13)
            ],
            "ungrouped": ["ghost"],
        },
        {"groups": [], "ungrouped": [5, None, "ghost", "scratchpad", "scratchpad"]},
    ],
    ids=[
        "null",
        "string",
        "int",
        "list",
        "empty-dict",
        "bad-both",
        "bad-group-entries",
        "bad-app-entries",
        "duplicate-across-sections",
        "too-many-groups",
        "bad-ungrouped-entries",
    ],
)
def test_normalize_output_always_validates(raw):
    normalized = layout.normalize(raw, KNOWN)

    assert layout.validate(normalized, KNOWN) == normalized


# validate


@pytest.mark.parametrize("value", [None, "junk", 5, []], ids=["null", "string", "int", "list"])
def test_validate_rejects_non_object_layout(value):
    with pytest.raises(layout.LayoutError):
        layout.validate(value, KNOWN)


def test_validate_rejects_unknown_layout_key():
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [], "extra": 1}, KNOWN)


def test_validate_rejects_unknown_group_key():
    raw = {"groups": [{"id": "g-1", "name": "Daily", "apps": [], "extra": 1}]}

    with pytest.raises(layout.LayoutError):
        layout.validate(raw, KNOWN)


@pytest.mark.parametrize(
    "value",
    [
        pytest.param({"ungrouped": []}, id="missing"),
        pytest.param({"groups": None}, id="null"),
        pytest.param({"groups": "nope"}, id="string"),
    ],
)
def test_validate_rejects_missing_or_non_list_groups(value):
    with pytest.raises(layout.LayoutError):
        layout.validate(value, KNOWN)


def test_validate_rejects_too_many_groups():
    groups = [_group(f"g-{index}", f"Group {index}") for index in range(13)]

    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": groups}, KNOWN)


def test_validate_rejects_group_that_is_not_an_object():
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": ["nope"]}, KNOWN)


@pytest.mark.parametrize(
    "group",
    [
        pytest.param({"name": "Daily", "apps": []}, id="missing-id"),
        pytest.param({"id": "", "name": "Daily", "apps": []}, id="empty-id"),
        pytest.param({"id": 5, "name": "Daily", "apps": []}, id="int-id"),
        pytest.param({"id": "x" * 65, "name": "Daily", "apps": []}, id="too-long-id"),
        pytest.param({"id": "bad id", "name": "Daily", "apps": []}, id="space-id"),
        pytest.param({"id": "-bad", "name": "Daily", "apps": []}, id="leading-dash-id"),
        pytest.param({"id": "bad!", "name": "Daily", "apps": []}, id="punct-id"),
        pytest.param({"id": "__proto__", "name": "Daily", "apps": []}, id="proto-id"),
    ],
)
def test_validate_rejects_bad_group_ids(group):
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [group]}, KNOWN)


def test_validate_rejects_duplicate_group_ids():
    raw = {"groups": [_group("g-1", "One"), _group("g-1", "Two")]}

    with pytest.raises(layout.LayoutError):
        layout.validate(raw, KNOWN)


@pytest.mark.parametrize(
    "name",
    [
        pytest.param("", id="empty"),
        pytest.param("   ", id="blank"),
        pytest.param("x" * 41, id="too-long"),
        pytest.param("bad\nname", id="control"),
        pytest.param(5, id="int"),
    ],
)
def test_validate_rejects_bad_group_names(name):
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [_group("g-1", name)]}, KNOWN)


def test_validate_rejects_duplicate_group_names_case_insensitively():
    raw = {"groups": [_group("g-1", "Daily"), _group("g-2", "DAILY")]}

    with pytest.raises(layout.LayoutError):
        layout.validate(raw, KNOWN)


@pytest.mark.parametrize(
    "group",
    [
        pytest.param({"id": "g-1", "name": "Daily"}, id="missing"),
        pytest.param({"id": "g-1", "name": "Daily", "apps": "nope"}, id="string"),
        pytest.param({"id": "g-1", "name": "Daily", "apps": None}, id="null"),
    ],
)
def test_validate_rejects_non_list_apps(group):
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [group]}, KNOWN)


@pytest.mark.parametrize(
    "apps",
    [
        pytest.param([5], id="int"),
        pytest.param([None], id="null"),
        pytest.param([["html-render"]], id="list"),
    ],
)
def test_validate_rejects_non_string_app_slugs(apps):
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [_group("g-1", "Daily", apps)]}, KNOWN)


def test_validate_rejects_unknown_app_slugs():
    with pytest.raises(layout.LayoutError):
        layout.validate({"groups": [_group("g-1", "Daily", ["ghost"])]}, KNOWN)


def test_validate_rejects_duplicate_slug_within_one_group():
    with pytest.raises(layout.LayoutError):
        layout.validate(
            {"groups": [_group("g-1", "Daily", ["html-render", "html-render"])]},
            KNOWN,
        )


def test_validate_rejects_duplicate_slug_across_groups():
    raw = {
        "groups": [
            _group("g-1", "One", ["html-render"]),
            _group("g-2", "Two", ["html-render"]),
        ]
    }

    with pytest.raises(layout.LayoutError):
        layout.validate(raw, KNOWN)


def test_validate_rejects_duplicate_slug_between_group_and_ungrouped():
    raw = {
        "groups": [_group("g-1", "One", ["html-render"])],
        "ungrouped": ["html-render"],
    }

    with pytest.raises(layout.LayoutError):
        layout.validate(raw, KNOWN)


@pytest.mark.parametrize(
    "value",
    [
        pytest.param({"groups": [], "ungrouped": None}, id="null"),
        pytest.param({"groups": [], "ungrouped": "nope"}, id="string"),
        pytest.param({"groups": [], "ungrouped": [5]}, id="int-entry"),
        pytest.param({"groups": [], "ungrouped": ["ghost"]}, id="unknown-entry"),
    ],
)
def test_validate_rejects_bad_ungrouped(value):
    with pytest.raises(layout.LayoutError):
        layout.validate(value, KNOWN)


def test_validate_trims_names_and_preserves_supplied_order():
    raw = {
        "groups": [_group("g-1", "  Daily  ", ["host-info"])],
        "ungrouped": ["scratchpad"],
    }

    canonical = layout.validate(raw, KNOWN)

    assert canonical["groups"] == [_group("g-1", "Daily", ["host-info"])]
    assert canonical["ungrouped"] == ["scratchpad", "html-render"]


@pytest.mark.parametrize(
    "value",
    [
        pytest.param({"groups": [], "ungrouped": []}, id="empty-both"),
        pytest.param({"groups": []}, id="missing-ungrouped"),
    ],
)
def test_validate_accepts_empty_groups_and_ungrouped(value):
    canonical = layout.validate(value, KNOWN)

    assert canonical == {"groups": [], "ungrouped": KNOWN}


def test_validate_appends_missing_known_slugs_in_registry_order():
    known = ["a", "b", "c"]
    canonical = layout.validate({"groups": []}, known)

    assert canonical == {"groups": [], "ungrouped": ["a", "b", "c"]}


def test_validate_never_drops_or_rewrites_supplied_slugs():
    known = ["a", "b", "c"]
    canonical = layout.validate(
        {"groups": [_group("g-1", "One", ["c"])], "ungrouped": ["a"]}, known
    )

    assert canonical["groups"][0]["apps"] == ["c"]
    assert canonical["ungrouped"] == ["a", "b"]


def test_validate_accepts_the_documented_limits():
    canonical = layout.validate(
        {
            "groups": [
                _group("a" * config.MAX_GROUP_ID_LEN, "x" * config.MAX_GROUP_NAME_LEN)
            ]
        },
        KNOWN,
    )

    assert canonical["groups"][0]["id"] == "a" * config.MAX_GROUP_ID_LEN
    assert canonical["groups"][0]["name"] == "x" * config.MAX_GROUP_NAME_LEN


# load


def test_load_normalizes_the_stored_layout(monkeypatch):
    monkeypatch.setattr(
        layout.db,
        "get_portal_settings",
        lambda: {"layout": {"groups": "broken", "ungrouped": ["scratchpad"]}},
    )

    document = layout.load(KNOWN)

    assert document == {
        "groups": [],
        "ungrouped": ["scratchpad", "html-render", "host-info"],
    }


def test_load_without_a_stored_layout_returns_all_ungrouped(monkeypatch):
    monkeypatch.setattr(layout.db, "get_portal_settings", lambda: {"title": "Web Tools"})

    document = layout.load(KNOWN)

    assert document == {"groups": [], "ungrouped": KNOWN}


# ordered_entries


def test_ordered_entries_follows_groups_then_ungrouped():
    entries = [{"slug": slug, "name": slug.upper()} for slug in KNOWN]
    document = {
        "groups": [_group("g-1", "One", ["host-info", "html-render"])],
        "ungrouped": ["scratchpad"],
    }

    ordered = layout.ordered_entries(document, entries)

    assert [entry["slug"] for entry in ordered] == [
        "host-info",
        "html-render",
        "scratchpad",
    ]


def test_ordered_entries_skips_slugs_without_an_entry():
    entries = [{"slug": "html-render"}]
    document = {
        "groups": [_group("g-1", "One", ["host-info", "html-render"])],
        "ungrouped": ["scratchpad"],
    }

    ordered = layout.ordered_entries(document, entries)

    assert [entry["slug"] for entry in ordered] == ["html-render"]


# build_sections


def test_build_sections_numbers_entries_across_display_order():
    entries = [{"slug": slug, "name": slug} for slug in KNOWN]
    document = {
        "groups": [_group("g-1", "One", ["host-info"])],
        "ungrouped": ["html-render", "scratchpad"],
    }

    groups, ungrouped = layout.build_sections(document, entries)

    assert groups == [
        {
            "id": "g-1",
            "name": "One",
            "apps": [{"slug": "host-info", "name": "host-info", "index": 1}],
        }
    ]
    assert [entry["slug"] for entry in ungrouped] == ["html-render", "scratchpad"]
    assert [entry["index"] for entry in ungrouped] == [2, 3]


def test_build_sections_deep_copies_entries():
    entries = [{"slug": slug, "extra": {"touched": False}} for slug in KNOWN]
    document = {"groups": [], "ungrouped": KNOWN}

    _, ungrouped = layout.build_sections(document, entries)
    ungrouped[0]["extra"]["touched"] = True

    assert entries[0]["extra"]["touched"] is False
    assert ungrouped[0] is not entries[0]


# reserved group names


@pytest.mark.parametrize(
    "name",
    ["Ungrouped", "ungrouped", "  UNGROUPED  "],
    ids=["title-case", "lower", "padded"],
)
def test_validate_rejects_the_reserved_ungrouped_name(name):
    with pytest.raises(layout.LayoutError, match="Group name is reserved"):
        layout.validate({"groups": [_group("g-1", name, ["html-render"])]}, KNOWN)


@pytest.mark.parametrize(
    "name",
    ["Ungrouped", "ungrouped", "  UNGROUPED  "],
    ids=["title-case", "lower", "padded"],
)
def test_normalize_drops_the_reserved_ungrouped_name_into_ungrouped(name):
    normalized = _validate_and_check(
        {
            "groups": [_group("g-1", name, ["html-render"])],
            "ungrouped": ["scratchpad"],
        }
    )

    assert normalized["groups"] == []
    assert normalized["ungrouped"] == ["scratchpad", "html-render", "host-info"]
