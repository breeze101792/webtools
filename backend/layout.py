import re
from copy import deepcopy

from . import config, db

GROUP_ID_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*")
CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")
GROUP_KEYS = frozenset({"id", "name", "apps"})
LAYOUT_KEYS = frozenset({"groups", "ungrouped"})
RESERVED_GROUP_NAMES = frozenset({"ungrouped"})


class LayoutError(ValueError):
    pass


def _empty_layout():
    return {"groups": [], "ungrouped": []}


def _valid_group_id(value):
    return (
        isinstance(value, str)
        and 1 <= len(value) <= config.MAX_GROUP_ID_LEN
        and GROUP_ID_RE.fullmatch(value) is not None
    )


def _clean_group_name(value):
    if not isinstance(value, str):
        return None
    trimmed = value.strip()
    if not trimmed or len(trimmed) > config.MAX_GROUP_NAME_LEN:
        return None
    if CONTROL_CHARS.search(trimmed) is not None:
        return None
    if trimmed.lower() in RESERVED_GROUP_NAMES:
        return None
    return trimmed


def normalize(raw, known_slugs):
    """Turn stored layout data into a shape that always validates."""
    known = list(known_slugs)
    known_set = set(known)
    layout = _empty_layout()

    if not isinstance(raw, dict):
        layout["ungrouped"] = known
        return layout

    raw_groups = raw.get("groups")
    if not isinstance(raw_groups, list):
        raw_groups = []

    assigned = set()
    seen_ids = set()
    seen_names = set()
    groups = []

    for item in raw_groups:
        if len(groups) >= config.MAX_LAYOUT_GROUPS:
            break
        if not isinstance(item, dict):
            continue
        group_id = item.get("id")
        name = _clean_group_name(item.get("name"))
        apps = item.get("apps")
        if not _valid_group_id(group_id):
            continue
        if group_id in seen_ids:
            continue
        if name is None:
            continue
        name_key = name.lower()
        if name_key in seen_names:
            continue
        if not isinstance(apps, list):
            continue

        kept = []
        for slug in apps:
            if not isinstance(slug, str) or slug not in known_set:
                continue
            if slug in assigned:
                continue
            assigned.add(slug)
            kept.append(slug)

        seen_ids.add(group_id)
        seen_names.add(name_key)
        groups.append({"id": group_id, "name": name, "apps": kept})

    ungrouped = []
    raw_ungrouped = raw.get("ungrouped")
    if isinstance(raw_ungrouped, list):
        for slug in raw_ungrouped:
            if not isinstance(slug, str) or slug not in known_set:
                continue
            if slug in assigned:
                continue
            assigned.add(slug)
            ungrouped.append(slug)

    for slug in known:
        if slug not in assigned:
            assigned.add(slug)
            ungrouped.append(slug)

    layout["groups"] = groups
    layout["ungrouped"] = ungrouped
    return layout


def validate(value, known_slugs):
    """Strictly validate a layout write and return its canonical form."""
    known = list(known_slugs)
    known_set = set(known)

    if not isinstance(value, dict):
        raise LayoutError("Layout must be an object")
    for key in value:
        if key not in LAYOUT_KEYS:
            raise LayoutError(f"Unknown layout field: {key}")

    groups = value.get("groups")
    if not isinstance(groups, list):
        raise LayoutError("Layout groups must be a list")
    if len(groups) > config.MAX_LAYOUT_GROUPS:
        raise LayoutError(f"At most {config.MAX_LAYOUT_GROUPS} groups are allowed")

    raw_ungrouped = value.get("ungrouped", [])
    if not isinstance(raw_ungrouped, list):
        raise LayoutError("Layout ungrouped must be a list")

    assigned = set()
    seen_ids = set()
    seen_names = set()
    canonical_groups = []

    for group in groups:
        if not isinstance(group, dict):
            raise LayoutError("Every group must be an object")
        for key in group:
            if key not in GROUP_KEYS:
                raise LayoutError(f"Unknown group field: {key}")

        group_id = group.get("id")
        if not _valid_group_id(group_id):
            raise LayoutError("Group id must be 1-64 valid characters")
        if group_id in seen_ids:
            raise LayoutError("Group ids must be unique")

        name = group.get("name")
        if not isinstance(name, str):
            raise LayoutError("Group name must be a string")
        name = name.strip()
        if not name or len(name) > config.MAX_GROUP_NAME_LEN:
            raise LayoutError(
                f"Group name must be 1-{config.MAX_GROUP_NAME_LEN} characters"
            )
        if CONTROL_CHARS.search(name):
            raise LayoutError("Group name contains control characters")
        if name.lower() in RESERVED_GROUP_NAMES:
            raise LayoutError("Group name is reserved")
        name_key = name.lower()
        if name_key in seen_names:
            raise LayoutError("Group names must be unique")
        seen_names.add(name_key)

        apps = group.get("apps")
        if not isinstance(apps, list):
            raise LayoutError("Group apps must be a list")
        canonical_apps = []
        for slug in apps:
            if not isinstance(slug, str) or slug not in known_set:
                raise LayoutError("Group contains an unknown app")
            if slug in assigned:
                raise LayoutError("Every app may appear only once")
            assigned.add(slug)
            canonical_apps.append(slug)

        seen_ids.add(group_id)
        canonical_groups.append(
            {"id": group_id, "name": name, "apps": canonical_apps}
        )

    ungrouped = []
    for slug in raw_ungrouped:
        if not isinstance(slug, str) or slug not in known_set:
            raise LayoutError("Ungrouped contains an unknown app")
        if slug in assigned:
            raise LayoutError("Every app may appear only once")
        assigned.add(slug)
        ungrouped.append(slug)

    for slug in known:
        if slug not in assigned:
            assigned.add(slug)
            ungrouped.append(slug)

    return {"groups": canonical_groups, "ungrouped": ungrouped}


def load(known_slugs):
    stored = db.get_portal_settings().get("layout")
    return normalize(stored, known_slugs)


def _entry_map(entries):
    return {entry["slug"]: entry for entry in entries}


def _display_slugs(layout_doc):
    slugs = []
    for group in layout_doc.get("groups", []):
        slugs.extend(group.get("apps", []))
    slugs.extend(layout_doc.get("ungrouped", []))
    return slugs


def ordered_entries(layout_doc, entries):
    index = _entry_map(entries)
    return [index[slug] for slug in _display_slugs(layout_doc) if slug in index]


def build_sections(layout_doc, entries):
    index = _entry_map(entries)
    counter = 0

    def entry(slug):
        nonlocal counter
        counter += 1
        copy = deepcopy(index[slug])
        copy["index"] = counter
        return copy

    groups = []
    for group in layout_doc.get("groups", []):
        apps = [entry(slug) for slug in group.get("apps", []) if slug in index]
        groups.append({"id": group["id"], "name": group["name"], "apps": apps})

    ungrouped = [
        entry(slug) for slug in layout_doc.get("ungrouped", []) if slug in index
    ]
    return groups, ungrouped
