# API contract

Base: `http://127.0.0.1:8001`. Every response is JSON with
`Content-Type: application/json`, except a successful tool response under
`/apps/html-render/tool/…`, which serves the file itself.

Envelope:

```json
{ "ok": true,  "data": {} }
{ "ok": false, "error": "message" }
```

Session cookie: `HttpOnly`, `SameSite=Lax`, signed with the portal secret.

## Route layout

| Prefix | Owner |
| --- | --- |
| `/api/auth/*` | portal auth |
| `/api/apps` | portal app registry |
| `/api/settings/export`, `/api/settings/import` | portal settings backup |
| `/healthz` | health check, public |
| `/` , `/settings` , `/login` , `/setup` | portal pages |
| `/apps/<slug>` | app page |
| `/apps/<slug>/api/*` | app API |
| `/apps/<slug>/tool/*` | app-served tool content (HTML Renderer) |

## Auth

### `GET /api/auth/status` — public

```json
{ "ok": true, "data": { "configured": true, "authenticated": false, "username": null } }
```

### `POST /api/auth/setup` — public, only while unconfigured

Request `{ "username": "shaowu", "password": "…" }`

- 200 `{ "ok": true, "data": { "username": "shaowu" } }` and sets the session
- 400 username empty after trim, contains control characters, is longer than 64
  chars, password not a string, shorter than `MIN_PASSWORD_LENGTH` (8), or longer
  than `MAX_PASSWORD_LENGTH` (1024)
- 409 already configured, including when `users.json` is corrupt

### `POST /api/auth/login` — public

- 200 `{ "ok": true, "data": { "username": "…" } }`
- 400 missing field or wrong type
- 401 `{"ok": false, "error": "Wrong username or password"}`
- 500 when `users.json` is corrupt

### `POST /api/auth/logout` — auth

- 200 `{ "ok": true, "data": {} }`; clears the session
- 401 unauthenticated

## Portal

### `GET /api/apps` — auth

```json
{ "ok": true, "data": { "apps": [ { "slug": "scratchpad", "name": "Scratchpad", "description": "…", "url": "/apps/scratchpad", "icon_url": "/static/img/apps/scratchpad.svg" } ] } }
```

- 200 list in registry order
- 401 JSON when unauthenticated

### `PUT /api/settings/portal` — auth

Request `{ "title": "Bench Tools" }`.

- 200 `{ "ok": true, "data": { "portal": { "title": "Bench Tools" } } }`
- 400 empty after trim, longer than 40 characters, non-string, or control chars
- 401 JSON when unauthenticated

The title renders in the top bar of every page and in every page title.

### `GET /api/settings/export` — auth

```json
{ "ok": true, "data": { "settings": { "version": 1, "portal": { "title": "Web Tools" }, "apps": { "scratchpad": { "text": "…" } } } } }
```

### `POST /api/settings/import` — auth

Request `{ "settings": { "version": 1, "portal": { "title": "…" }, "apps": { … } } }`.
`portal` is optional in an import; when absent the title resets to the default.

- 200 `{ "ok": true, "data": { "imported": true } }` after an atomic write
- 400 when `settings` is missing, not an object, has an unsupported `version`,
  an app entry that is not an object, or an app slug the registry does not know
- 401 JSON when unauthenticated

Import replaces the whole settings document. It does not merge.

### `GET /healthz` — public

```json
{ "ok": true, "data": { "status": "ok", "version": "0.2.0", "apps": 3, "data_writable": true } }
```

`status` is `degraded` when the data directory is not writable. The response
never contains a filesystem path. Errors on this path are JSON.

## HTML Renderer — `/apps/html-render`

All endpoints below require the session.

### `GET /apps/html-render` — page

Renders the renderer. Redirects to `/login` when unauthenticated.

### `GET /apps/html-render/api/roots`

```json
{ "ok": true, "data": { "roots": [ { "path": "/home/shaowu", "name": "shaowu" } ] } }
```

### `GET /apps/html-render/api/folder?path=<abs>`

Recursive scan for `*.html` and `*.htm` (case-insensitive extension), skipping
dot-directories and symlinks whose target leaves the scanned folder.

```json
{
  "ok": true,
  "data": {
    "root": "/home/shaowu/tools",
    "token": "3f9a1c0b7d2e4a65",
    "tools": [ { "rel": "adc/scope.html", "name": "scope.html", "size": 5120, "mtime": 1761900000 } ],
    "truncated": false
  }
}
```

- 400 `path` missing or not a string
- 403 outside the allowed roots, or `ValueError` from path matching
- 404 does not exist, or is not a directory
- 200 with `tools: []` when the folder has no HTML

### `GET /apps/html-render/api/settings`

```json
{
  "ok": true,
  "data": {
    "root": "/home/shaowu/tools",
    "last_tool": "adc/scope.html",
    "folders": ["/home/shaowu/tools", "/home/shaowu/projects/webapp"],
    "token": "3f9a1c0b7d2e4a65"
  }
}
```

`token` is `null` when no root is set. `folders` is the saved folder list,
most recent first, up to `MAX_SAVED_FOLDERS` (50).

### `PUT /apps/html-render/api/settings`

Request: any subset of
`{ "root": "/abs/path" | null, "last_tool": "rel" | null, "folders": ["/abs/path", …] }`.
`root` and every `folders` entry must exist and be a directory inside an allowed
root. Setting `root` to `null` also clears `last_tool`. `folders` is
deduplicated in order.

- 200 `{ "ok": true, "data": { …full settings… } }`
- 400 bad type, unknown key, a root that is not a directory, more than 50
  folders, or a non-string folder
- 403 invalid root or folder outside the allowed roots, or `last_tool` is
  absolute / contains `..`

### `GET /apps/html-render/tool/<token>/<path:rel>`

- 200 file bytes; MIME from the lowercased extension, unknown →
  `application/octet-stream`; headers `Cache-Control: no-store`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `X-Frame-Options: SAMEORIGIN`
- 401 unauthenticated
- 403 resolves outside the allowed roots, or outside the configured tool folder
- 404 no root configured, token mismatch, missing file, directory, a `rel` with
  a `..` or dot component, or an empty `rel`
- 413 larger than `MAX_TOOL_BYTES`

## Portal pages

| Path | Auth | Behavior |
| --- | --- | --- |
| `/` | required | Redirect to `/setup` if unconfigured, `/login` if unauthenticated; otherwise the app list |
| `/settings` | required | Same redirects; export/import and version info |
| `/login` | public | Redirect to `/setup` if unconfigured, `/` if authenticated |
| `/setup` | public | Redirect to `/login` if configured |

Portal pages send `Content-Security-Policy: default-src 'self'; style-src 'self';
script-src 'self'; frame-ancestors 'none'` and no inline script or style.
Responses under `/static/` carry `Cache-Control: no-cache` so a change is picked
up on the next load. Every non-static request logs
`method path status duration`.

## Errors

Any 404/405/413/500 whose path contains `/api/` or `/tool/` returns the JSON
envelope with the matching status. The handler logs the traceback; the response
carries only a generic message.
