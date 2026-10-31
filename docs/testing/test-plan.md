# Test plan

Host-only, pytest. No hardware involved.

## Isolation

`tests/conftest.py` creates `tempfile.mkdtemp()` for the data directory and a
second one for a fixture tool tree, sets `WEBTOOLS_DATA_DIR` and
`WEBTOOLS_ALLOWED_ROOTS` before `create_app()`, and removes both afterwards. The
real `data/` is never touched.

Fixtures: `app`, `client`, `authed` (has run setup and logged in), `tool_tree`.

`tool_tree` layout:

```
tools/
├── index.html
├── uart.html
├── notes.md
├── style.css
├── .hidden.html
├── .git/config.html
└── adc/scope.html
```

All app endpoints live under `/apps/html-render/`.

## Cases

### Auth

- status on a fresh app reports `configured: false`
- setup creates the account and authenticates the session
- setup twice returns 409
- setup rejects a short password, an empty username, a non-string password, and
  a password over 1024 chars
- setup succeeds from any address, loopback or LAN
- login with a wrong password returns 401 and leaves the session anonymous
- login with the right password returns 200
- logout clears the session
- `/` redirects to `/setup` when unconfigured, `/login` when unauthenticated
- every `/api/*` route returns 401 when unauthenticated
- session cookie is `HttpOnly` and `SameSite=Lax`
- a corrupt `users.json` reports `configured: true`, refuses setup with 409, and
  does not raise on status

### Folder scan

- lists `.html` and `.htm` recursively, sorted by relative path
- matches uppercase `.HTML`
- ignores `.css`, `.js`, `.md`, dotfiles, and `.git/`
- `~` expands
- the allowed root itself scans successfully (commonpath equality)
- 404 for a missing path and for a file path
- 403 for a directory outside the allowed roots
- 403 for `../` traversal
- 400 for a non-string `path`
- empty folder returns `tools: []`, not an error
- a tree over `MAX_TOOL_ENTRIES` returns `truncated: true` and stops at the cap
- a symlinked directory pointing outside the root is skipped

### Settings

- GET returns nulls and `token: null` on a fresh app
- PUT stores `root` and `last_tool`; GET reflects them and returns a token
- PUT rejects a root outside the allowed roots with 403
- PUT rejects unknown keys, wrong types, an absolute `last_tool`, and a
  `last_tool` containing `..` with 400
- PUT stores `folders`, deduplicates them, and rejects a folder outside the
  allowed roots with 403
- PUT rejects a non-list `folders` and a non-string entry with 400
- a corrupt `settings.json` reads as empty and does not raise
- a legacy top-level `root`/`last_tool` document is migrated under `apps["html-render"]`
- writes are namespaced under `apps.<slug>`

### Tool serving

- serves an HTML file with `text/html`
- serves a sibling `.css` with `text/css`
- unknown extension serves `application/octet-stream`
- 404 on a token that does not match the current root
- 404 after the root changes, for a token from the previous root
- 403 for a symlink that leaves the configured folder
- 404 for a `rel` containing `..`, for a dotfile, and for a missing file
- 404 for a symlink inside the root that points outside it
- 404 when no root is configured
- 401 when unauthenticated
- response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  no-referrer`, `X-Frame-Options: SAMEORIGIN`, and `Cache-Control: no-store`
- a file above `MAX_TOOL_BYTES` returns 413

### Portal API and shell

- `/api/apps` requires auth and lists every registry app with url and icon
- `/api/settings/export` returns the settings document
- import restores an exported document
- import rejects a wrong version, an unknown app slug, and a missing document
- import and export require auth
- `/healthz` is public, reports status/version/apps/data_writable, and never
  contains the data path
- `/settings` redirects when unconfigured or signed out and renders when signed in
- `/static/` responses carry `Cache-Control: no-cache`
- home and app pages load `shell.js` and the palette, and contain exactly one
  logout button and one status region
- login and setup do not render the palette button

### Pages, registry, and markup

- `/` lists every registry entry and links to each app page
- `GET /apps/html-render` renders for a signed-in user and redirects otherwise
- the home page and the renderer page both carry the CSP and load their own module

- the renderer page contains the sandbox attribute **without**
  `allow-same-origin`
- the renderer page has `lang="en"`, an iframe `title`, and a CSP header
- `/` and the app page redirect as specified in the API contract

### Error envelope

- an unknown `/api/nope` returns JSON `{ok: false}` with 404, not HTML
- a wrong method on `/api/settings` returns JSON, not HTML
- `/tool/` with an empty rel returns 404 JSON

## Running

```sh
python -m pytest tests/ -q
```

Static analysis is not configured for this project.
