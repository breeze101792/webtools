# webtools — design docs

Portal for small web tools. It owns login and the home page; each app is a
self-contained package under `backend/apps/`. The first app is the HTML Renderer:
point it at a folder, list the HTML files, open one.

| Document | Contents |
| --- | --- |
| [requirements/overview.md](requirements/overview.md) | Goal, scope, non-goals, acceptance criteria |
| [requirements/settings-unified.md](requirements/settings-unified.md) | Settings: two-subpage IA, save model, states, copy deck, accessibility, API impact, acceptance criteria |
| [requirements/timezone-app.md](requirements/timezone-app.md) | Time Zones: goal, scope, flows, time model, states, copy, accessibility, API, acceptance criteria |
| [requirements/calculator-app.md](requirements/calculator-app.md) | Calculator: three modes, numeric rules, flows, errors, persistence, accessibility, acceptance criteria |
| [ui/pages.md](ui/pages.md) | Pages, layout, keyboard, every view state |
| [ui/settings-unified.md](ui/settings-unified.md) | Settings: shared shell, tab nav, components, states, responsive, accessibility, CSS contract |
| [ui/timezone.md](ui/timezone.md) | Time Zones: page anatomy, city rows, meeting controls, timeline classes, states, responsive, accessibility, CSS contract |
| [ui/calculator.md](ui/calculator.md) | Calculator: mode tabs, display, base rows, bit ladder, per-mode keypads, history, states, responsive, accessibility, CSS contract |
| [ui/tokens.md](ui/tokens.md) | The complete design token set |
| [ui/components.md](ui/components.md) | Component markup and classes |
| [ui/settings-redesign.md](ui/settings-redesign.md) | Home-page design (no visible management buttons; right-click menu). Its Settings hub and subpage are retired by ui/settings-unified.md |
| [design/settings-unified.html](design/settings-unified.html) | Settings mockup: General and Apps & groups screens, title and save states, loading, load error, empty groups, empty registry, 12-group limit, rename error, dark theme, four widths |
| [design/timezone.html](design/timezone.html) | Time Zones mockup: desktop and mobile frames, summary band, city rows, meeting controls, timeline, legend, dark theme |
| [design/calculator.html](design/calculator.html) | Calculator mockup: Standard, Scientific, Programmer, error and notice states, 360px, dark theme |
| [design/calculator-layout.html](design/calculator-layout.html) | Calculator layout review: the app's own markup and CSS at seven fixed viewport sizes, to check the full-height and Programmer split rules |
| [design/settings-redesign.html](design/settings-redesign.html) | Earlier two-page Settings mockup; its Settings screens are superseded by design/settings-unified.html. Home screens remain a reference |
| [architecture/overview.md](architecture/overview.md) | System map, request and settings lifecycle, operations |
| [architecture/decisions.md](architecture/decisions.md) | Numbered decisions with rejected alternatives |
| [architecture/data-model.md](architecture/data-model.md) | Entities and on-disk JSON shapes |
| [architecture/modules/backend.md](architecture/modules/backend.md) | Flask module boundaries, confinement, root token |
| [architecture/modules/frontend.md](architecture/modules/frontend.md) | JS modules and how they talk |
| [architecture/calculator-frontend.md](architecture/calculator-frontend.md) | Calculator module boundaries: `expr.js`, `programmer.js`, `keys.js`, `state.js`, `render.js`, `index.js`, `codes.js` |
| [contracts/api.md](contracts/api.md) | Every endpoint, payload, and error |
| [security/security.md](security/security.md) | Auth, path confinement, iframe sandbox |
| [testing/test-plan.md](testing/test-plan.md) | What is tested and how |
| [guides/new-app.md](guides/new-app.md) | Adding an app: touch-point checklist, copy-paste skeleton, conventions, verification |

## Decisions

- **Server-side folder, not a browser picker.** The portal runs on the same
  machine as the tools, so it reads the folder directly. Plain sub-resources
  (`<link>`, `<script src>`, `<img>`) keep working.
- **One port.** The portal serves on 8001. Each app lives under `/apps/<slug>`;
  files it serves live under `/apps/<slug>/tool/`. No per-app process.
- **Tools are self-contained.** The iframe sandbox has no `allow-same-origin`, so
  a tool has an opaque origin: no `localStorage`, no service worker, and no
  `fetch()` back to the portal. Documented limit, chosen for isolation.
- **Session auth with first-run setup.** One account in `data/users.json`.
- **Allowed roots.** Paths outside `WEBTOOLS_ALLOWED_ROOTS` are rejected before
  any read, because `/tool` would otherwise serve any file on disk by URL.
- **Root token in tool URLs.** Prevents a stale iframe or second tab from
  serving a same-named file from a different folder.
- **Registry, not discovery.** `backend/apps/__init__.py` is the single list the
  home page renders. Adding an app is code, not runtime installation.
- **Per-app settings.** `settings.json` namespaces state by slug so apps never
  collide.
- **Home layout is whole-document.** Groups and an ordered `ungrouped` list are
  saved together through `PUT /api/settings/portal`. Reads normalise tolerantly
  and append new registry apps to Ungrouped; writes validate strictly. Last write
  wins, and a settings lock serialises the read-modify-write.
- **Two Settings subpages under one shell.** `/settings/general` holds Portal
  title, Data, and About. `/settings/apps` holds Groups and Apps. Both share the
  bar and a two-tab subnav. `/settings` redirects to `/settings/general`; the old
  `/settings/groups` URL is a 302 alias to `/settings/apps`.
- **Two save models, locally reported.** The title saves explicitly with
  `Save title`. Groups and apps autosave through one optimistic, single-flight
  layout PUT and one section-head chip. Data actions report through the global
  status line.
- **44px targets on Settings.** Visible controls stay compact (36px buttons,
  28px shell controls); `.page-settings` gives every target a 44px hit area, and
  inputs/selects are 44px tall. The rule is page-scoped; other pages keep their
  existing control sizes.
- **Calculator keeps two numeric towers.** Standard and Scientific use doubles
  with 16 significant digits; Programmer uses exact `BigInt` words. Converting
  between them is explicit, and a lossy conversion is refused with a notice
  rather than truncated. Preferences live in `localStorage`, not `data/`.
