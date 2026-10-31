# Frontend modules

Vanilla ES modules. No bundler, no CDN, no inline script (the portal CSP forbids
it). Each app owns its modules under `static/js/apps/<slug>/`; `static/js/api.js`
is the only shared transport.

## Shared

| File | Responsibility |
| --- | --- |
| `static/js/api.js` | `request(method, url, body)`, `probe(url)`, `ApiError`. `credentials: "same-origin"`, unwraps `{ok,data}`, redirects to `/login` on 401 except under `/api/auth/` |
| `static/js/home.js` | Home page: wires logout only. The app list is server-rendered |
| `static/js/login.js`, `static/js/setup.js` | Form submit, inline error, redirect to `/` |
| `static/css/app.css` | Tokens and both layouts: portal shell, home grid, renderer panes |
| `static/img/favicon.svg` | Site icon: accent tile with a wrench, linked from every page |
| `static/img/apps/<slug>.svg` | One icon per app, shown on its home card and page header |

## HTML Renderer — `static/js/apps/html-render/`

| File | Responsibility |
| --- | --- |
| `client.js` | `BASE = "/apps/html-render"`, endpoint wrappers (`roots`, `folder`, `settings`, `saveSettings`) and `toolUrl(token, rel)` |
| `state.js` | Store `{root, token, tools, truncated, filter, selected, toolUrl, active, scanning, restoring, notice, error}` with `set` / `subscribe` |
| `ui.js` | Pure render functions: `renderBar`, `renderRail`, `renderPane`, `renderStatus`, `renderRoots`; DOM via `createElement` and `textContent` |
| `index.js` | Bootstrap: restore, scan, select, preflight, keyboard, pane actions |

## Communication

`index.js` owns the flow. Handlers call `client.js` then `state.set(...)`.
`ui.js` never fetches; it only reads state. One `subscribe` callback re-renders
after every change:

```js
state.subscribe(() => { renderAll(state); });
```

## Selection flow

1. Click or `Enter` on a row → `selectTool(rel)`.
2. Preflight with `HEAD /apps/html-render/tool/<token>/<rel>`. `200` sets the
   iframe `src`; `401` redirects; `403/404/413` renders the pane error.
3. `last_tool` is persisted only after a successful preflight.
4. Clicking the selected row again does nothing; `Reload` reassigns `src` with a
   cache-busting query the server ignores.

## Rules

- No `innerHTML` for anything derived from a path or a server response.
- The iframe is created once in the template and reused.
- Iframe attributes are fixed:
  `sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"`,
  `title` set to the selected relative path, `referrerpolicy="no-referrer"`.
  Never add `allow-same-origin`.
- Only `Scan` is disabled while scanning.
- The rail is a `listbox` with roving `tabindex`; `ui.js` moves
  `aria-selected`, `index.js` handles keys.
- Errors are inline text in a `role="status"` region; no `alert()`.

## Adding an app

Create `static/js/apps/<slug>/index.js` and import it from
`templates/apps/<slug>.html`. Shared behaviour goes in `api.js`; app state and
rendering stay in the app's own folder.

Full checklist with a copy-paste skeleton: [guides/new-app.md](../../guides/new-app.md).
