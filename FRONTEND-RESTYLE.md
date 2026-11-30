# Frontend restyle progress

## Final status

The frontend restyle is complete for the shared application surfaces covered by this pass. Changes are limited to `web/` UI code and preserve the existing API and project branding.

Completed:

- Refined the authenticated shell, public shell, header, sidebar, and section-page layout with consistent spacing, borders, surfaces, focus states, and responsive behavior.
- Restyled the authentication layout with a responsive split presentation, branded surface treatment, and a contained form panel.
- Restyled the 401, 403, 404, 503, and general error pages with shared responsive cards, status colors, and accessible contrast.
- Refined the setup wizard surface and background treatment.
- Added the shared typography smoothing and text-selection styling in `web/src/styles/index.css`.
- Added a consistent page surface treatment to the remaining authenticated console views:
  dashboard analytics, channels, API keys, users, usage logs, models, redemption codes,
  subscriptions, request processing, task plugins, system information, and system settings.
  Existing tables, filters, drawers, dialogs, and responsive card views remain the source of
  interaction behavior while the surrounding surfaces now share the same restrained border,
  radius, background, and shadow language.
- Routed the system information role badge through the existing `Root` translation key.
- Finished the remaining public, authentication, legal, chat, chat-link, and playground
  surfaces with the same responsive page-surface treatment, including theme and language
  controls on the authentication layout.
- Added a restricted sandbox to the authenticated chat iframe while preserving its existing
  camera and microphone permissions.

## Validation

- `bun install --frozen-lockfile` — passed.
- `bun check -b` — passed.
- `bun run build` — passed (Rsbuild completed successfully).
- Targeted oxlint on the seven changed source files — passed after adding the chat iframe
  sandbox attribute.
- Targeted oxlint on the changed files (including shared data-table surfaces) — passed.
- The focused `mobile-layout` usage-log regression test passed. Other selected component tests
  require the repository's browser test environment and fail before rendering because `window`
  and `localStorage` are unavailable in the default Bun runner.
- `bun run lint` — still reports pre-existing repository errors (including `scripts/sync-i18n.mjs`,
  `src/assets/*.tsx`, and other untouched legacy files); no lint errors were introduced in the
  changed files.

## Known repository issue

The full `bun run lint` remains blocked by pre-existing errors in files outside this change:

- `web/scripts/sync-i18n.mjs`
- `web/src/assets/*.tsx`

Those existing lint errors were not changed as part of this frontend restyle.
