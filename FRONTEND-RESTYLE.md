# Frontend restyle progress

## Final status

The frontend restyle is complete for the shared application surfaces covered by this pass. Changes are limited to `web/` UI code and preserve the existing API and project branding.

Completed:

- Refined the authenticated shell, public shell, header, sidebar, and section-page layout with consistent spacing, borders, surfaces, focus states, and responsive behavior.
- Restyled the authentication layout with a responsive split presentation, branded surface treatment, and a contained form panel.
- Restyled the 401, 403, 404, 503, and general error pages with shared responsive cards, status colors, and accessible contrast.
- Refined the setup wizard surface and background treatment.
- Added the shared typography smoothing and text-selection styling in `web/src/styles/index.css`.

## Validation

- `bun install --frozen-lockfile` — passed.
- `bun check -b` — passed.
- Targeted oxlint on the changed files — passed.
- `bun run build` — passed in the writable workspace (Rsbuild completed successfully).

## Known repository issue

The full `bun run lint` remains blocked by pre-existing errors in files outside this change:

- `web/scripts/sync-i18n.mjs`
- `web/src/assets/*.tsx`

Those existing lint errors were not changed as part of this frontend restyle.
