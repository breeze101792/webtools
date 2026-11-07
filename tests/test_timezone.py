import re

from backend import db
from backend.apps.timezone import blueprint as timezone

APP_PATH = "/apps/timezone"
API_PATH = "/apps/timezone/api/settings"

VALID_ZONES = [
    "UTC",
    "Europe/London",
    "America/New_York",
    "Asia/Tokyo",
    "Australia/Sydney",
    "Africa/Cairo",
    "Asia/Kathmandu",
    "Pacific/Kiritimati",
    "Pacific/Pago_Pago",
    "America/Los_Angeles",
    "Europe/Paris",
    "Asia/Dubai",
    "America/Sao_Paulo",
]

FIVE = VALID_ZONES[:5]
SIX = VALID_ZONES[:6]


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
    assert body.count("<h1") == 1
    assert '<h1 class="brand">Time Zones</h1>' in body
    assert "/static/js/apps/timezone/index.js" in body
    assert "/static/img/apps/timezone.svg" in body
    assert '<optgroup label="America">' in body
    assert 'value="America/New_York"' in body


def test_page_lists_common_cities_first(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    groups = re.findall(r'<optgroup label="([^"]+)"', body)
    assert groups[0] == "Common cities"
    common = re.search(
        r'<optgroup label="Common cities">(.*?)</optgroup>', body, re.S
    ).group(1)
    assert 'value="America/New_York"' in common
    assert 'value="Asia/Tokyo"' in common


def test_page_accepts_a_trailing_slash(authed):
    response = authed.get(f"{APP_PATH}/")

    assert response.status_code == 200


def test_page_has_no_inline_script_or_style(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    assert re.search(r"<script(?![^>]*\bsrc=)[^>]*>", body) is None
    assert re.search(r"<style[^>]*>", body) is None
    assert re.search(r'<[^>]+\bstyle="', body) is None


def test_page_has_every_stable_hook(authed):
    body = authed.get(APP_PATH).get_data(as_text=True)

    for hook in (
        "tz-summary",
        "tz-reference",
        "tz-clock",
        "tz-today",
        "tz-offset",
        "tz-count",
        "tz-format",
        "tz-cities",
        "tz-add",
        "tz-limit",
        "tz-save-state",
        "tz-warning",
        "tz-date",
        "tz-time",
        "tz-now",
        "tz-meeting-summary",
        "tz-meeting-announcer",
        "tz-notice",
        "tz-timeline-scroll",
        "tz-timeline",
        "tz-legend",
        "tz-loading",
        "tz-load-error",
        "tz-empty",
    ):
        assert f'id="{hook}"' in body


def test_get_requires_json_auth(client):
    response = client.get(API_PATH)

    assert response.status_code == 401
    assert response.is_json
    assert response.get_json()["ok"] is False


def test_put_requires_json_auth(client):
    response = client.put(API_PATH, json={"format": "12h"})

    assert response.status_code == 401
    assert response.is_json
    assert response.get_json()["ok"] is False


def test_get_returns_defaults(authed):
    response = authed.get(API_PATH)

    assert response.status_code == 200
    assert response.get_json()["data"] == {
        "cities": [],
        "format": "24h",
        "warnings": [],
    }


def test_get_normalizes_stored_settings(authed):
    db.update_app_settings(
        "timezone",
        {
            "cities": [
                " Mars/Olympus ",
                "America/New_York",
                "America/New_York",
                "",
                5,
                "Europe/London",
            ],
            "format": "25h",
        },
    )

    data = authed.get(API_PATH).get_json()["data"]

    assert data["cities"] == ["America/New_York", "Europe/London"]
    assert data["format"] == "24h"
    assert data["warnings"] == [{"code": "invalid_zone", "zone": "Mars/Olympus"}]


def test_get_does_not_write_normalized_settings(authed):
    db.update_app_settings(
        "timezone",
        {"cities": ["Mars/Olympus", "America/New_York"], "format": "24h"},
    )

    authed.get(API_PATH)

    stored = db.get_app_settings("timezone", timezone.DEFAULT_SETTINGS)
    assert stored["cities"] == ["Mars/Olympus", "America/New_York"]


def test_get_truncates_an_over_limit_list(authed):
    db.update_app_settings("timezone", {"cities": SIX, "format": "12h"})

    data = authed.get(API_PATH).get_json()["data"]

    assert data["cities"] == FIVE
    assert data["format"] == "12h"
    assert data["warnings"] == [{"code": "over_limit", "dropped": 1}]


def test_put_stores_cities_and_format(authed):
    response = authed.put(
        API_PATH, json={"cities": ["America/New_York", "Europe/London"], "format": "12h"}
    )

    assert response.status_code == 200
    assert response.get_json()["data"] == {
        "cities": ["America/New_York", "Europe/London"],
        "format": "12h",
    }
    assert authed.get(API_PATH).get_json()["data"] == {
        "cities": ["America/New_York", "Europe/London"],
        "format": "12h",
        "warnings": [],
    }
    stored = db.get_app_settings("timezone", timezone.DEFAULT_SETTINGS)
    assert stored["cities"] == ["America/New_York", "Europe/London"]
    assert stored["format"] == "12h"


def test_put_accepts_an_empty_city_list(authed):
    authed.put(API_PATH, json={"cities": ["UTC"]})

    response = authed.put(API_PATH, json={"cities": []})

    assert response.status_code == 200
    assert response.get_json()["data"]["cities"] == []
    assert db.get_app_settings("timezone", timezone.DEFAULT_SETTINGS)["cities"] == []


def test_put_accepts_exactly_five_cities(authed):
    response = authed.put(API_PATH, json={"cities": FIVE})

    assert response.status_code == 200
    assert response.get_json()["data"]["cities"] == FIVE


def test_put_with_cities_only_preserves_format(authed):
    authed.put(API_PATH, json={"format": "12h"})

    response = authed.put(API_PATH, json={"cities": ["UTC", "Europe/London"]})

    assert response.status_code == 200
    assert response.get_json()["data"] == {
        "cities": ["UTC", "Europe/London"],
        "format": "12h",
    }


def test_put_with_format_only_preserves_cities(authed):
    authed.put(API_PATH, json={"cities": ["UTC", "Europe/London"], "format": "12h"})

    response = authed.put(API_PATH, json={"format": "24h"})

    assert response.status_code == 200
    assert response.get_json()["data"] == {
        "cities": ["UTC", "Europe/London"],
        "format": "24h",
    }


def test_put_ignores_unknown_keys(authed):
    response = authed.put(
        API_PATH, json={"cities": ["UTC"], "format": "12h", "unknown": True}
    )

    assert response.status_code == 200
    assert response.get_json()["data"] == {"cities": ["UTC"], "format": "12h"}


def test_put_rejects_a_non_object_body(authed):
    response = authed.put(
        API_PATH, data="not json", content_type="text/plain"
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Request must be a JSON object"


def test_put_rejects_a_json_array(authed):
    response = authed.put(API_PATH, json=["UTC"])

    assert response.status_code == 400
    assert response.get_json()["error"] == "Request must be a JSON object"


def test_put_requires_a_recognized_key(authed):
    response = authed.put(API_PATH, json={"unknown": True})

    assert response.status_code == 400
    assert (
        response.get_json()["error"]
        == "At least one of cities or format is required"
    )


def test_put_rejects_a_non_list_cities(authed):
    response = authed.put(API_PATH, json={"cities": "UTC"})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Cities must be a list of time zones"


def test_put_rejects_a_non_string_city(authed):
    response = authed.put(API_PATH, json={"cities": [5]})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Each city must be a time zone name"


def test_put_rejects_an_empty_city(authed):
    response = authed.put(API_PATH, json={"cities": [""]})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Each city must be a time zone name"


def test_put_rejects_a_whitespace_city(authed):
    response = authed.put(API_PATH, json={"cities": ["   "]})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Each city must be a time zone name"


def test_put_rejects_an_unknown_zone(authed):
    response = authed.put(API_PATH, json={"cities": ["Mars/Olympus"]})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Unknown time zone: Mars/Olympus"


def test_put_rejects_more_than_five_cities(authed):
    response = authed.put(API_PATH, json={"cities": SIX})

    assert response.status_code == 400
    assert response.get_json()["error"] == "You can compare up to 5 cities"


def test_put_rejects_duplicates(authed):
    response = authed.put(API_PATH, json={"cities": ["UTC", "UTC"]})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Each city must be different"


def test_put_rejects_an_invalid_format(authed):
    response = authed.put(API_PATH, json={"format": "25h"})

    assert response.status_code == 400
    assert response.get_json()["error"] == 'Format must be "12h" or "24h"'


def test_put_rejects_a_non_string_format(authed):
    response = authed.put(API_PATH, json={"format": 24})

    assert response.status_code == 400
    assert response.get_json()["error"] == 'Format must be "12h" or "24h"'


def test_put_check_order_uses_the_allowed_set_before_format(authed):
    response = authed.put(
        API_PATH, json={"cities": ["Mars/Olympus"], "format": "25h"}
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Unknown time zone: Mars/Olympus"


def test_put_check_order_uses_the_limit_before_duplicates(authed):
    response = authed.put(
        API_PATH,
        json={"cities": SIX + ["UTC"], "format": "25h"},
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "You can compare up to 5 cities"


def test_put_check_order_uses_item_type_before_the_allowed_set(authed):
    response = authed.put(
        API_PATH, json={"cities": ["", "Mars/Olympus"], "format": "25h"}
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Each city must be a time zone name"


def test_put_check_order_uses_cities_shape_before_format(authed):
    response = authed.put(API_PATH, json={"cities": "UTC", "format": "25h"})

    assert response.status_code == 400
    assert response.get_json()["error"] == "Cities must be a list of time zones"


def test_failed_writes_do_not_change_stored_settings(authed):
    authed.put(API_PATH, json={"cities": ["UTC", "Europe/London"], "format": "12h"})

    for body in (
        {"cities": "UTC"},
        {"cities": [""]},
        {"cities": ["Mars/Olympus"]},
        {"cities": SIX},
        {"cities": ["UTC", "UTC"]},
        {"format": "25h"},
        {"cities": ["America/New_York"], "format": "25h"},
    ):
        response = authed.put(API_PATH, json=body)
        assert response.status_code == 400

    stored = db.get_app_settings("timezone", timezone.DEFAULT_SETTINGS)
    assert stored["cities"] == ["UTC", "Europe/London"]
    assert stored["format"] == "12h"


def test_home_lists_the_app(authed):
    body = authed.get("/").get_data(as_text=True)

    assert "Time Zones" in body
    assert "Compare time zones and pick a meeting time." in body
    assert f'href="{APP_PATH}"' in body
    assert "/static/img/apps/timezone.svg" in body
