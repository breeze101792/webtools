# Decisions

Numbered, oldest first. Each records the context, the decision, the
consequence, and what was rejected.

## 1. Server-side folder, not a browser picker

Context: tools live on the same machine as the portal and are opened by one
person.
Decision: the portal reads absolute paths from disk and serves the files from
its own origin.
Consequence: relative assets and plain sub-resources work; the app needs an
allowlist to bound what a URL can reach.
Rejected: File System Access API (Chrome-only, no relative asset loading), upload
copies (duplicates files, breaks sibling assets).

## 2. One process, one port

Decision: every app is a blueprint under `/apps/<slug>` in the same Flask
process.
Consequence: adding an app is a registry entry, not a supervisor.
Rejected: a port per app. More moving parts, no benefit at this scale.

## 3. Signed session cookie, single account

Decision: Flask sessions with a file secret; one account created on first run.
Consequence: logout is client-side cookie deletion; there is no server-side
revocation list.
Rejected: database-backed sessions (a DB for one user), third-party auth.

## 4. Lexical allowed roots, resolved tool paths

Context: `~/projects` is a symlink to `/mnt/projects`, and realpath-based checks
rejected everything under it.
Decision: match the typed path against the allowed roots without resolving
symlinks; for tool serving, resolve the target and require it to stay inside the
selected folder.
Consequence: a symlink under home can reach outside home; a symlink inside a tool
folder cannot escape it. The former is the user's own link.
Rejected: resolving everything (breaks legitimate layouts), allowing everything
(no bound at all).

## 5. Sandbox without `allow-same-origin`

Decision: tools render in an iframe with `allow-scripts allow-forms allow-modals
allow-popups allow-downloads`.
Consequence: tools cannot read the portal session, `data/`, or use
`localStorage`, service workers, or `fetch()` to the portal. Tools must be
self-contained.
Rejected: same-origin sandbox (a tool could read any file the portal can serve).

## 6. Registry carries the blueprint

Context: the registry and `create_app()` held two parallel lists, so an app could
be listed and unreachable.
Decision: `PortalApp` holds the blueprint; `create_app()` registers every entry.
Consequence: one edit adds an app; a duplicate route fails at startup.
Rejected: auto-discovery by directory scan. Magic, harder to order, no benefit
for a handful of apps.

## 7. Per-app settings defaults

Context: the settings layer forced every app through the renderer's keys and
dropped unknown keys on read.
Decision: `get_app_settings(slug, defaults)` merges over app-owned defaults;
`update_app_settings` is a plain merge.
Consequence: an app owns its key set; the legacy migration is pinned to
`"html-render"`.
Rejected: a shared settings schema (couples unrelated apps).

## 8. One template shell and one shell module

Context: every app page repeated the header, logout, and status region; the
copies drifted.
Decision: `base.html` owns the document, status, palette, and `shell.js`;
`app_base.html` adds the app header. Apps supply content and a module.
Consequence: one place to change chrome; a per-app script error still surfaces
through the global handler.
Rejected: a JS component renderer (needs a build step) and per-app copies.

## 9. Command palette over navigation menus

Context: three apps today, more later; the owner works from the keyboard.
Decision: `Ctrl`/`Cmd`+`K` opens a filterable list fed by `/api/apps`.
Consequence: one extra endpoint and a dialog per page. It scales without
redesigning the home page.
Rejected: dropdown menus (mouse-first) and a search box on the home page only
(unavailable inside apps).

## 10. Export and import over an embedded database

Decision: the settings document is the backup format. Export downloads it;
import validates version and app slugs, then writes atomically.
Consequence: a backup is a file the user can read and diff.
Rejected: SQLite (a migration and a dependency for one document), per-app export
(no single restore path).

## 11. Waitress as the production server

Decision: `start.sh` runs `waitress-serve` unless `DEBUG=1`.
Consequence: no dev-server warning, four threads, one dependency, no build step.
Rejected: gunicorn (extra system dependency, worker management for no gain),
keeping the dev server (not a production server).

## 12. Health endpoint without paths

Decision: `/healthz` returns status, version, app count, and whether the data
directory is writable. Public.
Consequence: uptime checks work without a session; no filesystem paths leak.
Rejected: per-app probes (an app that fails to import already breaks startup).

## 13. Static assets revalidate

Decision: `Cache-Control: no-cache` on `/static/`.
Consequence: every load revalidates, so an edit is visible without cache
busting; 304 responses keep it cheap.
Rejected: long max-age without fingerprinted filenames (stale UI after deploy).

## 14. Whole-layout writes with stored ungrouped order

Context: the home page owns user-defined groups, and the client must be able to
drag any selection of cards between sections. The old layout stored only groups;
ungrouped order was derived from the registry, so reordering inside Ungrouped
was lost.
Decision: `PUT /api/settings/portal` accepts the whole `layout` document
(`groups` plus an ordered `ungrouped` list) and validates it strictly before one
atomic write. Reads normalise tolerantly and append any missing known app to the
end of `ungrouped`. The last write wins across tabs. A module-level
`threading.RLock` serialises settings read-modify-write in `db.py` because
waitress serves requests on several threads.
Consequence: a single client snapshot fully describes the order; a stale tab can
overwrite a newer arrangement, and the losing client rolls back to its last
confirmed layout on the next failure. If a second change is queued while a save
is in flight and the page is then closed, the queued keepalive write can race
the in-flight write; last write still wins. The trailing section is always
called Ungrouped, so that name is reserved for user groups.
Rejected: per-group endpoints and move operations (more round trips, partial
states), deriving ungrouped order from the registry (loses user reordering),
optimistic concurrency tokens (one user, no collaboration requirement).
