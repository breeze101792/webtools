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
  "portal": {
    "title": "Web Tools",
    "layout": {
      "groups": [
        { "id": "g-3f9a1c0b7d2e", "name": "Daily", "apps": ["scratchpad", "host-info"] }
      ],
      "ungrouped": ["html-render"]
    }
  },
  "apps": {
    "html-render": {
      "root": "/home/shaowu/tools",
      "last_tool": "adc/scope.html",
      "folders": [
        { "path": "/home/shaowu/tools", "name": "Tools" },
        { "path": "/home/shaowu/projects/webapp", "name": "Webapp" }
      ],
      "tabs": ["/home/shaowu/tools", "/home/shaowu/projects/webapp"]
    }
  }
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | int | Document shape version, currently `1` |
| `portal` | object | Portal-wide settings |
| `portal.title` | string | Top-bar title, 1–40 characters, default `Web Tools` |
| `portal.layout` | object | Optional home-page order |
| `portal.layout.groups` | object[] | Ordered groups, at most 12 |
| `groups[].id` | string | Client-minted `g-` + 12 hex, 1–64 chars; identity |
| `groups[].name` | string | Trimmed 1–40 chars, unique case-insensitively |
| `groups[].apps` | string[] | Slugs in display order |
| `portal.layout.ungrouped` | string[] | Slugs not in a group, in stored order |
| `apps` | object | One entry per app slug |
| `apps.<slug>.root` | string \| null | Absolute scanned folder |
| `apps.<slug>.last_tool` | string \| null | Path relative to `root`, used only if the file still exists |
| `apps.<slug>.folders` | object[] | Saved folders `{path, name, icon}`, most recent first, max 50; `icon` is a built-in icon id or null for the letter default |
| `apps.<slug>.tabs` | string[] | Open-folder tabs, paths from `folders` in open order, max 50; a `root` that is a saved folder is always in it. Reads drop unknown or duplicate entries, drop entries not in `folders`, and append a missing saved `root`; a `folders` change prunes tabs.

Missing keys read as `null`, missing app entries read as empty. A corrupt file is
logged and treated as empty; settings are not security state.

### Home layout

`portal.layout` is written whole by `PUT /api/settings/portal` and validated
strictly on write. Reads are tolerant:

- A missing, null, or non-object layout becomes `{groups: [], ungrouped: []}`,
  then every known app is appended to `ungrouped` in registry order.
- A malformed group is dropped. That covers a non-object group, an id that is
  not a 1–64 character `^[A-Za-z0-9][A-Za-z0-9_-]*$` string, a name that is not
  a non-empty trimmed string of at most 40 characters without control
  characters, the reserved name `Ungrouped`, and `apps` that is not a list.
- Duplicate group ids keep the first. Duplicate names keep the first,
  case-insensitively.
- Unknown slug strings are dropped. A slug appears at most once: the first
  occurrence wins inside a group and across groups and `ungrouped`.
- Stored `ungrouped` order is preserved. Every known slug still missing is
  appended in registry order.

The asymmetry is deliberate: writes reject unknown slugs so the client cannot
store garbage, while reads drop them so removing an app from the registry never
breaks the home page.

### Migration

A legacy document with top-level `root`/`last_tool` is rewritten under
`apps["html-render"]` on the first read, then saved in the new shape.

## `secret_key`

Random 32 bytes, hex, generated on first start at `data/secret_key` with mode
`0600`. Signs the session cookie. Overridden by `WEBTOOLS_SECRET_KEY`.

## Derived, not stored

- **Root token** — `sha256(realpath(root))[:16]` hex. Computed per request, sent
  with scan results and settings, never persisted.
- Tool listings, file sizes, and the app list are computed per request. App
  metadata comes from the code registry; display order comes from
  `portal.layout` with the registry as the fallback order.

## Filesystem layout of the data dir

```
data/
├── .gitkeep
├── secret_key
├── settings.json
└── users.json
```
