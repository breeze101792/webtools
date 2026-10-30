import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

TOOL_TREE = {
    "index.html": "<h1>index</h1>",
    "uart.html": "<h1>uart</h1>",
    "notes.md": "# notes",
    "style.css": "body { margin: 0; }",
    ".hidden.html": "<h1>hidden</h1>",
    ".git/config.html": "<h1>git</h1>",
    "adc/scope.html": "<h1>scope</h1>",
}

CREDENTIALS = {"username": "shaowu", "password": "correct-horse"}


@pytest.fixture
def credentials():
    return dict(CREDENTIALS)


@pytest.fixture
def tool_tree(tmp_path):
    root = tmp_path / "tools"
    for rel, content in TOOL_TREE.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    return root


@pytest.fixture
def data_dir(tmp_path, monkeypatch):
    directory = tmp_path / "data"
    directory.mkdir()
    monkeypatch.setenv("WEBTOOLS_DATA_DIR", str(directory))
    return directory


@pytest.fixture
def app(tool_tree, data_dir, monkeypatch):
    monkeypatch.setenv("WEBTOOLS_ALLOWED_ROOTS", str(tool_tree))
    monkeypatch.delenv("WEBTOOLS_SECRET_KEY", raising=False)

    from backend.app import create_app

    application = create_app()
    application.config.update(TESTING=True)
    application.tool_tree = tool_tree
    application.data_directory = data_dir
    application.credentials = dict(CREDENTIALS)
    return application


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def authed(client):
    response = client.post("/api/auth/setup", json=dict(CREDENTIALS))
    assert response.status_code == 200, response.get_json()
    return client
