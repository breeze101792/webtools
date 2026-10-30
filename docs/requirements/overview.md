# Product definition

## Goal

A portal that hosts small web tools on one machine: one login, one home page
listing every installed app, and each app on its own page.

The first app is the **HTML Renderer**: point it at a folder, list the HTML
files under it, open one. More apps are added later without touching the portal
shell.

## User

One person (the machine's owner), sitting at the machine or on its LAN. No
sharing, no teams, no accounts for others.

## Scope — MVP

Portal:

1. First run creates the single account; later runs ask for it.
2. `/` is a home page listing every registered app with its name and
   description, each linking to its page.
3. Adding an app means adding a package under `backend/apps/`, a template, a JS
   module, and one entry in the registry. No change to the portal shell.
4. Logout returns to `/login`.

HTML Renderer (`/apps/html-render`):

5. Type an absolute folder path and press Scan.
6. See every `.html`/`.htm` file under that folder, recursively, as relative
   paths.
7. Click one; it renders on the right.
8. The folder and the last opened tool come back after a restart.
9. A bad path, a deleted file, or an expired session produces a readable
   message, never a blank page or an HTML error dump.

## Non-goals

- Editing, creating, or deleting apps or tools.
- Hosting tools or apps for other people.
- Installing apps at runtime, plugins, or a marketplace.
- Running a server per app, or any process management.
- Search across apps, tags, favourites, or metadata.
- Mobile-first layout.

## Acceptance criteria

| # | Criterion | Check |
| --- | --- | --- |
| AC1 | A fresh install lands on `/setup`; after submitting, `/` loads | test + curl |
| AC2 | A second visit lands on `/login`; wrong password keeps you out | test + curl |
| AC3 | `/` lists every registry entry, and `GET /apps/<slug>` exists for each | test |
| AC4 | The home page and each app page carry the portal CSP and no inline script | test |
| AC5 | Scanning a folder of nested `.html` files lists them by relative path, sorted, without dotfiles or non-HTML files | test |
| AC6 | A bad folder path shows an inline error and leaves the previous list intact | test |
| AC7 | Selecting a tool renders it from `/apps/html-render/tool/<root_token>/<rel>` with its relative CSS/JS/images | test + manual |
| AC8 | A missing tool file shows "Could not load <rel>" in the status line | test |
| AC9 | Restart restores the last folder and tool; a deleted tool clears the selection with a notice | test |
| AC10 | An unauthenticated call under any app's `/api/` returns `{ok:false}` with 401, never HTML | test |
| AC11 | `..`, dotfiles, and symlinks leaving the tool folder never serve bytes | test |
| AC12 | A tool cannot read the portal session: no `allow-same-origin` | test |

## Open questions

None. Strict sandbox confirmed by the user: tools are self-contained.
