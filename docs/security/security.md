# Security

## Threat model

Single trusted user, loopback or LAN. Untrusted inputs: the folder path, the
relative tool path in the URL, and the HTML files being served.

## Auth

- One account, created on first run through `/setup`. Setup is refused once
  `users.json` exists. The launcher binds `0.0.0.0`; the first client to reach
  `/setup` claims the account, so create it before exposing the port.
- Passwords hashed with `werkzeug.security` (PBKDF2-SHA256). Never logged.
- Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` when the request arrived
  over HTTPS. Signed, not stored server-side.
- A corrupt `users.json` **fails closed**: `configured()` reports true, setup
  returns 409, login returns 500. A damaged file must never reopen registration.
- All `/api/*` routes except status, setup, and login require the session.
  So does every app route under `/apps/<slug>/api/*` and `/apps/<slug>/tool/*`.
- Failed logins return the same message for unknown user and wrong password.
  No rate limiting; documented limit for a single-user tool.

## Path confinement

`safe_path()` is the only way a user path reaches the filesystem:

1. `expanduser`, then `abspath` — `..` is collapsed before checking.
2. The lexical path must sit inside a root from `WEBTOOLS_ALLOWED_ROOTS`,
   checked with `os.path.commonpath`. `ValueError` (mixed forms) is a 403.
3. Symlinks are deliberately not resolved for step 2: `~/projects` may link to
   `/mnt/projects`, and the user owns that link. A folder is reachable when the
   path *you type* is inside an allowed root.
4. For a relative tool path, `.`-prefixed and `..` components are rejected, and
   the resolved target must stay inside the resolved tool folder — a symlink
   inside the folder cannot reach a sibling folder.

## Tool URLs

The root is identified by a token derived from its realpath.
`/apps/html-render/tool/<token>/<rel>`
recomputes the token from the current settings and 404s on mismatch. An iframe
left open across a folder switch therefore fails loudly instead of executing a
same-named file from a different folder.

## Serving arbitrary HTML

Tools are the user's own files but treated as untrusted by the portal:

- Iframe sandbox: `allow-scripts allow-forms allow-modals allow-popups
  allow-downloads`. No `allow-same-origin`, so the tool gets an opaque origin
  and cannot read the portal session cookie, `data/`, or the parent DOM.
- Plain sub-resources (`<link>`, `<script src>`, `<img>`) load normally. A
  tool's `fetch()` back to the portal is blocked by CORS, and it cannot use
  `localStorage`, IndexedDB, or service workers. Tools must be self-contained.
- `X-Content-Type-Options: nosniff`, explicit `Content-Type` (unknown →
  `application/octet-stream`), `Referrer-Policy: no-referrer`,
  `X-Frame-Options: SAMEORIGIN`, `Cache-Control: no-store`.
- No directory listing. Dotfiles, traversal, and out-of-root symlinks are
  refused.
- 64 MiB response cap.

Trade-off: a tool that needs saved state cannot have it. Open such a tool
directly in a browser instead of loosening the sandbox for everything.

## Portal pages

`Content-Security-Policy: default-src 'self'; style-src 'self'; script-src
'self'; frame-ancestors 'none'`. No inline script or style, so the policy needs
no nonce.

## Frontend

- No `innerHTML` with dynamic content; paths and names go through `textContent`.
- The iframe `src` is built from the root token and the relative path, both
  server-derived, never from raw input.
- Browser preferences (theme, and the calculator's mode, word size, signed
  flag, and memory) live in `localStorage`. They are not secrets. They are
  parsed defensively and validated field by field, so a tampered record can only
  change calculator display state in that browser; it cannot reach the server,
  the session, or another app's state.

## Secrets

- `data/secret_key`: generated on first start, mode `0600`, gitignored with the
  rest of `data/`. `WEBTOOLS_SECRET_KEY` overrides it.
- No other secret exists.

## Known limits

- Any local process can read `data/`. This is a local tool, not a multi-tenant
  service.
- No CSRF token: mutations are JSON-only, `SameSite=Lax` blocks cross-site form
  posts, and no mutation is a `GET`.
- No login rate limiting.
- TOCTOU: a path is verified with `realpath`, then opened. A local attacker who
  can swap a symlink in that window wins. Out of scope for a single-user host.
