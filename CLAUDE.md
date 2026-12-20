# CLAUDE.md

## Stack

- Python 3 + Flask app factory with blueprints.
- Vanilla HTML/CSS/ES modules. No bundler, no CDN, no framework.
- Filesystem JSON storage. No ORM, no database server.
- Port 8001. Launcher: `./start.sh` (per-host venv).

## Folder map

```
backend/
  app.py                create_app(), secret key, error handlers, headers
  config.py             env vars and all named constants
  util.py               ok(), err(), atomic_write_json(), safe_path(), wants_json()
  db.py                 users.json; settings.json namespaced by app slug
  layout.py             home layout normalize/validate/sections
  auth.py               configured(), current_user(), login_required
  blueprints/
    pages.py            /, /settings, /settings/general, /settings/apps, /settings/groups, /login, /setup
    auth.py             /api/auth/*
    portal.py           /api/apps, /api/settings/portal, export, import
    health.py           /healthz
  apps/
    __init__.py         PortalApp registry — home page list + blueprint registration
    icons.py            icon_url(slug)
    html_render/
      __init__.py       SLUG, NAME, DESCRIPTION
      blueprint.py      /apps/html-render page, API, tool serving
    scratchpad/
      __init__.py       SLUG, NAME, DESCRIPTION
      blueprint.py      worked example: page + GET/PUT of one settings key
    host_info/
      __init__.py       SLUG, NAME, DESCRIPTION
      blueprint.py      example: read-only host facts
    timezone/
      __init__.py       SLUG, NAME, DESCRIPTION
      blueprint.py      page with grouped zone options; settings GET/PUT
    calculator/
      __init__.py       SLUG, NAME, DESCRIPTION
      blueprint.py      page only: no API, no server state
frontend/
  templates/
    index.html          home page (app grid)
    settings_base.html  shared Settings shell and subnav
    settings_general.html, settings_apps.html  Settings subpages
    login.html, setup.html
    apps/html_render.html
    apps/scratchpad.html
    apps/host_info.html
    apps/timezone.html
    apps/calculator.html
  static/css/app.css
  static/js/
    api.js              shared transport: request(), probe()
    shell.js            status, error handling, logout, command palette
    home.js             home entry: selection, drag/drop, layout saves
    home/               layout.js, render.js, dnd.js, menu.js
    settings/           general.js, apps.js, title.js, layout.js, data.js
    login.js, setup.js
    apps/html-render/   client.js, state.js, ui.js, index.js
    apps/scratchpad/    index.js
    apps/host-info/     index.js
    apps/timezone/      time.js, state.js, render.js, index.js
    apps/calculator/    codes.js, expr.js, programmer.js, keys.js,
                        state.js, render.js, index.js
tests/                  pytest suite; conftest.py owns isolation
tests/js/calculator/    node:test suites for the pure engines
docs/                   design documents, indexed by docs/README.md
data/                   runtime state, gitignored
```

## Conventions

- Every API response is `{ok: true, data}` or `{ok: false, error}`. Any path
  containing `/api/` or `/tool/` must never return Flask's HTML error page;
  `util.wants_json()` is the single predicate for that.
- Any user path goes through `util.safe_path()`. Never `os.path.join` a request
  value directly.
- Writes use `util.atomic_write_json()`.
- Per-app state goes through `db.get_app_settings(slug)` /
  `db.update_app_settings(slug, changes)`, never a top-level settings key.
- Frontend: `textContent` only for dynamic data. No `innerHTML`.
- The iframe sandbox is fixed. Never add `allow-same-origin`.
- Named constants live in `backend/config.py`; no magic numbers.
- No inline `<script>` or inline `style` — the portal CSP forbids them.
- The shell is defined once: `base.html` owns the status region, palette, and
  `shell.js`; `app_base.html` owns the header and logout. An app template extends
  `app_base.html` and supplies only content and its module. Never repeat the
  header, status region, or logout wiring in an app.
- New apps: registry entry carrying the blueprint, template under
  `templates/apps/`, modules under `static/js/apps/<slug>/`, icon at
  `static/img/apps/<slug>.svg`. Follow `docs/guides/new-app.md`; copy
  `backend/apps/scratchpad` and `templates/apps/scratchpad.html`.

## Commands

```sh
./start.sh                      # waitress on 8001
DEBUG=1 ./start.sh              # Flask dev server with reload
python -m pytest tests/ -q      # run the suite (includes the node engine runs)
node --test tests/js/calculator/*.test.js   # engines only
python -c "from backend.app import create_app; create_app()"
```

## Design docs

Read `docs/README.md` first. `docs/contracts/api.md` is the endpoint contract;
`docs/security/security.md` explains the sandbox and path confinement.
