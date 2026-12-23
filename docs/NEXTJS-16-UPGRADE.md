# Accounts website: Next.js 12 → 16 upgrade

Part of the NMEDUSA-175 upgrade set. The accounts self-service site (sign-in,
registration, recovery, verification, settings) ran on Next.js 12.1.6, which is
years past end of support. This moves it to Next.js 16.5.3 on React 19.

## Why 16 and not 15

Both 15.5.x and 16.x carry the current security fixes. The 15.x line stops
getting security updates on **31 January 2027**, so landing on 15 would mean
upgrading again within weeks — the same "unsupported software" problem this
audit exists to end. 16.x is the maintained line, so we take the one, durable
step. It is a bigger change (React 19, a toast-library rewrite, new lint
tooling), which is why this is a draft to be tested on staging first.

## What changed

- `next` 12.1.6 → **16.5.3**, `react`/`react-dom` 17 → **19.2**, `@types/react`
  17 → 19 (added `@types/react-dom`).
- **Dropped unused dependencies:** `styled-components`, `@types/styled-components`,
  `react-is`, `classnames` — none were imported anywhere in the app source — and
  deleted `.babelrc` (it only existed for styled-components SSR, and its presence
  forced Next onto Babel instead of its own compiler).
- **`@ory/themes` removed.** It was used only by the demo `pages/admin.tsx` and
  pinned React 17 + styled-components 5, which blocked React 18/19. That page now
  uses plain HTML with the existing stylesheet classes.
- **`react-toastify` 8 → 11.** v11 removed the `bodyClassName` prop, so the custom
  toast skin (NMEDUSA-107) now styles the default `.Toastify__toast-body` node
  directly. The `toastClassName`, `icon` and `closeButton` APIs the app relies on
  are unchanged.
- **`next/link`** migrated off the legacy `<Link><a/></Link>` form (removed in
  Next 16) to the modern single-element form, in six places.
- **`next.config.js`:** `experimental.outputStandalone` → top-level
  `output: "standalone"`; the image optimizer stays off as
  `images: { unoptimized: true }` (was `loader: "custom"`), keeping NMEDUSA-173.
- **Linting:** `next lint` was removed in Next 16, so linting moves to the ESLint
  CLI with an ESLint 9 flat config (`eslint.config.mjs`). The design-reference
  folder `claude-design/` and `rollup.config.js` are excluded (not app code).
- **Ory API route:** the proxy's `config` (`{ api: { bodyParser: false } }`) is now
  a literal export instead of re-exported from `@ory/integrations`, which Next 16
  (Turbopack) requires.
- Removed the `brace-expansion` override: pinned to 5.0.7 it broke ESLint's
  bundled minimatch (which needs the 1.x/2.x function export). Dropping it lets
  each minimatch resolve a compatible, still-ReDoS-patched version (1.1.22 / 5.1.x).
- `@ory/client` and `@ory/integrations` are React-agnostic and were left at their
  current pins, to keep the sign-in-critical surface small.

## Validated in the container

- `npm run build` (Next 16, Turbopack): compiles; produces the standalone
  `server.js` the Dockerfile ships; no Babel, no styled-components.
- `npx tsc --noEmit`: clean.
- `npm run lint`: 0 errors (7 warnings, all pre-existing patterns: `<img>` usage,
  anonymous default exports in config, one effect-deps note).

## Not done here (follow-up)

- `react-hooks/set-state-in-effect` is a new Next-16 rule flagging a working but
  dated pattern in the sign-in forms; kept as a warning. Modernising those effects
  is a separate task, not part of a security upgrade.
- A second upgrade to Next 17 is not needed yet; 16.x is maintained.

## Breaking changes / risk

Sign-in runs through this site, so the risk is a flow that compiles but misbehaves
at runtime (a toast that looks wrong, a link that doesn't navigate, the cookie
dedupe in the Ory proxy). The build and types pass, but runtime behaviour must be
checked on staging before production.

## Rollback

Revert the merge (or the deploy pin in micro-services). The image is a normal
`next build` standalone, so an older image rolls back cleanly; no data or schema
changes are involved.

## Staging test list

1. Sign in with email + password (accounts.staging.nirah.nl) — success and a wrong
   password (error toast shows, styled as before).
2. Register a new account; confirm the verification step and the recovery flow.
3. Social login buttons render and start their flow.
4. The settings page: profile, password, passkeys/2FA sections render and save.
5. Toasts: an error toast appears top-centre, styled, dismissable, auto-closes.
6. Links: "Forgot password?", "Sign up", "Sign in", "Back", "Use a different
   account" all navigate.
7. The Ory proxy still strips stale host-only cookies (no "security violation" on a
   returning browser) — NMEDUSA-106.
