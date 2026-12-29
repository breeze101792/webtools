# Architecture overview

## Shape

One Flask process serves five things:

| Surface | Path | Auth |
| --- | --- | --- |
| Portal pages | `/`, `/settings`, `/settings/general`, `/settings/apps`, `/settings/groups`, `/login`, `/setup` | the first five require a session |
| Portal API | `/api/auth/*`, `/api/apps`, `/api/settings/*` | all but status/setup/login |
| App pages | `/apps/<slug>` | session |
| App API | `/apps/<slug>/api/*` | session |
| App content | `/apps/html-render/tool/<token>/<rel>` | session |
| Health | `/healthz` | public, JSON |

`/settings` is a 302 redirect to `/settings/general`, and `/settings/groups` is
a 302 alias to `/settings/apps`. Both apply the same auth checks as the
subpages. Neither alias renders a page.

Templates: `base.html` owns the document, status region, palette, and
`shell.js`. `settings_base.html` adds the Settings bar and tab nav.
`app_base.html` adds the app header. Every app template extends `app_base.html`
and supplies only its content and its module.

## Apps

| App | Slug | State |
| --- | --- | --- |
| HTML Renderer | `html-render` | root folder, last tool, saved folders, open-folder tabs |
| Scratchpad | `scratchpad` | one note string |
| Host Info | `host-info` | none |
| Time Zones | `timezone` | ordered city list and 12/24-hour format |
| Calculator | `calculator` | none on the server; mode, angle, word size, signed flag, and memory in `localStorage` |

The registry in `backend/apps/__init__.py` is the single list; home, the palette,
and `/api/apps` all read it.

The Calculator is the first app with no app API: its page is the whole backend
surface, and its arithmetic and state live in the browser
(`docs/architecture/calculator-frontend.md`).

## Request lifecycle

1. `before_request` records a monotonic start and sets the cookie `Secure` flag
   from `request.is_secure`.
2. Auth or route handler runs.
3. `after_request` sets `Cache-Control: no-cache` for `/static/`, logs
   `method path status duration`, then adds the CSP and nosniff headers for
   non-JSON paths.
4. Errors: `util.wants_json(path)` decides between the JSON envelope and plain
   text. `/api/`, `/tool/`, and `/healthz` always get JSON.

## App lifecycle

- Import time: each app package exposes `SLUG`, `NAME`, `DESCRIPTION`, and a
  `bp`. The registry imports all of them and stores the blueprint on
  `PortalApp`.
- Startup: `create_app()` registers pages, auth, portal, health, then loops over
  `APPS`. A duplicate or invalid route is a startup failure, which is the
  correct place to fail.
- Request time: the home page and `/api/apps` read `app_entries()` and then order
  them through `backend/layout.py` from `portal.layout`; the registry order is
  only the fallback for apps missing from a stored layout. Nothing is cached, so
  adding an app requires only a restart.

## Error model

| Layer | Mechanism |
| --- | --- |
| API | `util.ok` / `util.err`; global handlers convert 404/405/413/500 to JSON |
| Page | plain-text status with the HTTP code |
| App script | `shell.js` listens for `error` and `unhandledrejection` and writes the status region |
| App request | `api.js` throws `ApiError`; the module decides where to show it |
| Disk | `atomic_write_json`; a corrupt settings file reads as empty, a corrupt users file fails closed |

## Settings lifecycle

- One document: `{"version": 1, "portal": {title, layout}, "apps": {slug: {...}}}`.
- `get_app_settings(slug, defaults)` merges stored values over app defaults.
- `update_app_settings(slug, changes)` merges and writes atomically.
- `update_portal_settings` merges the supplied title and/or canonical layout;
  `backend/layout.py` validates the layout before the write.
- Settings writes take a module-level `RLock` so concurrent waitress threads do
  not lose each other's read-modify-write.
- Export returns the document with `portal.layout` normalised. Import validates
  version, app slugs, and any supplied layout, then writes atomically.
- Legacy top-level `root`/`last_tool` is migrated once to `"html-render"`.

## Operational model

- Server: waitress, one process, four threads, started by `start.sh`.
  `DEBUG=1` switches to the Flask development server.
- Binding: `0.0.0.0` by default, `HOST` overrides.
- Logs: one stderr line per request, plus tracebacks on 5xx.
- Backup: export from `/settings/general`, or copy `data/` while the server is stopped.
- Health: `/healthz` reports status, version, app count, and whether the data
  directory is writable. It never reports paths.
- Secrets: `data/secret_key` mode 0600, or `WEBTOOLS_SECRET_KEY`.

## Boundaries

- Path confinement stays in `util.safe_path`; no app re-implements it.
- The iframe sandbox stays in the HTML Renderer template; no shared component
  loosens it.
- Apps cannot write outside `data/` through the settings helpers.
- The palette reads the registry over `/api/apps`; it does not import app
  metadata into the frontend.
