# Backend modules

Flask app factory, portal blueprints, and one package per app. Storage is the
filesystem; no ORM, no DB server.

| Module | Responsibility |
| --- | --- |
| `backend/app.py` | `create_app`; config, secret key, registry-driven registration, request timing logging, static cache header, JSON error handlers |
| `backend/config.py` | Env vars, limits, version, cookie flags, CSP |
| `backend/util.py` | `ok()`, `err()`, `atomic_write_json()`, `safe_path()`, `root_token()`, `wants_json()` |
| `backend/db.py` | `users.json`, namespaced `settings.json`, export/import, settings write lock |
| `backend/layout.py` | Home-page layout: tolerant `normalize`, strict `validate`, `load`, `ordered_entries`, `build_sections` |
| `backend/auth.py` | `configured()`, `current_user()`, `login_required` |
| `backend/blueprints/pages.py` | `/`, `/settings`, `/settings/general`, `/settings/apps`, `/settings/groups`, `/login`, `/setup` |
| `backend/blueprints/auth.py` | `/api/auth/*` |
| `backend/blueprints/portal.py` | `/api/apps`, `/api/settings/portal`, `/api/settings/export`, `/api/settings/import` |
| `backend/blueprints/health.py` | `/healthz` |
| `backend/apps/__init__.py` | `PortalApp` registry: home data and the blueprints `create_app()` registers |
| `backend/apps/icons.py` | `icon_url(slug)` |
| `backend/apps/html_render/` | Renderer page, API, tool serving |
| `backend/apps/scratchpad/` | Worked example: page, GET/PUT of one settings key |
| `backend/apps/host_info/` | Example: read-only host facts |
| `backend/apps/timezone/` | Time Zones page with server-rendered grouped zone options; settings GET/PUT with read normalization and strict write validation |

No service layer. Shared logic is `util.py`; a second app reuses it rather than
growing an abstraction.

## Adding an app

1. `backend/apps/<name>/__init__.py` with `SLUG`, `NAME`, `DESCRIPTION`.
2. `backend/apps/<name>/blueprint.py` with `bp` at
   `url_prefix=f"/apps/{SLUG}"` and a `page` view.
3. One `PortalApp(...)` entry in `backend/apps/__init__.py`, carrying `bp`.
   `create_app()` loops over the registry; there is no separate registration.
4. `frontend/templates/apps/<name>.html` extending `app_base.html`.
5. `frontend/static/js/apps/<slug>/index.js`.
6. `frontend/static/img/apps/<slug>.svg`.

Full checklist: [guides/new-app.md](../../guides/new-app.md).

## Settings

- Document: `{"version": 1, "portal": {"title": "…", "layout": {…}}, "apps": {"<slug>": {...}}}`.
- `get_app_settings(slug, defaults)` merges stored values over app defaults.
- `update_app_settings(slug, changes)` merges and writes atomically.
- `export_settings()` returns the document; `import_settings(document)` validates
  version and structure, then writes atomically. The export route normalises the
  layout and drops `apps` entries whose slug is no longer in the registry, so an
  exported backup always imports cleanly.
- `update_portal_settings` and `update_app_settings` take a module-level
  `threading.RLock` around their read-modify-write, because waitress serves
  requests from several threads. `import_settings` validates first, then takes
  the same lock around the replacement write. Writes stay atomic.
- A corrupt settings file reads as empty. A corrupt `users.json` fails closed.

`layout.py` never imports the registry. Callers pass the known slugs in registry
order, which is what makes the ungrouped fallback deterministic:

- `normalize(raw, known_slugs)` is the tolerant read path.
- `validate(value, known_slugs)` raises `LayoutError` on a bad write and returns
  the canonical layout with all missing known apps appended to `ungrouped`.
- `load(known_slugs)` reads `portal.layout` through `db.get_portal_settings`.
- `ordered_entries(layout_doc, entries)` returns entries in display order.
- `build_sections(layout_doc, entries)` deep-copies each entry and assigns the
  running `index` that drives the home page and the 1–9 shortcuts.

## Request pipeline

1. `before_request`: record start time; set the cookie `Secure` flag.
2. Handler.
3. `after_request`: `Cache-Control: no-cache` for `/static/`; log
   `method path status duration`; add CSP, nosniff, and referrer policy for
   non-JSON paths.
4. `wants_json(path)` is true for `/api/`, `/tool/`, and `/healthz`, so those
   paths always receive the JSON envelope, including 404/405/413/500.

## Path confinement

`safe_path(path, base=None)` is the only way a user path reaches the filesystem.

1. `expanduser`, then `abspath` — `..` is collapsed.
2. The lexical path must sit inside an allowed root with `os.path.commonpath`.
3. Symlinks are not resolved for that check; `~/projects` may point at
   `/mnt/projects` and stay inside `~/`.
4. For a relative tool path, `.`-prefixed and `..` components are rejected and
   the resolved target must stay inside the resolved tool folder.

## Root token

`sha256(realpath(root))[:ROOT_TOKEN_LEN]`. Scan responses include it;
`/apps/html-render/tool/<token>/<rel>` recomputes it and 404s on mismatch, so a
stale iframe cannot serve a same-named file from another folder.

## Running

`start.sh` runs `waitress-serve --call backend.app:create_app` unless `DEBUG=1`,
which runs the Flask development server with reload.
