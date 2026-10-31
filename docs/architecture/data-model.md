# Data model

All state is JSON on disk under the data directory (`WEBTOOLS_DATA_DIR`, default
`<project>/data`). Writes are atomic: a named temp file in the same directory,
`fsync`, then `os.replace`.

## `users.json`

Exactly one account.

```json
{
  "username": "shaowu",
  "password_hash": "pbkdf2:sha256:600000$...",
  "created_at": "2026-10-31T09:00:00Z"
}
```

`password_hash` is `werkzeug.security.generate_password_hash` output. Created by
`POST /api/auth/setup`, never rewritten. If the file exists but cannot be parsed,
the portal reports itself configured and refuses setup (fail closed).

## `settings.json`

One document, namespaced by app slug so apps cannot collide.

```json
{
  "version": 1,
  "portal": { "title": "Web Tools" },
  "apps": {
    "html-render": {
      "root": "/home/shaowu/tools",
      "last_tool": "adc/scope.html",
      "folders": ["/home/shaowu/tools", "/home/shaowu/projects/webapp"]
    }
  }
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | int | Document shape version, currently `1` |
| `portal` | object | Portal-wide settings |
| `portal.title` | string | Top-bar title, 1–40 characters, default `Web Tools` |
| `apps` | object | One entry per app slug |
| `apps.<slug>.root` | string \| null | Absolute scanned folder |
| `apps.<slug>.last_tool` | string \| null | Path relative to `root`, used only if the file still exists |
| `apps.<slug>.folders` | string[] | Saved folders, most recent first, max 50 |

Missing keys read as `null`, missing app entries read as empty. A corrupt file is
logged and treated as empty; settings are not security state.

### Migration

A legacy document with top-level `root`/`last_tool` is rewritten under
`apps["html-render"]` on the first read, then saved in the new shape.

## `secret_key`

Random 32 bytes, hex, generated on first start at `data/secret_key` with mode
`0600`. Signs the session cookie. Overridden by `WEBTOOLS_SECRET_KEY`.

## Derived, not stored

- **Root token** — `sha256(realpath(root))[:16]` hex. Computed per request, sent
  with scan results and settings, never persisted.
- Tool listings, file sizes, and the app list are computed per request; the app
  list comes from the code registry, not from disk.

## Filesystem layout of the data dir

```
data/
├── .gitkeep
├── secret_key
├── settings.json
└── users.json
```
