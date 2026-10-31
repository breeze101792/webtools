# Frontend modules

Vanilla ES modules. No bundler, no CDN, no inline script (the CSP forbids it).
Shared behaviour lives in `static/js/api.js` and `static/js/shell.js`; each app
owns `static/js/apps/<slug>/`.

## Shared

| File | Responsibility |
| --- | --- |
| `static/js/api.js` | `request(method, url, body)`, `probe(url)`, `ApiError`. Same-origin credentials, unwraps `{ok,data}`, redirects to `/login` on 401 outside `/api/auth/` |
| `static/js/shell.js` | Loaded by `base.html` on every page: status region, global error handlers, logout, command palette |
| `static/js/home.js` | Number shortcuts and the health line |
| `static/js/settings.js` | Export download and import upload |
| `static/js/login.js`, `setup.js` | Form submit, inline error, redirect |
| `static/css/app.css` | Tokens and all components |

## Shell contract

`base.html` renders `<p id="status">`, the palette dialog, and loads
`shell.js`. `app_base.html` adds the app header with one `#logout-button`.
Therefore:

- An app template never renders a status region, a header, or a logout button.
- An app module never wires logout.
- An app module may import `{ setStatus }` from `../../shell.js` when it wants
  the shared status line; otherwise it writes its own in-page element.
- `shell.js` is evaluated once even when an app module imports it, because both
  refer to the same module instance.

The shell catches `error` and `unhandledrejection` and writes the status line.
An app script that throws therefore produces a message, not a dead page.

## Palette

- Opens with `Ctrl`/`Cmd`+`K` or `[data-palette-open]`.
- Guarded by `body[data-auth="true"]`; unauthenticated pages have no palette
  button and the handler does nothing.
- Fetches `/api/apps` once, caches for the page lifetime.
- Filters by name or description; `↑`/`↓` move, `Enter` opens, `Esc` closes.

## Templates

```
base.html          document, status, palette, shell.js
app_base.html      extends base; app header; supplies app_content block
index.html         home
settings.html      settings
login.html         login
setup.html         setup
apps/<name>.html   extends app_base; content + module script only
partials/palette.html
```

## HTML Renderer modules

`client.js` (endpoints, `toolUrl`), `state.js`, `ui.js` (pure render),
`index.js` (flow, keyboard, preflight). The split is for a complex UI, not a
requirement for every app.

## Rules

- No `innerHTML` for dynamic data.
- The iframe sandbox is fixed: allow scripts, forms, modals, popups, downloads.
  Never `allow-same-origin`.
- Only the app's own module goes in its `scripts` block; the shell loads itself.
- Errors go to the status line, never `alert()`.
- Static assets are referenced as `/static/...`; app JS imports the shared
  transport as `../../api.js`.

## Adding an app

Create `static/js/apps/<slug>/index.js`, add its one `<script type="module">` to
the app template's `scripts` block, and let `app_base.html` supply the chrome.
