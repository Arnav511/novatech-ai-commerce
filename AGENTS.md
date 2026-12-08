# Shopping platform

Build the approved cart-only India storefront incrementally. Read docs/product-requirements.md, docs/requirements-review.md, docs/technical-planning.md and docs/system-design.md before changing scope. Cite applicable requirement IDs in changes and verification evidence.

- Stay within the requested milestone. Do not implement unrelated features or prebuild future tables. The owner directs visual design.
- Use strict TypeScript, @/ imports, App Router Server Components by default and Tailwind. Keep client islands small. Route Handlers validate requests. Services coordinate pure domain rules and server-only infrastructure. Use PostgreSQL and Drizzle when persistence work begins.
- Validate external data, parameterize queries and isolate guest data. Never trust model output as authority. Keep credentials, sensitive prompts and local environment files out of source, logs and client bundles. Use deterministic AI substitutes in CI.
- Install only needed, approved dependencies with npm and commit the lockfile. No paid calls, provisioning, deployment or pushes without explicit approval.
- Use Node from .node-version and npm from package.json. Run npm ci, npx playwright install chromium, npm run check and npm run test:db with an isolated loopback TEST_DATABASE_URL. On Windows use npm.cmd where required. For installed Edge set PW_CHANNEL=msedge.
- Done means acceptance checks pass, errors and gaps are disclosed, the diff stays scoped and docs/codex-log.md records observed evidence. Release requires Q1–Q8 and owner approval.
