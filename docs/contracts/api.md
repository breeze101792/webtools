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
| `/api/settings/portal` | portal title and home layout read/write |
| `/api/settings/export`, `/api/settings/import` | portal settings backup |
| `/healthz` | health check, public |
| `/`, `/settings`, `/settings/general`, `/settings/apps`, `/settings/groups`, `/login`, `/setup` | portal pages |
| `/apps/<slug>` | app page |
| `/apps/<slug>/api/*` | app API |
| `/apps/<slug>/tool/*` | app-served tool content (HTML Renderer) |

`/settings` is a 302 redirect to `/settings/general`. `/settings/groups` is a
302 alias to `/settings/apps`; it does not render the old page. Both apply the
same auth checks as the Settings subpages before redirecting.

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

- 200 display order: each stored group in array order, then `ungrouped` in its
  stored order. A normalised layout contains every registry app exactly once.
- 401 JSON when unauthenticated

### `GET /api/settings/portal` — auth

Returns the portal title and the canonical home layout. `/settings/general`
uses the title; `/settings/apps` loads the layout through this endpoint.

```json
{
  "ok": true,
  "data": {
    "portal": {
      "title": "Web Tools",
      "layout": {
        "groups": [
          { "id": "g-3f9a1c0b7d2e", "name": "Daily", "apps": ["scratchpad", "host-info"] }
        ],
        "ungrouped": ["html-render"]
      }
    }
  }
}
```

- 200 with the normalised canonical layout: names trimmed, missing registry apps
  appended to `ungrouped`.
- 401 JSON when unauthenticated
- No other fields

### `PUT /api/settings/portal` — auth

Request is a JSON object with any non-empty subset of `title` and `layout`:

```json
{
  "title": "Bench Tools",
  "layout": {
    "groups": [
      { "id": "g-3f9a1c0b7d2e", "name": "Daily", "apps": ["scratchpad", "host-info"] }
    ],
    "ungrouped": ["html-render"]
  }
}
```

- 200 `{ "ok": true, "data": { "portal": { "title": "Bench Tools", "layout": { …canonical… } } } }`
- 400 `"Unknown field: <name>"` for a top-level key other than `title` or `layout`
- 400 `"At least one of title or layout is required"` when neither key is present
- 400 for a title that is non-string, empty after trim, over 40 characters, or
  contains control characters
- 400 for any layout validation failure described below
- 401 JSON when unauthenticated

Each supplied key is validated before one settings write. Supplying `title`
alone leaves the stored layout untouched; supplying `layout` alone leaves the
title untouched. The response layout is the canonical layout: names are
trimmed, and every known app missing from the request is appended to
`ungrouped` in registry order.

Layout write validation (strict, all failures 400):

| Check | Rule |
| --- | --- |
| Shape | object with only `groups` and `ungrouped`; `groups` required list, `ungrouped` optional list |
| Group count | at most 12 |
| Group shape | object with only `id`, `name`, `apps` |
| `id` | 1–64 characters matching `^[A-Za-z0-9][A-Za-z0-9_-]*$`, unique |
| `name` | trimmed 1–40 characters, no control characters, not `Ungrouped`, unique case-insensitively |
| `apps` | list of known slug strings; no slug repeated anywhere |
| `ungrouped` | list of known slug strings; no slug repeated anywhere |

Empty `apps`, empty `groups`, and a missing `ungrouped` are valid. Unknown slugs
are rejected on write; stored unknown slugs are dropped on read.

The title renders in the top bar of every page and in every page title.

### `GET /api/settings/export` — auth

```json
{ "ok": true, "data": { "settings": { "version": 1, "portal": { "title": "Web Tools", "layout": { "groups": [], "ungrouped": ["html-render", "scratchpad", "host-info"] } }, "apps": { "scratchpad": { "text": "…" } } } } }
```

`portal.layout` is the normalised canonical layout, not the raw stored value.
`apps` drops entries whose slug is no longer in the registry. An exported
document therefore always imports cleanly, even after the registry changes or if
the stored layout was corrupt.

### `POST /api/settings/import` — auth

Request `{ "settings": { "version": 1, "portal": { "title": "…", "layout": { … } }, "apps": { … } } }`.
`portal` is optional in an import; when absent the title resets to the default.

- 200 `{ "ok": true, "data": { "imported": true } }` after an atomic write
- 400 when `settings` is missing, not an object, has an unsupported `version`,
  an app entry that is not an object, or an app slug the registry does not know
- 400 `"Settings contain an invalid layout: <reason>"` when `portal.layout` is
  present and fails the strict layout validation above
- 400 `"Settings contain an invalid title: <reason>"` when `portal.title` is
  present and fails the same rules as `PUT /api/settings/portal`; the stored
  title is trimmed
- 400 `"Settings contain an unknown portal field"` when `portal` has a key other
  than `title` or `layout`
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
    "folders": [
      { "path": "/home/shaowu/tools", "name": "Tools", "icon": "code" },
      { "path": "/home/shaowu/projects/webapp", "name": "Webapp", "icon": null }
    ],
    "tabs": ["/home/shaowu/tools", "/home/shaowu/projects/webapp"],
    "token": "3f9a1c0b7d2e4a65"
  }
}
```

`token` is `null` when no root is set. `folders` is the saved folder list,
most recent first, up to `MAX_SAVED_FOLDERS` (50). `name` is the display
nickname; a blank name falls back to the folder basename. `icon` is a built-in
icon id — one of `code`, `chip`, `book`, `chart`, `doc`, `image`, `folder`,
`star`, `terminal`, `gear`, `waveform`, `bug`, `home`, `clock`, `wrench`,
`database`, `calendar`, `camera`, `cloud`, `flask`, `globe`, `key`, `layers`,
`link`, `lock`, `mail`, `music`, `puzzle`, `rocket`, `search`, `shield`,
`video` — or `null` for the letter default (first character of the nickname).
An unknown stored `icon` reads back as `null`.
`tabs` is the ordered
list of open-folder tab paths, in open order, at most 50: every entry is a path
from `folders`, unique, and when `root` is non-null it appears in `tabs`. Reads
are tolerant: a missing or non-list `tabs`, a non-string entry, a duplicate,
and an entry not in `folders` are dropped; a non-null `root` that is in
`folders` and missing from `tabs` is appended.

### `PUT /apps/html-render/api/settings`

Request: any subset of
`{ "root": "/abs/path" | null, "last_tool": "rel" | null, "folders": [{ "path": "/abs/path", "name": "Nickname", "icon": "code" | null }, …], "tabs": ["/abs/path", …] }`.
`root` and every `folders` entry must exist and be a directory inside an allowed
root. Setting `root` to `null` also clears `last_tool`. `folders` is
deduplicated by `path` in order. A plain string entry is still accepted and gets
the basename as its name. `icon` is optional: an allowlist id, or `null` /
absent for the letter default; any other value is an invalid folder entry.

`tabs` is a list of paths, deduplicated in order. Each must be inside an allowed
root (403) and present in the resulting saved folders after this request's
`folders` change, if any (400 `Tab is not a saved folder`); a tab path is not
checked for existence on disk, so a tab whose folder vanished can still be
closed with `{ "tabs": […] }`. A `folders` change without `tabs` prunes tabs
that are no longer saved. When the resulting `root` is non-null and not in
`tabs`, it is appended to `tabs`; a `root` that is not a saved folder adds no
tab. Setting `root` to `null` leaves `tabs` unchanged.

- 200 `{ "ok": true, "data": { …full settings… } }`
- 400 bad type, unknown key, a root that is not a directory, more than 50
  folders or tabs, an invalid folder entry (including an unknown `icon`), a
  nickname longer than `MAX_FOLDER_NAME_LEN`, or a tab that is not a saved
  folder
- 403 invalid root or folder outside the allowed roots, a tab outside the
  allowed roots, or `last_tool` is absolute / contains `..`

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

## Time Zones — `/apps/timezone`

Both API routes require the session and return the portal envelope.

### `GET /apps/timezone/api/settings`

```json
{
  "ok": true,
  "data": {
    "cities": ["America/New_York", "Europe/London"],
    "format": "24h",
    "warnings": [
      { "code": "invalid_zone", "zone": "Mars/Olympus" },
      { "code": "over_limit", "dropped": 3 }
    ]
  }
}
```

Read normalization runs on every read and never writes storage:

1. `cities` is a list; anything else reads as `[]`.
2. Keep non-empty strings after trimming.
3. Drop zones not in `zoneinfo.available_timezones()` and add an `invalid_zone`
   warning. When the server has no zone data at all, stored zones are kept
   unvalidated so the browser can still try to render them.
4. Collapse duplicates by first occurrence, with no warning.
5. Truncate to 5 and add an `over_limit` warning with the dropped count.
6. `format` other than `12h`/`24h` reads as `24h`, with no warning.

A fresh app returns `{ "cities": [], "format": "24h", "warnings": [] }`.

### `PUT /apps/timezone/api/settings`

Request is a JSON object with at least one of `cities` and `format`; unknown keys
are ignored. The response is the full canonical `{cities, format}`. Nothing is
written unless the whole body is valid.

```json
{ "cities": ["America/New_York", "Europe/London"], "format": "12h" }
```

Checks run in this order:

| Check | Status | Error copy |
| --- | --- | --- |
| Body is not a JSON object | 400 | `Request must be a JSON object` |
| No `cities` or `format` key | 400 | `At least one of cities or format is required` |
| `cities` is not a list | 400 | `Cities must be a list of time zones` |
| An item is not a non-empty string | 400 | `Each city must be a time zone name` |
| An item is not an allowed zone | 400 | `Unknown time zone: {zone}` |
| More than 5 items | 400 | `You can compare up to 5 cities` |
| A duplicate item | 400 | `Each city must be different` |
| `format` is not `12h` or `24h` | 400 | `Format must be "12h" or "24h"` |
| Unauthenticated | 401 | The shared auth envelope |

A partial body updates only the supplied key. The response still carries both
keys, using the normalized stored value for the missing one.

### `GET /apps/timezone` — page

Renders the app. Signed-out requests redirect to `/login`; an unconfigured
portal redirects to `/setup`. The page renders the grouped zone `<option>` list
from the server; the zone list is not an endpoint.

## Calculator — `/apps/calculator`

No API. The app has one route.

### `GET /apps/calculator` — page

Renders the app. Signed-out requests redirect to `/login`; an unconfigured
portal redirects to `/setup`. Arithmetic, history, and preferences stay in the
browser; nothing is read or written under `data/`.

Any request under `/apps/calculator/api/*` is an ordinary unknown route and
returns the JSON 404 envelope.

## Portal pages

| Path | Auth | Behavior |
| --- | --- | --- |
| `/` | required | Redirect to `/setup` if unconfigured, `/login` if unauthenticated; otherwise the grouped app list |
| `/settings` | required | Same redirects; 302 to `/settings/general` |
| `/settings/general` | required | Same redirects; portal title, export/import, version and app info |
| `/settings/apps` | required | Same redirects; Apps & groups editor |
| `/settings/groups` | required | Same redirects; 302 to `/settings/apps` |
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
