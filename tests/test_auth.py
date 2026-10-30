import pytest

CORRUPT_USERS = '{"broken": true'

INVALID_SETUPS = [
    pytest.param({"username": "", "password": "correct-horse"}, id="empty-username"),
    pytest.param({"username": "   ", "password": "correct-horse"}, id="blank-username"),
    pytest.param({"username": "shaowu", "password": "short"}, id="short-password"),
    pytest.param({"username": "shaowu", "password": ""}, id="empty-password"),
    pytest.param({"username": "shaowu", "password": 12345}, id="non-string-password"),
    pytest.param({"username": "shaowu", "password": None}, id="null-password"),
    pytest.param({"username": "shaowu"}, id="missing-password"),
    pytest.param({"password": "correct-horse"}, id="missing-username"),
    pytest.param(
        {"username": 12345, "password": "correct-horse"}, id="non-string-username"
    ),
    pytest.param({"username": "shaowu", "password": "x" * 1025}, id="long-password"),
    pytest.param({"username": "x" * 65, "password": "correct-horse"}, id="long-username"),
    pytest.param(
        {"username": "bad\x00user", "password": "correct-horse"},
        id="control-char-username",
    ),
]

PROTECTED_ROUTES = [
    pytest.param("get", "/apps/html-render/api/roots", None, id="roots"),
    pytest.param("get", "/apps/html-render/api/folder", None, id="folder"),
    pytest.param("get", "/apps/html-render/api/settings", None, id="settings-get"),
    pytest.param("put", "/apps/html-render/api/settings", {}, id="settings-put"),
    pytest.param("post", "/api/auth/logout", None, id="logout"),
    pytest.param("get", "/apps/html-render/tool/deadbeef/index.html", None, id="tool"),
]

WRONG_CREDENTIALS = "Wrong username or password"


def _status(client):
    response = client.get("/api/auth/status")
    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    return body["data"]


def _write_corrupt_users(app):
    (app.data_directory / "users.json").write_text(CORRUPT_USERS, encoding="utf-8")


def test_status_on_fresh_app_reports_unconfigured(client):
    response = client.get("/api/auth/status")

    assert response.status_code == 200
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"] == {
        "configured": False,
        "authenticated": False,
        "username": None,
    }


def test_setup_creates_account_and_authenticates_session(client, credentials):
    response = client.post("/api/auth/setup", json=dict(credentials))

    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"] == {"username": credentials["username"]}

    status = _status(client)
    assert status["configured"] is True
    assert status["authenticated"] is True
    assert status["username"] == credentials["username"]


def test_setup_twice_returns_conflict(authed, credentials):
    response = authed.post("/api/auth/setup", json=dict(credentials))

    assert response.status_code == 409
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


@pytest.mark.parametrize("payload", INVALID_SETUPS)
def test_setup_rejects_invalid_input(client, payload):
    response = client.post("/api/auth/setup", json=payload)

    assert response.status_code == 400
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)

    status = _status(client)
    assert status["configured"] is False


def test_setup_from_non_loopback_is_allowed(client, credentials):
    response = client.post(
        "/api/auth/setup",
        json=dict(credentials),
        environ_overrides={"REMOTE_ADDR": "192.0.2.10"},
    )

    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"]["username"] == credentials["username"]

    status = _status(client)
    assert status["configured"] is True


def test_login_with_wrong_password_returns_401_and_stays_anonymous(authed, credentials):
    authed.post("/api/auth/logout")

    response = authed.post(
        "/api/auth/login",
        json={"username": credentials["username"], "password": "definitely-wrong"},
    )

    assert response.status_code == 401
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == WRONG_CREDENTIALS

    status = _status(authed)
    assert status["authenticated"] is False
    assert status["username"] is None


def test_login_with_unknown_user_uses_same_message(authed, credentials):
    authed.post("/api/auth/logout")

    response = authed.post(
        "/api/auth/login",
        json={"username": "nobody", "password": credentials["password"]},
    )

    assert response.status_code == 401
    body = response.get_json()
    assert body["ok"] is False
    assert body["error"] == WRONG_CREDENTIALS


def test_login_with_correct_password_returns_200(authed, credentials):
    authed.post("/api/auth/logout")

    response = authed.post("/api/auth/login", json=dict(credentials))

    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"] == {"username": credentials["username"]}

    status = _status(authed)
    assert status["authenticated"] is True
    assert status["username"] == credentials["username"]


def test_login_rejects_missing_or_non_string_fields(authed, credentials):
    authed.post("/api/auth/logout")

    payloads = [
        {"username": credentials["username"]},
        {"password": credentials["password"]},
        {"username": credentials["username"], "password": 12345},
        {"username": 12345, "password": credentials["password"]},
    ]
    for payload in payloads:
        response = authed.post("/api/auth/login", json=payload)
        assert response.status_code == 400
        body = response.get_json()
        assert body["ok"] is False
        assert isinstance(body["error"], str)


def test_logout_clears_the_session(authed):
    response = authed.post("/api/auth/logout")

    assert response.status_code == 200
    body = response.get_json()
    assert body["ok"] is True
    assert body["data"] == {}

    status = _status(authed)
    assert status["authenticated"] is False
    assert status["username"] is None


@pytest.mark.parametrize("method,path,payload", PROTECTED_ROUTES)
def test_protected_routes_require_auth(client, method, path, payload):
    kwargs = {} if payload is None else {"json": payload}
    response = getattr(client, method)(path, **kwargs)

    assert response.status_code == 401
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_session_cookie_is_httponly_and_samesite_lax(client, credentials):
    response = client.post("/api/auth/setup", json=dict(credentials))

    assert response.status_code == 200
    cookie = response.headers.get("Set-Cookie")
    assert cookie is not None
    assert "HttpOnly" in cookie
    assert "SameSite=Lax" in cookie


def test_corrupt_users_json_fails_closed(client, app):
    _write_corrupt_users(app)

    status = _status(client)
    assert status["configured"] is True
    assert status["authenticated"] is False
    assert status["username"] is None

    response = client.post(
        "/api/auth/setup",
        json={"username": "shaowu", "password": "correct-horse"},
    )
    assert response.status_code == 409
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)


def test_login_with_corrupt_users_returns_500(authed, app, credentials):
    _write_corrupt_users(app)

    response = authed.post("/api/auth/login", json=dict(credentials))

    assert response.status_code == 500
    assert response.is_json
    body = response.get_json()
    assert body["ok"] is False
    assert isinstance(body["error"], str)
