# webtools

A single-user portal for small web tools. One login, one home page listing every
installed app, each app on its own page and API namespace. Runs locally on port
8001.

Apps: **HTML Renderer** (browse a folder and open an HTML file in a sandboxed
iframe), **Scratchpad**, **Host Info**, **Time Zones** (compare city clocks and
pick a meeting time across DST and the date line), and **Calculator** (standard,
scientific, and programmer modes).

## What it does

- First run creates one account; later runs ask for it.
- `/` lists the apps from the code registry. Press `1`–`9` to open one.
- `Ctrl`/`Cmd`+`K` opens a command palette on any signed-in page.
- `/settings/general` sets the top-bar title and exports/imports every app's state as
  one JSON file.
- `/healthz` reports status, version, and app count for uptime checks.
- An app lives at `/apps/<slug>` with its API at `/apps/<slug>/api/`.
- The renderer scans an absolute folder path recursively for `.html`/`.htm`,
  remembers saved folders and the last tool, and serves tool files from the same
  origin under `/apps/html-render/tool/`.
- The Time Zones app keeps up to 5 IANA zones, persists the 12/24-hour
  preference, resolves DST gaps and folds in the browser, and shows a 24-hour
  meeting overlap timeline.

## Setup

```sh
./start.sh
```

The launcher creates a per-host virtualenv (`.venv_$(hostname)`), installs
`backend/requirements.txt`, and serves the app with waitress. Open
<http://127.0.0.1:8001>. `DEBUG=1 ./start.sh` uses the Flask development server
instead.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8001` | Listen port |
| `HOST` | `0.0.0.0` | Listen address |
| `DEBUG` | `0` | `1` runs the Flask development server |
| `WEBTOOLS_DATA_DIR` | `./data` | Users, settings, secret key |
| `WEBTOOLS_ALLOWED_ROOTS` | `~/` | `os.pathsep`-separated folders an app may touch; defaults strictly to your home directory |
| `WEBTOOLS_SECRET_KEY` | generated file | Session signing key |

Folders outside the allowed roots are refused: an app serves raw file bytes, so
the allowlist bounds what a URL can reach.

## Adding an app

1. `backend/apps/<name>/__init__.py` — `SLUG`, `NAME`, `DESCRIPTION`.
2. `backend/apps/<name>/blueprint.py` — `bp` at `/apps/<slug>`.
3. One `PortalApp(...)` entry in `backend/apps/__init__.py`, carrying the
   blueprint; `create_app()` registers it from the registry.
4. `frontend/templates/apps/<name>.html` and `frontend/static/js/apps/<name>/`.
5. `frontend/static/img/apps/<slug>.svg` for the home card and page header.
6. Settings through `db.get_app_settings(slug)` / `update_app_settings(slug, …)`,
   which keeps each app's state namespaced.

The home page reads the registry, so no shell change is needed. The Scratchpad app
(`/apps/scratchpad`) is the worked example; Host Info shows a read-only API.
See `docs/guides/new-app.md`.

## Limits, by design

- Tools are self-contained. The iframe sandbox has no `allow-same-origin`, so a
  tool cannot use `localStorage`, IndexedDB, service workers, or `fetch()` back
  to the portal. Plain `<link>`, `<script src>` and `<img>` work.
- One user, no rate limiting. Do not expose it to the internet.
- The first client to reach `/setup` claims the account.

## Operations

- Requests are logged as `method path status duration` on stderr.
- `/healthz` returns `{"status": "ok", ...}`; `degraded` means the data directory
  is not writable.
- Back up by exporting from `/settings/general`, or copy `data/` while the server is
  stopped.
- Static files revalidate (`Cache-Control: no-cache`), so a deploy is visible on
  the next load.

## Tests

```sh
python -m pytest tests/ -q
```

Tests use a temporary data directory and a temporary tool tree; the real `data/`
is never touched.

The Calculator engines are tested with Node's built-in runner, and the pytest
suite runs them through `tests/test_calculator_engine.py`:

```sh
node --test tests/js/calculator/*.test.js
```

Node 22 or newer is required for that part of the suite.

## Docs

`docs/README.md` indexes the design: requirements, UI, data model, API
contract, security, and the test plan.

## Layout

```
backend/
  apps/            app registry and one package per app
  blueprints/      portal pages, auth, portal API, health
  app.py           factory, error handling, headers
frontend/
  templates/       base.html, app_base.html, portal pages, apps/<slug>.html
  static/js/       api.js, shell.js, and apps/<slug>/
docs/              design documents
tests/             pytest suite
data/              runtime state (gitignored)
```
