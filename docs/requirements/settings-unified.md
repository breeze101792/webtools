# Unified Settings — product and functional specification

> **Update — split into two subpages.** The single long `/settings` page was
> rejected. Settings is now a shared shell with two subpages:
>
> | URL | Content |
> | --- | --- |
> | `/settings` | **302 redirect** to `/settings/general` after the auth checks. |
> | `/settings/general` | Portal title, Data, and About. The default Settings page. |
> | `/settings/apps` | Apps & groups: the Groups panel and the Apps panel. |
> | `/settings/groups` | **302 redirect** to `/settings/apps` after the auth checks. |
>
> Both subpages share one shell: the standard bar, then a secondary tab nav with
> `General` → `/settings/general` and `Apps & groups` → `/settings/apps`. The
> current tab carries `aria-current="page"`. There is no in-page anchor nav and
> no hash links.
>
> The save model (§6), copy deck (§8), states (§7), and accessibility section
> (§9) still apply. Read "one page" as "the Settings shell" and scope each
> section to the subpage that contains it. §4.2 replaces the in-page section-nav
> spec.

Status: ready for design and implementation.
Supersedes: the two-page split in `docs/ui/settings-redesign.md` (`/settings` hub
plus the old `/settings/groups` subpage). This document also supersedes its own
earlier one-page form.
Related: `docs/ui/settings-unified.md`, `docs/design/settings-unified.html`,
`docs/contracts/api.md`, `docs/ui/pages.md`, `docs/ui/components.md`,
`docs/ui/tokens.md`, `docs/requirements/overview.md`.

This document defines what the page does. It does not choose visual styling,
component internals, or file structure beyond the behavior the implementer must
preserve.

---

## 1. Goal

Replace the Settings hub, the old separate **Apps & groups** subpage, and the
single long Settings page with a shared Settings shell and two subpages. The
**General** subpage holds the portal title, data backup, and About. The **Apps &
groups** subpage holds full app and group management. A user must be able to
reach either task directly and must never be unsure whether a change saved.

The Settings surface must be production ready for the existing single-user
portal:

- one shared shell and two clear subpages;
- no dead ends: every failure has readable copy and a recovery action;
- two save models that are visibly different and locally explained;
- keyboard operation for every action;
- the existing API, validation rules, and data model unchanged.

---

## 2. Users and jobs

One user: the machine's owner, technical, usually at a desk, expects the
keyboard to work. No teams, roles, or multi-tenant behavior.

Jobs, in the order they matter on this page:

1. **Organise apps.** Create, rename, reorder, and delete groups; move apps
   between groups and reorder them inside a group.
2. **Change the portal title.** A deliberate one-field edit.
3. **Back up or restore settings.** Export before an upgrade; import to restore.
4. **Check the running version, app count, and data directory.** Read-only.

The page is not a dashboard. It is a management surface.

---

## 3. Scope

### In scope

- A shared Settings shell and two subpages:
  `/settings/general` with Portal title, Data, and About;
  `/settings/apps` with Apps & groups.
- A secondary tab nav in the shell, with the current tab marked
  `aria-current="page"`.
- Full Groups and Apps panels on `/settings/apps`.
- Explicit save for the title; autosave for the layout.
- Loading, load-error, empty, limit, saving, save-error, validation, import, and
  session-expiry states.
- Keyboard, focus, live-region, and target-size behavior.
- The `/settings` and `/settings/groups` compatibility redirects.
- Removal of the old hub summary card, subpage link, old template, and old page
  module entries.

### Not in scope

See §13. In short: no new endpoint, no layout API change, no merge/conflict
resolution, no undo, no drag reorder on Settings, no visual redesign of other
pages.

---

## 4. Information architecture

### 4.1 URL map

| URL | Behavior |
| --- | --- |
| `/settings` | **302 redirect** to `/settings/general` after the auth checks. |
| `/settings/general` | Portal title, Data, and About. The default Settings page. |
| `/settings/apps` | Apps & groups: Groups panel and Apps panel. |
| `/settings/groups` | **302 redirect** to `/settings/apps` after the auth checks. |

Auth behavior on every Settings route, checked before anything renders or
redirects:

1. Portal not configured → 302 `/setup`.
2. Not signed in → 302 `/login`.
3. Signed in → render the subpage, or redirect the alias.

`/settings/groups` never returns HTML and never renders the old page. It remains
permanently as a deep-link alias so old bookmarks keep working. `/settings`
remains the user-menu destination and redirects to the General subpage.

### 4.2 Secondary navigation

Both subpages render one shared shell: the standard bar, then one secondary
`<nav>` labelled **Settings pages**, then `main.settings`. The nav contains two
tab links:

1. **General** → `/settings/general`
2. **Apps & groups** → `/settings/apps`

The link for the current subpage carries `aria-current="page"` and a visible
active style (`--accent-soft` background, `--accent` text). The nav wraps at
narrow widths and never causes horizontal page overflow. There is no in-page
anchor nav, no sticky in-page nav, no scrollspy, and no hash links.

### 4.3 Subpage order and why

**General** holds, in order:

1. **Portal title** — identity, short, the only explicit-save form.
2. **Data** — backup and restore; infrequent and consequential.
3. **About** — read-only facts.

**Apps & groups** holds the page's main editing task: the Groups and Apps panels,
with the autosave chip in the section head.

Separating the two tasks keeps the long app-management surface on its own page
without making the title and backup tasks harder to reach. The tab nav makes the
other subpage one click away.

## 5. Page structure and content

### 5.1 Shell

Both subpages use the same standard signed-in shell:

- header bar: back link to `/`, `h1` **Settings**, `grow`, command-palette button,
  user menu;
- one secondary nav band directly under the bar, outside `main.settings`, with
  **General** and **Apps & groups** tabs;
- one `main.settings` content region holding the subpage content;
- the global `#status` line at the bottom, outside `main`, so it stays visible
  while the content scrolls;
- no standalone logout button; logout stays in the user menu;
- document title: `Settings — {brand}`.

The back link's accessible name is **Back to all apps**. The palette button's
accessible name is **Open the command palette**.

### 5.2 Content width and layout

- One column at every width. The old 2×2 card grid is removed.
- Content maximum width: **960px**, centered.
- Page padding: `var(--space-4)` (16px) below 720px; `calc(var(--space-4) * 2)`
  (32px) at ≥720px.
- No horizontal scrolling at 320px.
- Sections are separated by `var(--space-4)` or more. Each section has an `h2`;
  the shell has the only `h1`.
- On **General**, Portal title, Data, and About each use one surface card.
- On **Apps & groups**, the section is a heading plus a lede plus two stacked
  surface panels (Groups, Apps). Do not nest cards.
- The 720px breakpoint is the existing Settings breakpoint in `app.css`; 560px
  is the existing row-wrap breakpoint. The 960px content width and 44px target
  size are the project layout and accessibility requirements.
- Primary actions are scoped per section: **Save title** is the Portal title
  primary. In Apps & groups, **New group** or the empty-state **Create a
  group** is the primary; those two are never visible at the same time. Data
  actions are neutral.

### 5.3 Structure

General:

```
┌ bar ───────────────────────────────────────────────────────────────┐
│ ←  Settings                                  [Ctrl K]  [user ▾]     │
├ subnav ────────────────────────────────────────────────────────────┤
│ [General] [Apps & groups]                                           │
├ main.settings (max 960) ───────────────────────────────────────────┤
│ PORTAL TITLE (h2, #portal-heading)                                 │
│ ┌ card ───────────────────────────────────────────────────────────┐ │
│ │ Top-bar title                                                   │ │
│ │ [ input                                                       ] │ │
│ │ Shown in the top bar and in every page title.   Unsaved changes │ │
│ │ [Save title]                                                    │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                    │
│ DATA (h2, #data-heading)                                           │
│ ┌ card ───────────────────────────────────────────────────────────┐ │
│ │ One JSON file holds every app's settings…                       │ │
│ │ [Export settings]  [Import settings]                            │ │
│ │ Import replaces all settings. There is no merge.                │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│                                                                    │
│ ABOUT (h2, #about-heading)                                         │
│ ┌ card ───────────────────────────────────────────────────────────┐ │
│ │ Version  0.2.0   Apps  3   Data directory  /…/data              │ │
│ └─────────────────────────────────────────────────────────────────┘ │
├ status ─────────────────────────────────────────────────────────────┤
│ (only when there is something to say)                              │
└────────────────────────────────────────────────────────────────────┘
```

Apps & groups:

```
┌ bar ───────────────────────────────────────────────────────────────┐
│ ←  Settings                                  [Ctrl K]  [user ▾]     │
├ subnav ────────────────────────────────────────────────────────────┤
│ [General] [Apps & groups]                                           │
├ main.settings (max 960) ───────────────────────────────────────────┤
│ APPS & GROUPS (h2, #apps-groups-heading)         ● All changes saved│
│ Groups organise the home page. Deleting a group moves its apps to   │
│ Ungrouped — apps are never deleted. Changes save automatically.     │
│ ┌ Groups panel ───────────────────────────────────────────────────┐ │
│ │ GROUPS (h3)          4 of 12                        [New group] │ │
│ │ Daily            2 apps           ↑ ↓   Rename   Delete         │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│ ┌ Apps panel ─────────────────────────────────────────────────────┐ │
│ │ APPS (h3)                                                       │ │
│ │ DAILY                                              2            │ │
│ │ HTML Renderer   Daily           ↑ ↓   [Daily          ▾]        │ │
│ │ UNGROUPED                                          1            │ │
│ │ Host Info       Ungrouped       ↑ ↓   [Ungrouped      ▾]        │ │
│ └─────────────────────────────────────────────────────────────────┘ │
├ status ─────────────────────────────────────────────────────────────┤
└────────────────────────────────────────────────────────────────────┘
```

### 5.4 Portal title section

- Section `h2` **Portal title**, id `portal-heading`. The section element is
  `#portal` and is labelled by that heading.
- One form:
  - visible label **Top-bar title**;
  - text input, `maxlength` = `MAX_BRAND_LEN` (40, `backend/config.py`), value =
    the stored title, `required`;
  - helper **Shown in the top bar and in every page title.**;
  - inline state line (see §6.2);
  - inline error line (`role="alert"`);
  - submit button **Save title**.
- Enter submits. The Save button is disabled while the input equals the last
  saved title, and while a save is in flight.
- The form has `novalidate` so the page's inline messages, not a browser bubble,
  are the validation surface. The input may keep `required` for semantics.
- The section's state line and error share the input's `aria-describedby` with
  the helper. `aria-invalid` is set only when the current error is present.

### 5.5 Apps & groups section

- Section `h2` **Apps & groups**, id `apps-groups-heading`. The section element
  is `#apps` and is labelled by that heading.
- The section header row also holds the one autosave chip (see §6.3). The chip
  belongs to the section, not to the Groups card, because both Groups and Apps
  changes write the same layout.
- One lede:
  **Groups organise the home page. Deleting a group moves its apps to
  Ungrouped — apps are never deleted. Changes save automatically.**
- One state container renders exactly one of: loading, load error, ready.
  - **Loading:** skeleton rows and a visually hidden `role="status"` text
    **Loading apps and groups…**. The chip is hidden. No New group button.
  - **Load error:** one `role="alert"` block with the load-error copy and one
    **Retry** button. Retry repeats both GET requests. No partial panels.
  - **Ready:** two stacked cards, Groups and Apps.
- **Groups card**
  - head: `h3` **Groups** (id `groups-heading`), count text **{n} of 12**
    (`MAX_LAYOUT_GROUPS` = 12, `backend/config.py`), and **New group**.
  - body: the group list, or the zero-group empty block, plus the 12-group limit
    line when the limit is reached.
  - each group row: name, app count, up/down, **Rename**, **Delete**; an inline
    rename input replaces the name during rename; a row-level error paragraph is
    unhidden only on a validation failure.
  - deleting a group is immediate and never deletes an app.
- **Apps card**
  - head: `h3` **Apps** (id `apps-heading`).
  - body: sections in layout order — one per group, then **Ungrouped**. Each
    section has an `h4` name and a count. Empty groups still render their section
    head with a count of 0 and no rows. Each app row shows icon, name, current
    group, description, up/down, and a group `<select>` containing every group
    plus Ungrouped.
  - the select is disabled when there are no groups.
- The old page note **Ungrouped: … · Changes save automatically.** is removed;
  the lede and chip carry that information.
- The old hub summary card and **Manage apps & groups →** link are removed.

### 5.6 Data section

- Section `h2` **Data**, id `data-heading`. The section element is `#data`
  and is labelled by that heading.
- One card containing:
  - the sentence
    **One JSON file holds every app's settings. Export it before an upgrade;
    import it to restore.**;
  - **Export settings** button;
  - **Import settings** label wrapping a visually hidden file input with
    `accept="application/json,.json"`;
  - helper **Import replaces all settings. There is no merge.**
- Export downloads `webtools-settings.json`.
- Import replaces the whole settings document. It does not merge.
- All results appear in the global status line (see §6.4).

### 5.7 About section

- Section `h2` **About**, id `about-heading`. The section element is `#about`
  and is labelled by that heading.
- One card containing a definition list:
  - **Version** → `APP_VERSION`;
  - **Apps** → the registry app count;
  - **Data directory** → the absolute data directory path.
- No controls. The data-directory value wraps anywhere.

### 5.8 Global status line

The existing `#status` element remains at the bottom of the page, outside
`main`. It is `role="status"`, `aria-live="polite"`, hidden while empty, and
uses the error tone for errors. It is the always-visible announcement channel
for action receipts and Data results. See §6 and §9 for the division of
responsibility between it and the autosave chip.

---

## 6. Save model

### 6.1 The rule

**Every save reports in the section that caused it, using the control the user
just used.**

| Section | Model | Trigger | Feedback location |
| --- | --- | --- | --- |
| Portal title | Explicit save | **Save title** or Enter | State line beside the input/button, inline error under the input |
| Apps & groups | Autosave | Any create, rename, reorder, delete, or app move | One chip in the Apps & groups section header |
| Data | Explicit action | Export or Import | Global status line |

Consequences, stated so they are not left to interpretation:

- The title never autosaves. Typing does not issue a request.
- The layout never has a Save button. Group and app changes save immediately.
- A layout change never marks the title dirty; a title edit never changes the
  layout.
- The title state line and the layout chip are never shared. A user looking at
  one section never has to guess whether the other section saved.

### 6.2 Portal title

The title form compares the input with the last saved title.

| State | Trigger | Visible state copy | Button |
| --- | --- | --- | --- |
| Pristine | Input equals saved title | empty | disabled |
| Dirty | Input differs | `Unsaved changes` | enabled |
| Saving | PUT in flight | `Saving…` | disabled, `aria-busy="true"` |
| Saved | PUT 200 | `Title saved.` | disabled |
| Failed | PUT rejected | `Not saved.` | enabled |

- On submit, trim the value and validate locally:
  - empty after trim → **Enter a title.**, no request;
  - longer than `MAX_BRAND_LEN` (40) → **Use 40 characters or fewer.**, no
    request;
  - contains `U+0000`–`U+001F` or `U+007F` → **Use plain text only.**, no
    request.
- A valid submit sends `PUT /api/settings/portal` with `{"title": "<trimmed>"}`
  only. It must not send `layout`.
- On success, adopt `portal.title` only. Update every `[data-brand]` node and
  `document.title`. Replace the input value with the canonical title only when
  the input still holds the submitted text; if the user typed again while the
  PUT was in flight, keep the newer text, show `Unsaved changes`, and leave Save
  enabled. Do not touch the loaded layout.
- On failure, show the API error in the inline error line, set `aria-invalid`,
  keep the previous brand and document title, and leave the typed value in the
  input so the user can correct it.
- Editing the input clears the inline error, removes `aria-invalid`, and returns
  the state line to `Unsaved changes`, or to empty when the value equals the
  saved title.
- The section state line is `role="status" aria-live="polite"`; the error line is
  `role="alert"`.

### 6.3 Apps & groups autosave

The Groups and Apps panels share one optimistic, single-flight queue.

1. A mutation produces a new layout from the current one.
2. Render it immediately.
3. If no PUT is in flight, send `PUT /api/settings/portal` with
   `{"layout": { …whole document… }}` only. It must not send `title`.
4. While one PUT is in flight, keep at most one pending layout: the newest one.
   Do not queue intermediate layouts.
5. On success, adopt the canonical `portal.layout` from the response as the
   confirmed state. If there is no newer pending layout, render the canonical
   state. Do not touch the title input or `[data-brand]` nodes.
6. On failure, discard the pending change, restore the last confirmed layout,
   re-render, and set the chip to the error state. Do not retry automatically;
   the next user change starts a new PUT.
7. On `pagehide`, if a layout is pending, send one keepalive PUT with the newest
   layout. If nothing is pending, send nothing.
8. A mutation that produces no change (same name, same position, same group)
   sends no PUT.

The chip is the visual save state for the whole section:

| `data-state` | Text | Dot |
| --- | --- | --- |
| `saved` | `All changes saved` | `--success` |
| `saving` | `Saving…` | `--text-muted` |
| `error` | `Could not save — change undone.` | `--danger` |

The chip is hidden during loading and load error. It is not a live region; the
announcement behavior is in §9.

### 6.4 Data operations

- Export sends exactly one `GET /api/settings/export` and downloads the returned
  document as `webtools-settings.json`. Export reads the saved server document;
  an unsaved title in the input is not included. Do not auto-save the title
  first. The title's `Unsaved changes` state is the warning.
- Import reads the chosen file, parses it as JSON, and sends exactly one
  `POST /api/settings/import` with `{"settings": <parsed document>}`. It sends
  nothing if the file is not valid JSON.
- Import is exclusive because it replaces every setting:
  - It lives on General, so it waits until the title save is idle. The layout
    queue runs on the Apps subpage and is not in flight while General is open;
    a `pagehide` keepalive PUT from leaving Apps can still land after the
    import, and last-write-wins applies (see §6.6).
  - The wait is bounded at 5 seconds. If the title save is still in flight, the
    import stops, the file input resets, and the status line reads
    **Wait for the current change to finish.**
  - While it is in flight, the title Save button, Export, and Import are
    disabled.
  - Export and Import are disabled while the title save is in flight, so the
    exported or imported document cannot race a stale write.
- On import success, navigate to `/settings/general?imported=1`. The page loads
  fresh from the server, shows **Settings imported.** in the global status line,
  then removes the query string with `history.replaceState` so a reload does not
  repeat the message. The reload guarantees the title, groups, apps, and About
  values all reflect the imported document.
- On import failure, stay on the page, show the reason in the global status
  line, leave the current state unchanged, and reset the file input so the same
  file can be chosen again.

### 6.5 Titles and layouts are independent writes

`PUT /api/settings/portal` accepts any non-empty subset of `title` and `layout`
and returns both in `portal`. The client must use only the key it wrote:

- The title handler reads `portal.title` and ignores `portal.layout`.
- The layout handler reads `portal.layout` and ignores `portal.title`.

This allows a title save and a layout save to overlap without one overwriting
the other's local state. The server serializes the writes.

The initial `GET /api/settings/portal` supplies the layout only; it does not
rewrite the server-rendered title input. The title form changes only on its own
save or a full page reload.

### 6.6 Concurrent edits and last-write-wins

This portal is single-user, so conflict resolution is explicitly last-write-wins.

- Two tabs editing the layout: the last `PUT` wins. There is no merge, no
  conflict dialog, and no cross-tab sync. A tab keeps its loaded layout until it
  saves; its next save writes its whole layout over the other tab's.
- Two tabs editing the title: the last `PUT` wins.
- A title write and a layout write do not overwrite each other's server key.
- A client-side 400 caused by another tab (for example, the 12-group limit was
  reached elsewhere) follows the normal autosave failure path: rollback to the
  last confirmed layout and the chip error. This is accepted; do not add
  retry-on-conflict.

---

## 7. States and edge cases

### 7.1 Page and title

| State | Trigger | Behavior |
| --- | --- | --- |
| Initial General | `GET /settings/general` | Header, subnav, Portal title, Data, and About render server-side. Title is pristine. |
| Initial Apps & groups | `GET /settings/apps` | Header and subnav render server-side. Apps & groups starts in loading. |
| Title editing | Keystroke | State line `Unsaved changes`; Save enabled; zero requests. |
| Title saving | Submit | Save disabled and `aria-busy`; state `Saving…`. |
| Title saved | 200 | State `Title saved.`; input/brand/document title canonical; Save disabled. |
| Title validation | Submit invalid | Inline error, state `Not saved.`, no request, focus stays in the input. |
| Title rejected | 400 | Inline error with the server message, state `Not saved.`, previous brand unchanged, input keeps the typed value. |
| Title network failure | Fetch rejects | Inline error `Cannot reach the portal`, state `Not saved.`, Save re-enabled. |

### 7.2 Apps & groups load

| State | Trigger | Behavior |
| --- | --- | --- |
| Loading | Initial load or Retry | Skeleton rows in the section; visually hidden `Loading apps and groups…`; `aria-busy="true"`; chip hidden; no New group. Both GETs run in parallel. |
| Load error | Either GET rejects | One `role="alert"` block with the exact title/body and one Retry. No Groups or Apps panel. A Retry runs both GETs again. On repeated failure, focus returns to Retry. |
| Ready | Both GETs succeed | Groups and Apps panels, chip `All changes saved`, count `n of 12`, New group enabled below the limit. After a Retry success, focus goes to New group when it is enabled, to the empty-state `Create a group` when there are zero groups, or to the Groups heading when the 12-group limit disables New group. |
| Empty registry | `apps.length === 0` | Apps panel shows the empty-registry copy. Groups still render. No exception. New group is allowed below the limit. |
| Zero groups | `groups.length === 0` | Groups panel shows the empty block and CTA; the toolbar New group is hidden; Apps lists every app under Ungrouped; every group select is disabled and contains only Ungrouped. |
| At the limit | `groups.length === MAX_LAYOUT_GROUPS` | Count `12 of 12`; New group disabled with `aria-describedby` pointing at the limit line; limit line shown. Rows remain fully operable. |

### 7.3 Apps & groups mutations

| State | Trigger | Behavior |
| --- | --- | --- |
| Saving | A mutation queues a PUT | Chip `Saving…`; controls stay usable; further changes coalesce. |
| Save success | PUT 200 | Chip `All changes saved`; canonical layout adopted; `pagehide` has nothing pending. |
| Save failure | PUT rejects | Chip error; confirmed layout restored; focus returns to the same action on the restored row (Delete, Rename, the same up/down, or the select). For a failed create, focus New group or the empty-state CTA. If no equivalent exists, focus the Apps & groups heading. The global status shows the save-failure sentence. |
| Reorder boundary | Up on first / Down on last | Control is a real `disabled` button; no request; no focus loss. |
| Rename validation | Commit invalid | Input stays open, `aria-invalid="true"`, row error shown, no PUT. |
| Rename cancel | Escape | Original name restored, no PUT, focus returns to Rename. |
| Delete | Delete pressed | No dialog. Group removed, apps appended to Ungrouped in their current order, one PUT, status receipt, focus to the next row's Delete, else the previous row's Delete, else the empty-state `Create a group` CTA when zero groups remain. |
| Move app | Up/down or select | One PUT; app stays inside its section for up/down, or is appended to the target section for the select. Focus returns to the same control, else the select. |
| No-op | Same name/position/group | No PUT. |

### 7.4 Data, import, and session

| State | Trigger | Behavior |
| --- | --- | --- |
| Exporting | Export clicked | Export and Import disabled; status `Exporting…`; on success `Settings exported.`; on failure the API/network error. |
| Importing | Valid file chosen | Title Save, New group, all layout controls, Export, and Import disabled; status `Importing…`; on success navigate to `/settings/general?imported=1`; on failure the reason and the page state unchanged. |
| Import file not JSON | Parse error | No POST; status `That file is not valid JSON.`; input reset. |
| Import file unreadable | Read error | No POST; status `Could not read that file.`; input reset. |
| Import rejected | Server 400 | Status shows the server message; no reload; page state unchanged; input reset. |
| Import blocked | Title save still in flight after 5 s | No POST; status `Wait for the current change to finish.`; input reset. |
| Import success after reload | `?imported=1` | Status `Settings imported.`; query string removed. |
| Session expiry | Any settings API returns 401 | The shared request helper navigates to `/login`. No error state is rendered and no retry loop starts. |
| Pending save on unload | `pagehide` with a pending layout | One keepalive PUT with the newest layout. No pending layout sends nothing. |

---

## 8. Copy deck

Limits used in copy come from configuration, not from new literals:
`MAX_LAYOUT_GROUPS` = 12 and `MAX_BRAND_LEN` / `MAX_GROUP_NAME_LEN` = 40 in
`backend/config.py`. The client mirrors the group limits in
`frontend/static/js/home/layout.js`.

### 8.1 Page and navigation

| Element | Copy |
| --- | --- |
| Document title | `Settings — {brand}` |
| `h1` | `Settings` |
| Back link accessible name | `Back to all apps` |
| Palette accessible name | `Open the command palette` |
| Secondary nav label | `Settings pages` |
| Nav links | `General`, `Apps & groups` |
| Section headings (`h2`) | General: `Portal title`, `Data`, `About`. Apps & groups: `Apps & groups`. |

### 8.2 Portal title

| Element | Copy |
| --- | --- |
| Label | `Top-bar title` |
| Helper | `Shown in the top bar and in every page title.` |
| Dirty state | `Unsaved changes` |
| Saving state | `Saving…` |
| Saved state | `Title saved.` |
| Error state | `Not saved.` |
| Button | `Save title` |
| Validation: empty | `Enter a title.` |
| Validation: too long | `Use 40 characters or fewer.` |
| Validation: control characters | `Use plain text only.` |
| Server rejection | The server message, for example `Title must be 1-40 characters` |
| Network failure | `Cannot reach the portal` |

### 8.3 Apps & groups — section and panels

| Element | Copy |
| --- | --- |
| Section `h2` | `Apps & groups` |
| Lede | `Groups organise the home page. Deleting a group moves its apps to Ungrouped — apps are never deleted. Changes save automatically.` |
| Save chip: saved | `All changes saved` |
| Save chip: saving | `Saving…` |
| Save chip: error | `Could not save — change undone.` |
| Loading (visually hidden status) | `Loading apps and groups…` |
| Load error title | `Could not load apps and groups.` |
| Load error body | `The portal did not return its app list or layout.` |
| Retry button | `Retry` |
| Save failure status line | `Could not save. Your change was undone.` |

### 8.4 Groups

| Element | Copy |
| --- | --- |
| Panel `h3` | `Groups` |
| Count | `{n} of 12` |
| New group button | `New group` |
| Default new group name | `Group {n}` from `lowestFreeGroupName` |
| Empty title | `No groups yet` |
| Empty body | `Apps appear in one grid on Home until you create a group.` |
| Empty CTA | `Create a group` |
| Row count, zero | `0 apps` |
| Row count, one | `1 app` |
| Row count, many | `{n} apps` |
| Up/down accessible names | `Move group {name} up` / `Move group {name} down` |
| Rename button | `Rename` |
| Rename accessible name | `Rename group {name}` |
| Delete button | `Delete` |
| Delete accessible name | `Delete group {name}` |
| Rename input accessible name | `Group name` |
| Limit line | `You've reached the 12-group limit. Delete a group to add another.` |
| Validation: empty | `Give the group a name.` |
| Validation: too long | `Use 40 characters or fewer.` |
| Validation: control characters | `Use plain text only.` |
| Validation: reserved | `'Ungrouped' is reserved for the default section.` |
| Validation: duplicate | `Another group is already named '{name}'.` |

### 8.5 Apps

| Element | Copy |
| --- | --- |
| Panel `h3` | `Apps` |
| App section heading (`h4`) | The group name, or `Ungrouped` |
| Current group label | The group name, or `Ungrouped` |
| Empty title | `No apps are registered.` |
| Empty body | `Add an app to the portal registry to see it here.` |
| Up/down accessible names | `Move {app} up` / `Move {app} down` |
| Group select accessible name | `Group for {app}` |
| Ungrouped option | `Ungrouped` |

### 8.6 Action receipts (global status line)

| Action | Copy |
| --- | --- |
| Create | `Group '{name}' created.` |
| Rename | `Group renamed to '{name}'.` |
| Delete with apps | `Group '{name}' deleted — {n} apps moved to Ungrouped.` |
| Delete with one app | `Group '{name}' deleted — 1 app moved to Ungrouped.` |
| Delete empty | `Group '{name}' deleted.` |
| Group move up/down | `Group '{name}' moved up.` / `Group '{name}' moved down.` |
| App move up/down | `{app} moved up.` / `{app} moved down.` |
| App move to group | `Moved {app} to '{name}'.` |
| App move to Ungrouped | `Moved {app} to Ungrouped.` |

### 8.7 Data

| Element | Copy |
| --- | --- |
| Section `h2` | `Data` |
| Body | `One JSON file holds every app's settings. Export it before an upgrade; import it to restore.` |
| Export button | `Export settings` |
| Import label | `Import settings` |
| Helper | `Import replaces all settings. There is no merge.` |
| Exporting | `Exporting…` |
| Importing | `Importing…` |
| Import blocked by an unfinished save | `Wait for the current change to finish.` |
| Export success | `Settings exported.` |
| Import success after reload | `Settings imported.` |
| Invalid JSON | `That file is not valid JSON.` |
| File read failure | `Could not read that file.` |
| Server/network failure | The API or network message |

### 8.8 About

| Element | Copy |
| --- | --- |
| Section `h2` | `About` |
| Labels | `Version`, `Apps`, `Data directory` |

### 8.9 Copy removed

- `Manage apps & groups` and the arrow link to `/settings/groups`.
- The hub summary `{n} groups · {m} apps` and its empty/limit variants.
- The note `Ungrouped: {n} apps · Changes save automatically.`
- The old subpage title `Apps & groups` used as a page heading.

The empty-state `No groups yet` remains, but only inside the Groups panel.

---

## 9. Accessibility

### 9.1 Headings and landmarks

- Exactly one `h1`: **Settings**, in the header, on both subpages.
- General has three `h2` section headings: **Portal title**, **Data**,
  **About**. Apps & groups has one `h2`: **Apps & groups**.
- Two `h3` panel headings inside Apps & groups: **Groups**, **Apps**.
- One `h4` per app section inside the Apps panel: the group name, or
  **Ungrouped**. No heading level is skipped.
- Landmarks: `header`, one `nav` (Settings pages), one `main`, and the
  sections labelled by their headings. The global status is a polite status
  region.

### 9.2 Focus order

DOM order is the focus order:

1. Back link.
2. Command-palette button.
3. User menu.
4. The two subpage tabs: **General**, **Apps & groups**.
5. On **General**: portal title input, **Save title**, **Export settings**,
   **Import settings**. The About section has no controls.
6. On **Apps & groups**: **New group** (or the empty-state **Create a group**
   when the toolbar action is hidden), each group row (up, down, **Rename**,
   **Delete**), then each app row (up, down, group select).
7. Global status (not focusable).

The autosave chip and the About section are not focusable. The tab bar must not
trap focus or obscure the focused control.

### 9.3 Keyboard operation

| Key | Where | Action |
| --- | --- | --- |
| `Tab` / `Shift+Tab` | Page | Move through the order above. |
| `Enter` / `Space` | Buttons | Activate. |
| `Enter` | Title input | Submit the title form. |
| `Enter` | Group rename input | Commit the rename; focus the row's **Rename** button. |
| `Escape` | Group rename input | Cancel the rename, restore the name, and focus **Rename**. |
| `Tab` | Group rename input | Commits on blur; focus continues to the next control. |
| Arrow keys, `Home`, `End`, type-ahead | App group select | Native select behavior. |
| `Enter` | Tab-nav link | Open the other Settings subpage. |

Group reorder and app moves must be fully operable with **buttons**, never with
drag only. Up/down controls are native buttons; they stay focused on the moved
row after activation. At a boundary they are real `disabled` buttons. When the
focused control becomes disabled after a move, focus moves to the row's
**Rename** button for groups, or to the group select for apps. When the select is
unavailable (zero groups), focus moves to the row itself or the other move
button.

### 9.4 Announcements and live regions

There are three feedback channels, with no duplicate announcements:

1. **Global `#status`** — polite live region, always visible at the bottom.
   Announces action receipts (create, rename, delete, reorder, app move), save
   failures, and Data export/import results. It is overwritten by a failure so a
   stale receipt is not left claiming success.
2. **Apps & groups save live region** — a visually hidden `role="status"`,
   `aria-live="polite"`, `aria-atomic="true"` element used only for successful
   autosave completion: `All changes saved.` after the queue drains. It does not
   announce `Saving…`, does not announce failures (the global status does), and
   does not announce the initial load. The initial loaded state sets the visible
   chip to `All changes saved` silently. Clear the announcer when a new save
   starts so the repeated sentence is announced again.
3. **Title state line** — `role="status"`, `aria-live="polite"` for
   `Unsaved changes`, `Saving…`, `Title saved.`, and `Not saved.`. The title
   error line is `role="alert"` and is announced once.

The visible save chip is **not** a live region; it mirrors the state visually.
The load-error block is `role="alert"`. Row validation errors are `role="alert"`.

On a save failure after a delete, the deletion receipt in the global status is
replaced by the failure sentence, so a screen-reader user is not told the delete
succeeded when it was rolled back.

### 9.5 Target size

Every interactive target on the Settings subpages has a minimum **44×44 CSS px** hit area:

- back link, palette button, user-menu button;
- the two subpage tabs;
- title input, Save title;
- New group / Create a group;
- group up/down, Rename, Delete;
- group rename input;
- app up/down, group select;
- Export and Import.

The visible icon or border may be smaller than 44px; padding or a pseudo-element
supplies the hit area. Do not shrink the hit area on narrow screens. This is a
project accessibility requirement independent of the token set.

### 9.6 Contrast, motion, and zoom

- Use only the existing tokens. Saved chip uses `--success`; error chip and
  danger text use `--danger`; muted text uses `--text-muted`; focus uses
  `--focus-ring`.
- No new animation. Reduced motion behavior is unchanged.
- Text zoom and 320px width must not clip controls: rows wrap, group names
  ellipsize, app names and data-directory values wrap anywhere, and the nav
  wraps.
- No inline `<script>` or `style=` attributes; the existing CSP is unchanged.

---

## 10. API impact

### 10.1 No endpoint changes

No new backend endpoint is required. The page reuses:

| Endpoint | Use |
| --- | --- |
| `GET /api/settings/portal` | Load the canonical title and layout for the page. |
| `PUT /api/settings/portal` | Save the title alone, or save the whole layout alone. |
| `GET /api/apps` | Load the app registry for names, icons, descriptions, and order. |
| `GET /api/settings/export` | Export. |
| `POST /api/settings/import` | Import. |

Request and response shapes, validation rules, status codes, and auth behavior
are unchanged. In particular:

- A title save sends `{"title": …}` only.
- A layout save sends `{"layout": …}` only.
- The response `portal` contains both keys; the client consumes only the key it
  wrote.
- The layout write is still whole-document and last-write-wins.
- The 12-group, group-name, and title limits are still enforced by the server.

### 10.2 Page route change

`GET /settings` is a 302 redirect to `/settings/general`, and `GET
/settings/groups` changes from rendering `groups.html` to a 302 redirect to
`/settings/apps`. Both apply the same auth checks as the subpages. These are the
routing changes. The route table in `docs/contracts/api.md`, the architecture
route tables, and the test plan must be updated by the implementer.

### 10.3 Import reload

The import success path uses `GET /settings/general?imported=1` as a page
navigation with a query flag. It is not an API change. The General page reads the
flag, shows `Settings imported.` in the status line, and removes the flag with
`history.replaceState`.

### 10.4 Tests that must change

- `tests/test_pages.py` previously asserted that `/settings/groups` rendered the
  panels and loaded `groups.js`, and that `/settings` contained a link to
  `/settings/groups`. Those assertions are replaced with:
  - `/settings` and `/settings/groups` follow the setup/login redirects;
  - `/settings` redirects to `/settings/general` and `/settings/groups` redirects
    to `/settings/apps` for a signed-in user;
  - `/settings/general` contains the title form, Data, About, and the shared
    subnav with General marked `aria-current="page"`;
  - `/settings/apps` contains the Apps & groups loading state and the shared
    subnav with Apps & groups marked;
  - each subpage loads only its own entry module and neither loads the retired
    `groups.js`, `settings.js`, or `settings/index.js`.
- `tests/test_portal.py` covers `/api/settings/portal` and export/import. The
  existing title-only and layout-only PUT tests already assert that each key
  preserves the other; keep them. No endpoint behavior changes.
- `tests/test_settings.py` covers the HTML Renderer app's settings endpoints. It
  is unrelated to this change and should not change.
- Add page tests for the redirect behavior, the removed copy, and the unified
  loading states that can be asserted server-side. The PUT body shapes are
  covered by the existing portal endpoint tests and the acceptance criteria.

---

## 11. Implementation changes: remove and preserve

### 11.1 Remove

- The hub's Apps & groups summary card and the **Manage apps & groups →** link.
- The old 2×2 `.settings-grid` hub as the page layout; the page is a single
  960px column.
- `frontend/templates/groups.html`.
- The `groups.html` render branch in `backend/blueprints/pages.py`; replace it
  with the redirect.
- The separate `groups.js` page entry. Move its behavior into the unified
  Settings module (the implementer may split it into internal modules). The old
  file must not be loaded by either subpage.
- The `#groups-note` element and the copy `Ungrouped: {n} apps · Changes save
  automatically.`
- The old hub card headings and the server-side `group_count`,
  `ungrouped_count`, and `max_groups` values used only for the summary card or
  the old subpage. The `/settings/general` route needs only `brand`, `version`,
  `app_count`, and `data_dir`; `/settings/apps` needs no server-side layout data.
  The client reads the group limit from `home/layout.js`. Neither route reads the
  layout.
- Unused CSS tied only to the removed hub grid/summary/link or the 760px
  subpage, once nothing references it.
- The old subpage tests and stale documentation references listed in §10.4.
- Any link that points to `/settings/groups` as a destination; use
  `/settings/apps` instead. In particular, the home page's **Manage groups**
  action in `home.js` must navigate to `/settings/apps` (the redirect alias
  remains as a safety net for bookmarks).
- The app section heading level in the Apps panel: it is no longer an `h3`; use
  an `h4` under the Apps `h3`, keeping the same visible label and count.

### 11.2 Preserve

- The optimistic, single-flight autosave with rollback and canonical adoption.
- The rule that deleting a group moves its apps to the end of Ungrouped and never
  deletes an app.
- Group rename by inline input with Enter/blur commit and Escape cancel.
- The group validation rules and exact error copy.
- Up/down group reorder and up/down app reorder.
- App group select semantics: append to the end of the target section.
- App icons, names, descriptions, current-group labels, and counts.
- Focus restoration after create, rename, move, delete, and retry.
- The `pagehide` keepalive for a pending layout.
- The shared `request()` 401 redirect to `/login`.
- Export/import endpoint behavior and the `webtools-settings.json` filename.
- No new colour tokens; existing CSP; no inline script or style.
- Limits stay single-sourced: the template's `maxlength` and the copy use
  `MAX_BRAND_LEN` and `MAX_GROUP_NAME_LEN`; the group count and limit copy use
  `MAX_LAYOUT_GROUPS` (and its client mirror in `home/layout.js`). Do not add new
  literal 12 or 40 values.
- The home page's existing behavior otherwise, including its right-click menu.

---

## 12. Acceptance criteria

1. `GET /settings` for a signed-in user returns 302 with
   `Location: /settings/general`. It redirects to `/setup` when unconfigured and
   to `/login` when signed out.
2. `GET /settings/general` returns 200 HTML with exactly one `h1` whose text is
   `Settings`. It contains the Portal title form, Data, and About, and no Apps or
   Groups panel.
3. `GET /settings/apps` returns 200 HTML with exactly one `h1` whose text is
   `Settings`. It contains the Apps & groups section in its loading state and no
   title form, Data controls, or About section.
4. Both subpages render one secondary `nav` labelled `Settings pages`, with
   `General` → `/settings/general` and `Apps & groups` → `/settings/apps` in that
   order. The current subpage's link carries `aria-current="page"` and a visible
   active style. There are no hash links.
5. `/settings/general` loads `/static/js/settings/general.js` and does not load
   `layout.js` or `apps.js`. `/settings/apps` loads
   `/static/js/settings/apps.js` and does not load `general.js` or
   `index.js`. Neither subpage contains an inline script or inline style.
6. The Apps & groups section contains `h3` headings `groups-heading` (Groups)
   and `apps-heading` (Apps); each app section in the Apps panel has an `h4`
   heading (the group name or `Ungrouped`). No heading level is skipped.
7. `GET /settings/groups` for a signed-in user returns 302 with
   `Location: /settings/apps` and does not return HTML. It returns 302 to
   `/login` when signed out and 302 to `/setup` when the portal is unconfigured.
8. The old `groups.html` template and its render branch are removed; no request
   to `/settings/groups` returns 200.
9. At ≥720px the content column is at most 960px wide, centered, with 32px page
   padding, in one column. Below 720px the padding is 16px and the page remains
   one column. The tab bar wraps at 320px without horizontal page scroll.
10. The title input is initialized to the stored title. `Save title` is disabled
    while the value equals the saved title.
11. Typing a different title shows `Unsaved changes`, enables `Save title`, and
    issues no API request.
12. Submitting a changed title issues exactly one `PUT /api/settings/portal`
    whose JSON body contains only `title` (no `layout`) and whose value is
    trimmed.
13. On a 200 title save, the input, every `[data-brand]` node, and
    `document.title` show the canonical title; the state line reads
    `Title saved.`; Save is disabled; the loaded layout is unchanged.
14. On a 400 title save, the inline error shows the server message, the state
    line reads `Not saved.`, `aria-invalid="true"` is set, the brand and document
    title are unchanged, and Save is re-enabled.
15. An empty/whitespace title shows `Enter a title.`, a value over 40 characters
    shows `Use 40 characters or fewer.`, and a control character shows
    `Use plain text only.`; each case issues zero PUTs.
16. Pressing Enter in the title input submits the form. While the request is in
    flight the button is disabled with `aria-busy="true"` and the state line
    reads `Saving…`.
17. On initial page load, the page issues exactly one
    `GET /api/settings/portal` and exactly one `GET /api/apps`; the Apps &
    groups body shows skeleton rows and the visually hidden text
    `Loading apps and groups…`; the chip is hidden and there is no New group
    button.
18. When both GETs succeed, the Groups and Apps panels render; the chip reads
    `All changes saved`; the count reads `{n} of 12`; New group is enabled when
    `n < 12`.
19. If either GET fails, exactly one `role="alert"` load-error block renders with
    `Could not load apps and groups.`, `The portal did not return its app list
    or layout.`, and `Retry`; no partial Groups or Apps controls render.
20. `Retry` issues exactly one new `GET /api/settings/portal` and one new
    `GET /api/apps`. On success, focus moves to New group when it is enabled, to
    `Create a group` when there are zero groups, or to the Groups heading when
    the 12-group limit disables New group. On repeated failure, focus returns to
    `Retry`.
21. With zero groups, the Groups panel shows `No groups yet`, the empty body,
    and `Create a group`; the toolbar New group is not shown; every app lists
    under Ungrouped; every group select is disabled and contains only
    `Ungrouped`.
22. With an empty registry, the Apps panel shows `No apps are registered.` and
    `Add an app to the portal registry to see it here.`; the Groups panel still
    renders and no script error occurs.
23. At 12 groups, the count reads `12 of 12`, New group is disabled with
    `aria-describedby` pointing at the limit line, and the limit line reads
    `You've reached the 12-group limit. Delete a group to add another.`
    Activating New group in this state issues no PUT.
24. New group issues exactly one layout PUT and opens the new row's rename input
    with the default name selected. No second PUT is issued until a rename
    commits.
25. Committing a rename issues exactly one layout PUT. Enter and blur commit;
    Escape cancels with zero PUTs; an unchanged name issues zero PUTs.
26. An invalid group name shows the exact validation copy, sets
    `aria-invalid="true"`, keeps the rename input open, and issues zero PUTs.
27. Delete removes the group immediately with no confirmation dialog and issues
    exactly one layout PUT. Its apps are appended to Ungrouped in their prior
    order. No app is deleted. The receipt uses the exact singular, plural, or
    empty-group copy.
28. Group up/down issues exactly one PUT per move, swaps the group with its
    neighbour, and is disabled at the first and last rows. Focus stays on the
    same control after a move, or moves to Rename when that control becomes
    disabled.
29. Group rows show the name and a count using `0 apps`, `1 app`, or
    `{n} apps`. Empty groups still render a row.
30. App up/down issues exactly one PUT per move, swaps the app with its neighbour
    inside its current section, and is disabled at the section boundaries. A
    boundary activation issues no PUT.
31. Changing an app's group select issues exactly one PUT, appends the app to the
    end of the chosen section, and returns focus to the select. Selecting the
    app's current group issues no PUT.
32. Every layout PUT body is exactly a `layout` object containing every group
    and every ungrouped app, with no `title` key.
33. While a layout PUT is in flight, further changes replace the single pending
    layout. No second PUT starts until the first settles. At most one follow-up
    PUT is sent, carrying the newest layout; no intermediate layout is sent.
34. On a layout PUT failure, the UI restores the last confirmed layout (names,
    order, membership), the chip reads `Could not save — change undone.`, the
    global status reads `Could not save. Your change was undone.` in error tone,
    and focus returns to the same action on the restored row (Delete, Rename,
    the same up/down, or the select). A failed create focuses New group or the
    empty-state CTA. If no equivalent exists, focus moves to the Apps & groups
    heading.
35. On a layout PUT success, the canonical `portal.layout` from the response
    replaces local state when no newer change is pending. Trimmed names and
    registry apps missing from the request appear in their canonical positions
    (missing apps in Ungrouped).
36. With a pending layout, `pagehide` sends exactly one keepalive PUT with the
    newest layout. With no pending layout, it sends none.
37. After the autosave queue drains successfully, the Apps & groups live region
    announces `All changes saved.` It does not announce `Saving…`. The visible
    chip is not a live region. On failure, the global status announces the
    failure sentence.
38. Export issues exactly one `GET /api/settings/export`, downloads
    `webtools-settings.json`, and shows `Settings exported.` on success. Failure
    shows the API or network message.
39. Importing a valid JSON file issues exactly one
    `POST /api/settings/import` with the parsed document. On 200 the page
    navigates to `/settings/general?imported=1`, shows `Settings imported.` after
    reload, and removes the query string.
40. Importing a file that is not valid JSON issues zero POSTs and shows
    `That file is not valid JSON.` The file input resets.
41. A server-rejected import shows the server message in the global status, does
    not reload, leaves the page state unchanged, and resets the file input.
42. While a title save or layout PUT is in flight, Export and Import are
    disabled. If a file was already chosen, the import waits for both to be idle
    before POSTing. While an import is in flight, title Save, New group, all
    layout controls, Export, and Import are disabled.
43. A title save never mutates the loaded layout; a layout save never mutates the
    title input. The title handler uses only `portal.title`; the layout handler
    uses only `portal.layout`.
44. Two tabs editing the same key follow last-write-wins with no merge and no
    conflict dialog. A title write and a layout write do not overwrite each
    other's server key.
45. Any 401 from a settings API request navigates to `/login`, renders no error
    state, and starts no retry loop.
46. Keyboard focus follows §9.2. Group reorder, app reorder, and app group moves
    are operable with Tab, Shift+Tab, Enter, Space, and native select keys only;
    no action requires drag, right-click, or a pointer.
47. Every interactive target on the Settings subpages has a minimum 44×44 CSS px hit area,
    including header controls, nav links, form controls, row controls, and Data
    actions. Visible icons may be smaller; the hit area is not.
48. The title state line is a polite status region; the title error, load error,
    and row validation errors are alerts; the global status is a polite status
    region; the Apps & groups save live region is polite.
49. No new colour tokens are introduced. Saved, error, muted, and focus colours
    use the existing token set. The page contains no inline script or style and
    keeps the existing CSP.
50. The removed copy is absent from both subpages: the hub summary
    `{n} groups · {m} apps`, `Manage apps & groups`, and the
    `Ungrouped: … Changes save automatically.` note. The empty-state
    `No groups yet` remains inside the Groups panel.
51. The home page's **Manage groups** action navigates to `/settings/apps`. The
    `/settings/groups` alias still redirects for bookmarks.
52. Tests are updated: the old one-page and subpage render assertions are
    replaced by redirect and two-subpage tests; the portal endpoint tests still
    pass and the unrelated HTML Renderer settings tests are unchanged.

---

## 13. Out of scope

- New backend endpoints, new request/response fields, or changes to layout
  validation.
- Merging layouts, conflict detection, cross-tab synchronization, or optimistic
  locking.
- Undo/redo, bulk selection, or drag-to-reorder on the Settings page. Reorder is
  the existing up/down buttons.
- A confirmation dialog for group deletion. The rule remains immediate, with
  apps moved to Ungrouped.
- A Save button for groups or apps. They autosave.
- Autosave for the title. It keeps an explicit Save.
- Editing, installing, or deleting apps at runtime. Apps come from the registry
  in code.
- Group icons, colours, nesting, or per-group descriptions.
- Per-app settings editing; apps own their own settings pages.
- Theme selection on Settings; the theme toggle stays in the user menu.
- A login return URL after session expiry. The existing redirect to `/login` and
  post-login `/` behavior is unchanged.
- Scrollspy or in-page anchor highlighting. The tab bar shows only which
  subpage is current.
- Changes to the home page's cards, drag/selection behavior, keyboard shortcuts,
  or right-click menu, except updating its **Manage groups** destination to
  `/settings/apps`.
- Mobile-first redesign, new visual tokens, new type sizes, or a new component
  library.
- Internationalization or user-configurable copy.
