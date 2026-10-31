from zoneinfo import available_timezones

from flask import Blueprint, redirect, render_template, request, url_for

from ... import auth, db
from ...util import err, ok
from ..icons import icon_url
from . import NAME, SLUG

bp = Blueprint("timezone", __name__, url_prefix=f"/apps/{SLUG}")

DEFAULT_SETTINGS = {"cities": [], "format": "24h"}
MAX_CITIES = 12
FORMATS = frozenset({"12h", "24h"})
OTHER_GROUP = "Other"

_AVAILABLE_ZONES = None
_ZONE_GROUPS = None


def available_zones():
    global _AVAILABLE_ZONES
    if _AVAILABLE_ZONES is None:
        _AVAILABLE_ZONES = frozenset(available_timezones())
    return _AVAILABLE_ZONES


def _zone_label(zone):
    remainder = zone.split("/", 1)[1] if "/" in zone else zone
    return remainder.replace("_", " ")


def zone_groups():
    global _ZONE_GROUPS
    if _ZONE_GROUPS is not None:
        return _ZONE_GROUPS

    grouped = {}
    for zone in available_zones():
        area = zone.split("/", 1)[0] if "/" in zone else OTHER_GROUP
        grouped.setdefault(area, []).append(
            {"id": zone, "label": _zone_label(zone)}
        )

    groups = []
    for area in sorted(name for name in grouped if name != OTHER_GROUP):
        groups.append(
            {
                "name": area,
                "zones": sorted(
                    grouped[area], key=lambda item: (item["label"], item["id"])
                ),
            }
        )
    if OTHER_GROUP in grouped:
        groups.append(
            {
                "name": OTHER_GROUP,
                "zones": sorted(
                    grouped[OTHER_GROUP],
                    key=lambda item: (item["label"], item["id"]),
                ),
            }
        )

    _ZONE_GROUPS = groups
    return _ZONE_GROUPS


def normalize_settings(raw):
    raw = raw if isinstance(raw, dict) else {}
    warnings = []
    cities = []

    stored = raw.get("cities")
    if isinstance(stored, list):
        seen = set()
        allowed = available_zones()
        for item in stored:
            if not isinstance(item, str):
                continue
            zone = item.strip()
            if not zone:
                continue
            if allowed and zone not in allowed:
                warnings.append({"code": "invalid_zone", "zone": zone})
                continue
            if zone in seen:
                continue
            seen.add(zone)
            cities.append(zone)

    if len(cities) > MAX_CITIES:
        dropped = len(cities) - MAX_CITIES
        cities = cities[:MAX_CITIES]
        warnings.append({"code": "over_limit", "dropped": dropped})

    fmt = raw.get("format")
    if fmt not in FORMATS:
        fmt = DEFAULT_SETTINGS["format"]

    return {"cities": cities, "format": fmt, "warnings": warnings}


def _stored():
    return normalize_settings(db.get_app_settings(SLUG, DEFAULT_SETTINGS))


@bp.get("", strict_slashes=False)
def page():
    if not auth.configured():
        return redirect(url_for("pages.setup"))
    if not auth.current_user():
        return redirect(url_for("pages.login"))
    return render_template(
        "apps/timezone.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
        zone_groups=zone_groups(),
        max_cities=MAX_CITIES,
    )


@bp.get("/api/settings")
@auth.login_required
def get_settings():
    return ok(_stored())


@bp.put("/api/settings")
@auth.login_required
def put_settings():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return err("Request must be a JSON object", 400)

    if "cities" not in payload and "format" not in payload:
        return err("At least one of cities or format is required", 400)

    cities = None
    if "cities" in payload:
        cities = payload["cities"]
        if not isinstance(cities, list):
            return err("Cities must be a list of time zones", 400)
        if any(not isinstance(item, str) or not item.strip() for item in cities):
            return err("Each city must be a time zone name", 400)

        allowed = available_zones()
        for item in cities:
            if item not in allowed:
                return err(f"Unknown time zone: {item}", 400)

        if len(cities) > MAX_CITIES:
            return err(f"You can compare up to {MAX_CITIES} cities", 400)

        if len(set(cities)) != len(cities):
            return err("Each city must be different", 400)

    fmt = None
    if "format" in payload:
        fmt = payload["format"]
        if fmt not in FORMATS:
            return err('Format must be "12h" or "24h"', 400)

    current = _stored()
    changes = {}
    if cities is not None:
        changes["cities"] = cities
    if fmt is not None:
        changes["format"] = fmt
    db.update_app_settings(SLUG, changes)

    return ok(
        {
            "cities": current["cities"] if cities is None else cities,
            "format": current["format"] if fmt is None else fmt,
        }
    )
