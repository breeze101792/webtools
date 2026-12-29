# HTML Render frontend structure

Scope: the browser half of the HTML Renderer
(`frontend/static/js/apps/html-render/`), plus one shared module it seeds:
the exclusive-sidebar framework. The visible behaviour is specified in
`docs/ui/html-render-rail.md`; this document covers module boundaries, state
ownership, and the rules that keep async actions from corrupting state. It is
the contract for the migration listed at the end.

## Module map

```text
shared, app-agnostic                     apps/html-render
----------------------------------       -----------------------------------------
api.js      fetch transport, envelope    index.js    actions + event wiring
shell.js    status, palette, logout      state.js    one store, synchronous set/subscribe
storage.js  localStorage, errors         ui.js       renders + derived data, store-agnostic
            swallowed (new)              client.js   endpoints + serialized settings writes
rails.js    exclusive sidebars,          template    markup + config data-*/aria attributes
            one width, one resizer
            (new)
```

```text
template ──data-*/aria config──> ui.js, rails.js
index.js ──set(patch)──> state.js ──renderAll(state)──> ui.js   (synchronous)
index.js ──action──> client.js ──queued PUT──> server
index.js ──open("files")──> rails.js ──body[data-active-rail] + --rail-w──> CSS
```

Rules:

- `ui.js` never imports the store. It receives state as an argument, so it
  stays testable and reusable. It reads its numeric config (folder limits)
  from the template's `data-*` attributes — the established pattern
  (`ui.js:5-6`), which `rails.js` extends to the resizer's `aria-*` values.
- `rails.js` never imports app code. The app passes a config object and
  element references.
- `index.js` is the only module that wires events and orchestrates async
  actions. It stays one file: folder actions and file actions mutate the same
  state slice (`folders`, `root`, `tools`) through the same sequence counter,
  so splitting them into `folders.js`/`files.js` would move the coupling, not
  remove it.
- `state.js` stays the single store for app data. The rail choice and the
  width are not app data: no renderer consumes them, so they live in
  `rails.js` (body attribute and CSS variable), not in the store.

## State ownership

| State | Home | Persisted | Notes |
| --- | --- | --- | --- |
| `folders`, `root`, `token`, `tools`, `truncated` | store | server settings | token is derived per scan, never stored |
| `selected`, `toolUrl`, `active`, `scanning`, `restoring` | store | `last_tool` only | `active` is the keyboard cursor; `selected` is the open file |
| `filter`, `sort`, `editing` | store | `sort` in localStorage | `filter` mirrors the input; `editing` is the open row's path |
| `error`, `notice` | store | no | one message at a time, via `renderStatus` |
| Active rail (`manager`/`files`/`none`) | `body[data-active-rail]` | localStorage, key from config | written only by `rails.js` |
| Rail width | `--rail-w` on `<html>` | localStorage, key from config | bounds come from the resizer's `aria-*` |
| Add-form drafts, edit-form drafts, `lastField` | DOM only | no | uncontrolled by design; never rendered from state |
| Filter input value | DOM is source on input events | no | programmatic clears go through one helper |

## The three async rules

These exist because the code had three races (see the review that produced
this document). Each rule names the bug class it makes impossible.

### 1. Settings writes are serialized

`client.saveSettings` chains every PUT onto one promise, so writes are applied
in mutation order. A failing write must not poison the queue: link with the
next call as both fulfil and rejection handler. Each caller keeps its own
error handling through its own returned promise.

Invariant: the payload is computed in the same synchronous block as the
`set()` it persists, then enqueued. Then queue order equals mutation order and
the server converges to the final client state. Bug class killed: an older
full-array PUT resolving after a newer one and resurrecting a deleted folder.

Cross-field writes (`{root}` vs `{folders}`) are safe unordered because the
server merges per field; only same-field writes race, and the queue orders
those.

### 2. Capture, await, verify, set

Every async action captures what it depends on before awaiting, and re-verifies
after each await, before any `set()`:

- `scan`: sequence counter (exists today, `scanSeq`).
- `restore`: the same counter **and** `state.root === <the root it requested>`
  — the root check is what catches a delete of the open folder, which does not
  bump the counter.
- `selectTool`: `state.token` and `state.selected` unchanged after the probe.
- `saveEdit`: `state.editing === path && form.isConnected` re-checked after
  the settings write, before the final `set()`.

Bug class killed: stale adoption — a late response overwriting newer state
(re-added folder, stale-token URL, closed-then-reopened editor losing a fresh
draft).

### 3. List renderers memo on their own slice

`renderFolders` keeps the last-rendered key (`folders` + `editing`) and skips
when unchanged; when it does render, it re-attaches the live edit-form node
instead of rebuilding it (moving a node preserves input values; re-focus
`document.activeElement` afterwards if it was inside the form). This replaces
both the `editRowMatches` early-exit and the manual `item.remove()` path in
`removeFolder`. Drafts and focus survive unrelated renders because those
renders now provably do not touch this slice.

Do not extend memoization to the other renderers. `renderFolderSelect`'s full
rebuild on every render is what makes a failed selection snap back, and the
file list's contents change with nearly every state field. One renderer had a
documented reason; a generic diff layer would be speculation.

## Sidebar framework contract (`rails.js`)

One instance per page. Config in, behaviour out:

```js
createRails({
  rails: [
    { name: "manager", panel: "#folder-manager", toggle: "#manager-toggle",
      showTitle: "Show the folder manager", hideTitle: "Hide the folder manager" },
    { name: "files", panel: "#tool-rail", toggle: null,
      showTitle: "Show the file list", hideTitle: "Hide the file list" },
  ],
  resizer: "#rail-resizer",
  cssVar: "--rail-w",
  width: { step: 16 },               // min/max/fallback read from aria-valuemin/max/now
  storage: { active: "webtools:active-rail", width: "webtools:rail-width" },
  default: "manager",
  narrow: { query: "(max-width: 760px)", inert: ".pane", scrim: "#rail-scrim" },   // optional; HTML Render passes it
})
```

- Returns `{ init, open, active, isNarrow }`. `open(name)` writes the body
  attribute and both toggles' `aria-expanded`/`title`; it persists on desktop
  and never on narrow, and it never moves focus. `active()` reads the current
  value. `isNarrow()` is the `matchMedia` query's current `matches` (`false`
  when `narrow` is not configured). No subscribe/notify: no consumer needs it.
- `init()` resolves stored value → applies → persists the resolved value
  (repairs invalid stored values) → wires toggles and the resizer → applies
  stored width. Toggle wiring is internal: the pressed toggle flips its own
  rail between open and `none`.
- Narrow drawer (when `narrow.query` is configured): a valid stored value on a
  narrow viewport is applied as `none` (the drawer boots closed); a
  missing/invalid value resolves to `default`, opens the drawer, and writes it
  (the first-visit repair). **On narrow, `apply()` never writes the active-rail
  key**; the stored value is the desktop choice and is reapplied on leaving the
  narrow range. One `matchMedia` `change` listener applies `none` on entering
  the narrow range (focusing the manager toggle if focus was in the drawer or
  scrim) and reapplies the resolved stored value on leaving it. The element
  named by `narrow.inert` (`.pane`) gets the `inert` attribute while a narrow
  drawer is open and loses it on close/desktop. The drawer is the same
  `data-active-rail` state; there is no second attribute or key.
- Width bounds come from the resizer's `aria-valuemin`/`aria-valuemax`/
  `aria-valuenow` — the template is the single source, the same pattern
  `ui.js` uses for the folder limits. The template's `aria-valuenow` must
  equal the `--rail-w` token default (both are the pre-JS first paint);
  `tests/test_pages.py` asserts the pairing.
- The drag handler resolves its target from the config's name→panel map,
  never from position, and returns early in `none`.
- Storage keys come from config, so each app owns its keys. HTML Render keeps
  its existing `webtools:*` keys as config values — no migration; a new app
  passes its own.
- Legacy-key cleanup stays in the app's `index.js`. It is app history, and it
  dies there.

## Load-bearing invariants

- **The store is synchronous.** `set()` renders before the caller's next
  line, which is why `focusActive` and `focusAfterRemove` can query freshly
  rendered rows. Making `set()` async breaks them silently.
- **Drafts are DOM, and only DOM.** No renderer writes add-form or edit-form
  inputs. The only programmatic writes are the documented ones: resolved path
  and cleared nickname on add success, and `clearFilter()` for the filter
  input. Anything else that must clear filter text goes through
  `clearFilter()`, which owns the `set({filter:""})` + input-value pairing.
- **First paint needs no JS.** Template attributes and CSS defaults must keep
  describing the `manager` state on desktop: manager toggle
  `aria-expanded="true"`, `--rail-w` equal to `aria-valuenow`, hiding rules
  after `.sidebar` in source order. On narrow the media block hides both
  drawers until `rails.init()` sets `data-active-rail`.

## Migration (ordered)

| # | File | Change | Preserved behaviour |
| --- | --- | --- | --- |
| 1 | `client.js` | Serialize `saveSettings` writes through one promise chain | Same payloads, same per-caller errors |
| 2 | `index.js` `scan()` | Rebuild `toolUrl` from `listing.token` when keeping `selected` (mirror `saveEdit:627`); fold the shared adopt-listing patch into one helper used by `scan` and `saveEdit` | Same rel stays open across a folder switch, now loading the new folder's copy |
| 3 | `index.js` `restore()` | Add seq + `state.root` unchanged guards before adopting the listing | Heal of a settings root missing from `folders` still runs when uncontended |
| 4 | `index.js` `selectTool()`, `saveEdit()` | Re-verify preconditions after their awaits | Error paths unchanged |
| 5 | `ui.js` `renderFolders()` | Memo key (`folders` + `editing` + `root`, because the current-row tint derives from `root`) + live edit-form node re-attach; delete `editRowMatches` | Drafts survive unrelated renders; scroll position kept |
| 6 | `index.js` `removeFolder()` | Drop the manual `item.remove()`/`folder-empty` path; rely on the renderer | Focus ladder after delete unchanged |
| 7 | `index.js` | One `clearFilter()`; `restore()` stops clearing the add form's nickname input | Filter resets on folder change; add-form drafts survive restore |
| 8 | new `storage.js`, shared | `get`/`set`/`remove`, all try/catch; `index.js` and `rails.js` use it | Storage stays optional; failures silent |
| 9 | new `rails.js`, shared; `index.js` | Extract the rail/resizer block behind the config above; `index.js` keeps only `init`, add-success `open("files")`, and the `/` shortcut's `open("files")` | One rail at all widths, one width, one resizer, one key; legacy key migration; no focus moves on toggle |
| 10 | `ui.js`, `index.js` | Export one `baseName` (delete the `folderName` copy); export both add-error owner constants from `ui.js` | Error-owner protocol behaviour unchanged |

Steps 1–7 are small and independent; 8–9 are the mechanical extraction; 10 is
cleanup. No backend change. No CSS change except none at all: the stylesheet
already matches the target shape.

## Rejected

- No virtual DOM, keyed diffing, or render middleware — the synchronous
  full-render store is correct at this scale (50 folders, 2000 files capped).
- No `folders.js`/`files.js` split of `index.js` — both domains mutate one
  state slice through one counter; a split moves coupling across files.
- No migration of HTML Render's storage keys to per-app names — config passes
  the existing keys; new apps pass their own.
- No event bus, router, or state-machine library for the rails — three calls
  (`init`, two `open`) are the whole app-facing surface.
- No reactive binding for the add/edit form inputs — drafts are deliberately
  uncontrolled DOM; binding them to the store would make every keystroke a
  state change and rebuild the list under the cursor.
