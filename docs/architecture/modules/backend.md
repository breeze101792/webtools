# Backend modules

Flask app factory, portal blueprints, and one package per app. Storage is the
filesystem; no ORM, no DB server.

| Module | Responsibility |
| --- | --- |
| `backend/app.py` | `create_app(data_dir=None)`; config, secret key, blueprint registration, JSON error handlers |
| `backend/config.py` | Env vars, limits, cookie flags, CSP |
| `backend/util.py` | `ok()`, `err()`, `atomic_write_json()`, `safe_path()`, `root_token()`, `wants_json()` |
| `backend/db.py` | `users.json`, namespaced `settings.json` |
| `backend/auth.py` | `configured()`, `current_user()`, `login_required` |
| `backend/blueprints/pages.py` | `/`, `/login`, `/setup` |
| `backend/blueprints/auth.py` | `/api/auth/*` |
| `backend/apps/__init__.py` | `PortalApp` registry: the one list the home page reads, plus `icon_url(slug)` |
| `backend/apps/html_render/__init__.py` | App metadata: slug, name, description |
| `backend/apps/html_render/blueprint.py` | Renderer page, API, and tool serving |

There is no service layer. Shared logic is `util.py`; a second app reuses it
rather than growing an abstraction.

## Adding an app

1. `backend/apps/<name>/__init__.py` with `SLUG`, `NAME`, `DESCRIPTION`.
2. `backend/apps/<name>/blueprint.py` with `bp` at
   `url_prefix=f"/apps/{SLUG}"`.
3. One `PortalApp(...)` entry in `backend/apps/__init__.py`.
4. Register `bp` in `create_app()`.
5. `frontend/templates/apps/<name>.html` and
   `frontend/static/js/apps/<name>/index.js`.
6. `frontend/static/img/apps/<slug>.svg` — the app's icon. The registry derives
   its URL from the slug, so the file name is the only coupling.

No portal shell change is needed. The home page reads the registry.

## Settings

`db.get_app_settings(slug)` and `db.update_app_settings(slug, changes)` keep each
app's state under `{"apps": {"<slug>": {...}}}`. A legacy top-level
`root`/`last_tool` document is migrated under the first registered app on the
first read.

## Path confinement

`safe_path(path, base=None)` is the only way a user path reaches the filesystem.

1. `os.path.expanduser`, then `os.path.abspath` — `..` is collapsed before any
   check.
2. The lexical path must sit inside an allowed root with `os.path.commonpath`.
   `ValueError` is a 403.
3. Symlinks are not resolved for that check, so `~/projects` may point at
   `/mnt/projects` and still be inside `~/`. The user owns the link.
4. For a relative tool path, a component that is `..` or starts with `.` is
   rejected, and the resolved target must stay inside the resolved tool folder.

## Root token

The scanned root is identified by `sha256(realpath(root))[:ROOT_TOKEN_LEN]`. Scan
responses include it; `/apps/html-render/tool/<token>/<rel>` recomputes it from
the current settings and 404s on mismatch, so a stale iframe or second tab cannot
serve a same-named file from a different folder.

## Serving tool files

- Token must match the current root, else 404.
- Resolve under the settings root with `safe_path()`, so a symlink inside the
  root cannot escape it.
- Missing file, directory, dot component, `..`, or empty `rel` → 404.
- Outside the allowed roots or the tool folder → 403.
- Over `MAX_TOOL_BYTES` → 413.
- MIME from the lowercased extension; unknown → `application/octet-stream`.
- Headers: `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`.
- No CSP on tool responses — it would break arbitrary tools.

## Errors

`util.wants_json(path)` is true when the path contains `/api/` or `/tool/`.
Those responses are always JSON, including 404/405/413/500. Portal pages get
plain text on error. Both share one helper so auth and the error handlers cannot
disagree.
