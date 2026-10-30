import pytest


def _assert_json_error(response, status, message=None):
    assert response.status_code == status
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)
    assert body["error"]
    if message is not None:
        assert body["error"] == message
    return body


def test_unknown_api_route_returns_json_404(authed):
    response = authed.get("/api/nope")

    _assert_json_error(response, 404)


def test_unknown_api_subpath_returns_json_404(authed):
    response = authed.get("/apps/html-render/api/settings/extra")

    _assert_json_error(response, 404)


def test_wrong_method_on_settings_returns_json_405(authed):
    response = authed.post("/apps/html-render/api/settings")

    _assert_json_error(response, 405)


def test_wrong_method_on_folder_returns_json_405(authed):
    response = authed.put("/apps/html-render/api/folder")

    _assert_json_error(response, 405)


@pytest.mark.parametrize(
    "path", ["/apps/html-render/tool/", "/apps/html-render/tool/deadbeefdeadbeef/"], ids=["bare", "token-only"]
)
def test_tool_with_empty_rel_returns_json_404(authed, path):
    response = authed.get(path)

    _assert_json_error(response, 404, "Not found")


def test_page_404_is_not_json(authed):
    response = authed.get("/definitely-not-a-page")

    assert response.status_code == 404
    assert not response.is_json
