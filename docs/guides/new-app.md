# Adding an app

Step-by-step guide for adding an app to the portal. The worked example is the
**Scratchpad**: one page, two endpoints, one per-app settings key. Copy it,
rename it, delete what you do not need.

One more example ships in the repo: **Host Info** (read-only GET, no settings).

## What connects to what

```
backend/apps/__init__.py     APPS registry --> home page grid (pages.py -> index.html)
                                     |
                                     +-- names the app package: SLUG / NAME / DESCRIPTION
                                     |
                                     +-- holds the blueprint; create_app() registers every entry

/apps/<slug>                 app page      frontend/templates/apps/<slug>.html
/apps/<slug>/api/*           app JSON      backend/apps/<pkg>/blueprint.py  -> ok()/err() envelope
data/settings.json           per-app state {"apps": {"<slug>": {...}}}       -> db.get/update_app_settings
/static/js/apps/<slug>/      app JS        imports ../../api.js (shared transport)
/static/img/apps/<slug>.svg  app icon      URL is derived from the slug, nothing else
```

The slug strings together the URL prefix, the template path, the JS folder, the
icon file, and the settings namespace. The package directory and the blueprint
name use underscores (`host_info`); the slug uses a hyphen (`host-info`).

## What you never touch

The home page, login, error handlers, CSP, `util.py`, `db.py`, `api.js`, and the
CSS tokens pick up a new app automatically through the registry. No shell
change beyond one registry edit.

## Per-app settings

`db.get_app_settings(slug, defaults)` merges the stored values over the app's
own defaults; `db.update_app_settings(slug, changes)` is a plain merge. Each app
owns its key set, so two apps cannot collide. The legacy top-level migration is
pinned to the literal slug `"html-render"`.

## Touch points, in order

| # | File | New or edit | Contains |
| --- | --- | --- | --- |
| 1 | `backend/apps/scratchpad/__init__.py` | new | `SLUG`, `NAME`, `DESCRIPTION` |
| 2 | `backend/apps/scratchpad/blueprint.py` | new | `bp` with page + API routes |
| 3 | `backend/apps/__init__.py` | 3 lines | two imports + one `PortalApp(...)` entry |
| 4 | `frontend/templates/apps/scratchpad.html` | new | app page |
| 5 | `frontend/static/js/apps/scratchpad/index.js` | new | page behaviour |
| 6 | `frontend/static/img/apps/scratchpad.svg` | new | icon at the path the registry derives |
| 7 | `frontend/static/css/app.css` | append | app-scoped styles |
| 8 | `tests/test_scratchpad.py` | new | auth, page, endpoints, validation, persistence |

## The skeleton

### 1. `backend/apps/scratchpad/__init__.py`

```python
SLUG = "scratchpad"
NAME = "Scratchpad"
DESCRIPTION = "One autosaving note, kept in per-app settings."
```

### 2. `backend/apps/scratchpad/blueprint.py`

```python
from flask import Blueprint, render_template, request

from ... import auth, db
from ...util import err, ok
from ..icons import icon_url
from . import NAME, SLUG

bp = Blueprint("scratchpad", __name__, url_prefix=f"/apps/{SLUG}")

DEFAULT_SETTINGS = {"text": ""}
MAX_TEXT_LENGTH = 100_000


def _text():
    raw = db.get_app_settings(SLUG, DEFAULT_SETTINGS).get("text")
    return raw if isinstance(raw, str) else ""


@bp.get("", strict_slashes=False)
@auth.login_required
def page():
    return render_template(
        "apps/scratchpad.html",
        app_name=NAME,
        app_slug=SLUG,
        app_icon=icon_url(SLUG),
        text=_text(),
    )


@bp.get("/api/note")
@auth.login_required
def get_note():
    return ok({"text": _text()})


@bp.put("/api/note")
@auth.login_required
def put_note():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or not isinstance(payload.get("text"), str):
        return err("A text string is required", 400)

    text = payload["text"]
    if len(text) > MAX_TEXT_LENGTH:
        return err(f"Note is limited to {MAX_TEXT_LENGTH} characters", 400)

    db.update_app_settings(SLUG, {"text": text})
    return ok({"text": text})
```

Reads and writes go through the settings helpers. Every failure path returns
`err(...)`, so the client always gets the envelope.

### 3. Registry entry — `backend/apps/__init__.py`

```python
from . import html_render, scratchpad
from .html_render.blueprint import bp as html_render_bp
from .scratchpad.blueprint import bp as scratchpad_bp

APPS = (
    PortalApp(
        slug=html_render.SLUG,
        name=html_render.NAME,
        description=html_render.DESCRIPTION,
        blueprint=html_render_bp,
    ),
    PortalApp(
        slug=scratchpad.SLUG,
        name=scratchpad.NAME,
        description=scratchpad.DESCRIPTION,
        blueprint=scratchpad_bp,
    ),
)
```

The registry entry carries the blueprint, so `create_app()` registers it in one
loop. There is no second list and no separate registration line. The page URL
is derived as `<blueprint name>.page`; keep the blueprint name stable —
`scratchpad`, not `Scratchpad` and not the slug.

### 4. `frontend/templates/apps/scratchpad.html`

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{ app_name }} — webtools</title>
  <link rel="icon" type="image/svg+xml" href="/static/img/favicon.svg">
  <link rel="stylesheet" href="/static/css/app.css">
  <script type="module" src="/static/js/apps/scratchpad/index.js"></script>
</head>
<body data-app-slug="{{ app_slug }}">
  <header class="bar">
    <a class="back-link" href="/" aria-label="Back to all apps">←</a>
    <span class="brand-group">
      <img class="brand-icon" src="{{ app_icon }}" alt="" width="18" height="18">
      <h1 class="brand">{{ app_name }}</h1>
    </span>
    <span class="grow"></span>
    <button type="button" id="logout-button" class="ghost">Log out</button>
  </header>

  <main class="scratchpad" aria-label="Scratchpad">
    <label class="sr-only" for="note">Note</label>
    <textarea id="note" class="note">{{ text }}</textarea>
    <div class="note-bar">
      <span id="save-state" class="muted" role="status" aria-live="polite"></span>
      <button type="button" id="save-button" class="ghost">Save</button>
    </div>
  </main>

  <p id="status" class="status" role="status" aria-live="polite"></p>
</body>
</html>
```

The header and status region are the app-page shell. The logout button is not
shared — each app page wires it itself.

### 5. `frontend/static/js/apps/scratchpad/index.js`

```js
import { request } from "../../api.js";

const note = document.getElementById("note");
const saveState = document.getElementById("save-state");
const status = document.getElementById("status");

function showError(message) {
  status.textContent = message;
  status.dataset.tone = "error";
}

async function save() {
  saveState.textContent = "Saving…";
  try {
    await request("PUT", "/apps/scratchpad/api/note", { text: note.value });
    saveState.textContent = "Saved";
  } catch (error) {
    saveState.textContent = "";
    showError(error.message);
  }
}

document.getElementById("save-button").addEventListener("click", save);

document.getElementById("logout-button").addEventListener("click", async () => {
  await request("POST", "/api/auth/logout").catch(() => {});
  window.location.assign("/login");
});
```

A simple app needs only this one file. The HTML Renderer's
`client.js`/`state.js`/`ui.js` split is how a complex UI organises itself, not
a required ceremony. Grow into it when the page has real state.

### 6. `frontend/static/img/apps/scratchpad.svg`

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <g fill="none" stroke="#2f6feb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 2.5h7l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z"/>
    <path d="M13 2.5v5h5"/>
    <path d="M8.5 12.5h7"/>
    <path d="M8.5 16h5"/>
  </g>
</svg>
```

### 7. Styles — append to `frontend/static/css/app.css`

```css
.scratchpad {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

.note {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  resize: none;
  padding: var(--space-3);
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  font-family: var(--font-mono);
  font-size: var(--text-sm);
}
```

Reuse the existing shell classes (`bar`, `brand`, `ghost`, `status`, `card`,
`stack`) before adding anything. App styles go in `app.css` under an
app-prefixed section; there is no per-app stylesheet.

### 8. `tests/test_scratchpad.py`

```python
APP_PATH = "/apps/scratchpad"


def test_page_requires_auth(client):
    response = client.get(APP_PATH)

    assert response.status_code == 302
    assert response.headers["Location"] == "/login"


def test_page_renders(authed):
    response = authed.get(APP_PATH)

    assert response.status_code == 200
    assert "Scratchpad" in response.get_data(as_text=True)


def test_put_stores_the_note(authed):
    response = authed.put(f"{APP_PATH}/api/note", json={"text": "hello"})

    assert response.status_code == 200
    assert authed.get(f"{APP_PATH}/api/note").get_json()["data"]["text"] == "hello"


def test_put_rejects_a_non_string_text(authed):
    response = authed.put(f"{APP_PATH}/api/note", json={"text": 5})

    assert response.status_code == 400
    assert response.get_json()["ok"] is False


def test_endpoint_requires_json_auth(client):
    response = client.get(f"{APP_PATH}/api/note")

    assert response.status_code == 401
    assert response.is_json


def test_home_lists_the_app(authed):
    body = authed.get("/").get_data(as_text=True)

    assert f'href="{APP_PATH}"' in body
```

The repo tests cover more: escaping, size limits, persistence across restart,
icon serving, and the no-inline-script rule.

## Conventions that are easy to get wrong

1. **Envelope.** Every API response is `util.ok(data)` or `util.err(message,
   status)`. Never `jsonify` a raw dict from an app view. `api.js` unwraps
   `{ok, data}` and throws on anything else, so a raw dict reads as
   "Unexpected response from the portal" on every client.
2. **`wants_json` and route prefixes.** `login_required` and the global error
   handlers return JSON only when the path contains `/api/` or `/tool/`. Put
   every JSON route under the app's `/apps/<slug>/api/` prefix. An API route
   outside those markers hands fetch() an HTML login redirect or a text 404.
3. **`textContent` only.** Never `innerHTML` with anything from a request or
   the filesystem. Folder names and file paths are untrusted strings; this is
   the XSS boundary.
4. **No inline `<script>` or `style`.** The CSP is `script-src 'self';
   style-src 'self'`, and tests assert the absence of inline script, style
   tags, and `style=""` attributes. Script goes in a module file; styles go in
   `app.css`.
5. **Blueprint identity.** `Blueprint("<name>", __name__,
   url_prefix=f"/apps/{SLUG}")`. Keep the package directory, the blueprint name,
   and the slug aligned. The page URL is derived as `<blueprint name>.page`, so
   a mismatch fails at request time on a `url_for` BuildError — the home-page
   test is what catches it.
6. **`strict_slashes=False` on the page route.** Without it `/apps/<slug>/`
   404s.
7. **Settings namespacing.** Only `db.get_app_settings(slug, defaults)` and
   `db.update_app_settings(slug, changes)`. Never read or write
   `data/settings.json` directly, never a top-level key.
8. **Icon path.** Exactly `frontend/static/img/apps/<slug>.svg`. The registry
   builds the URL from the slug string alone, so a misplaced icon is a broken
   image on the home page and nothing else.
9. **Static asset paths.** Files live under `frontend/static/…`, URLs start
   `/static/…`. JS in `static/js/apps/<slug>/` imports the shared transport as
   `../../api.js` (two levels up). Templates live at
   `frontend/templates/apps/<slug>.html` but `render_template` takes the
   path relative to the template folder: `"apps/<slug>.html"`.
10. **Auth on every route.** Decorate page views and API views with
    `@auth.login_required`. Pages redirect to `/login`; JSON routes return a
    401 envelope because of rule 2.
11. **`util.safe_path()` for any user-supplied filesystem path.** Never
    `os.path.join` a request value directly.
12. **Logout wiring is per page.** Each app template carries the header, and
    each app's JS wires the logout button itself (four lines, see the
    skeleton).
13. **Constants.** Portal-wide limits and names go in `backend/config.py`;
    app-local limits go at the top of the app's blueprint (`MAX_TEXT_LENGTH`,
    `MAX_NAME_LENGTH`). No magic numbers inline. Tests monkeypatch these.
14. **Iframe sandbox is fixed.** If the app frames content, the attribute set
    is `sandbox="allow-scripts allow-forms allow-modals allow-popups
    allow-downloads"`. Never add `allow-same-origin`.

## Verify

```sh
python -m pytest tests/ -q                                    # whole suite
python -c "from backend.app import create_app; create_app()"  # imports, registry builds
./start.sh                                                     # port 8001
```

Smoke steps:

1. Open `http://127.0.0.1:8001`, set up or log in.
2. Home shows the app card with its icon; click it.
3. Use the page; reload and confirm the state came back.
4. `curl -i -X GET http://127.0.0.1:8001/apps/<slug>/api/<endpoint>` without a
   session returns `401` with the JSON envelope, not an HTML page.

## Removing an app

```sh
rm -r backend/apps/scratchpad frontend/static/js/apps/scratchpad
rm frontend/templates/apps/scratchpad.html frontend/static/img/apps/scratchpad.svg
rm tests/test_scratchpad.py
```

Then delete the three lines in `backend/apps/__init__.py` (two imports + the
entry) and the app block in `app.css`. `data/settings.json` keeps a harmless
`scratchpad` key; delete it by hand if you want it gone.
