# Product definition

## Goal

A portal that hosts small web tools on one machine and feels finished: one
login, one place to reach every app, and an app shell that never drifts between
apps. The HTML Renderer, Scratchpad, Host Info, Time Zones, and Calculator are
the apps today; more are added in code.

## User

One person (the machine's owner), at the machine or on its LAN. No sharing, no
teams, no accounts for others. This person is technical and will use the
keyboard.

## What "production ready" means here

Not multi-tenant, not hosted. It means:

- no dead ends: every failure has a readable surface;
- no drift: every app gets the same header, status line, and error handling;
- data is recoverable: settings export and import in one file;
- it runs on a real server process, not the development server;
- health is inspectable without reading logs;
- the page is usable from the keyboard.

## Scope

### Portal

1. First run creates one account; later runs ask for it.
2. `/` lists every registered app with icon, name, and description.
3. The home page shows the first nine apps with a number badge; pressing that
   digit opens the app.
4. A command palette opens with `Ctrl`/`Cmd`+`K` on any signed-in page, filters
   apps by name or description, and opens one with `Enter`.
5. `/settings` shows the version, app count, and data directory, and offers
   export and import of all app settings as one JSON file.
6. Every signed-in page shows a live health line: status, version, app count.
   Clicking nothing else is needed.
7. `/healthz` returns JSON status for scripts and uptime checks.

### App shell

8. Every app page is rendered from one base template and one shared JS module.
   The header, logout, status line, palette, and error handling are defined
   once.
9. An app's script that throws shows a readable message instead of a dead page.

### Apps

10. HTML Renderer: scan a folder, save several folders, open an HTML file in a
    sandboxed pane.
11. Scratchpad: one autosaving note.
12. Host Info: read-only host facts.
13. Time Zones: compare city clocks and plan a meeting across DST.
14. Calculator: Standard, Scientific, and Programmer modes; state stays in the
    browser.

### Operations

15. `./start.sh` runs a production WSGI server (waitress) unless `DEBUG=1`.
16. Requests are logged as method, path, status, duration.
17. Static assets are revalidated (`Cache-Control: no-cache`).
18. A corrupt `settings.json` never blocks login; a corrupt `users.json` fails
    closed.

## Non-goals

- Editing or deleting apps at runtime; no plugin installer.
- Multi-user accounts, roles, sharing, or remote access hardening beyond the
  existing session model.
- Per-app theming, custom CSS, or a dashboard builder.
- Mobile-first layout.
- Database server, ORM, bundler, CDN, or JS framework.
- Search inside app content.

## Acceptance criteria

| # | Criterion | Check |
| --- | --- | --- |
| AC1 | Fresh install opens `/setup`; after submit `/` loads | test + curl |
| AC2 | Wrong password keeps you out; correct password signs in | test + curl |
| AC3 | `/` lists every registry app with icon and link | test |
| AC4 | Digits 1–9 open the matching app card | manual |
| AC5 | `Ctrl`/`Cmd`+`K` opens the palette and filters apps | manual |
| AC6 | `/api/apps` returns the registry; unauthenticated is JSON 401 | test |
| AC7 | `/healthz` returns `status`, `version`, `apps`, `data_writable` without the data path | test |
| AC8 | Export returns the full settings document; import restores it | test |
| AC9 | Import rejects a wrong version and an unknown app slug with 400 | test |
| AC10 | Every app page contains one logout button, one status region, and the palette | test |
| AC11 | A missing tool file reports "Could not load <rel>" in the status line | test |
| AC12 | `..`, dotfiles, and escaping symlinks never serve bytes | test |
| AC13 | The tool iframe has no `allow-same-origin` | test |
| AC14 | `./start.sh` serves through waitress; `DEBUG=1` uses the dev server | manual |
| AC15 | Static responses carry `Cache-Control: no-cache` | test |

## Decisions

- **Shell first.** The repeated app chrome was the main source of drift; it is
  now one template and one module.
- **Palette over menus.** With few apps, a filterable palette is faster than
  navigation and scales as apps grow.
- **Export/import over a database.** One JSON file is enough for a single-user
  tool and keeps the backup story obvious.
- **Waitress over gunicorn.** Pure Python, no build step, one process is enough.
- **No app health probes.** An app that fails to import breaks startup loudly;
  per-app health would be false precision.
