# Codex evidence

## 11 December 2026 · Owner refinement of eb8b8c2

S1, S2, Q3. Grouped desktop links, added translucent reflections and inset highlights, separated tile imagery and replaced the opaque selected fill. Used Next Image fill with cover for the stage and contain for previews. No artwork or dependencies changed. Recorded five future purpose images in the design notes.

Used local source inspection, patches, PostgreSQL and Edge screenshots. Model and effort unavailable. npm run check passed lint, types, 11 unit tests, build and four browser tests with axe. Six isolated PostgreSQL tests passed. The capture harness changed lazy loading before hydration. Replaced that mutation with detached preloads and reran lint, types and the visual project successfully without aspect-ratio or hydration warnings. Verified final tile clearance above the fixed bar at five widths, stable glow toggle geometry and inspected desktop, phone and scrolled captures under review/m3.1/refined. Remote CI and physical devices unverified.

**M3.1 follow-up verification · 10 December 2026.** The first dedicated development screenshot test timed out waiting for lazy images offscreen. Enabled eager loading in the capture harness only. Lint, type checking and PW_VISUAL=1 npm run test:e2e then passed. Reviewed 18 PNGs under review/m3.1 including five viewport widths, three full pages, manual showcases, desktop/mobile menus, focus, hover, scroll and both glow states. Verified unchanged dock geometry and no page overflow at tested sizes. Local screenshots and owner references are excluded from the checkpoint. Visual approval remains with the owner.

## 10 December 2026 · M3.1 implementation and verification

**Scope and capabilities.** S1, S2, Q1, Q3, Q7. Used local file and Git inspection, actual reference image viewing, built-in ImageGen, WebP preparation, TypeScript and CSS edits, PostgreSQL tools, Playwright Edge screenshots and axe. Actual Codex model, effort and selection rationale were not observable. The planning entry below preceded edits.

**Changes.** App layout, homepage and features/store share navigation, category records, input state and the fixed dock. Added a minimal products destination and bound use-case predicate in the server repository. Added global tokens, CSS perspective and motion, seven provisional WebPs, lucide-react 1.89.0, browser checks, CI database setup and design notes. Next dev appended local framework guidance to AGENTS.md. No API calls for shopping, microphone access, sidebar or later sections.

**Environment.** No permanent server was listening on the default port. Created a separate password-protected PostgreSQL 17 cluster under LocalAppData/NovaTech-M3-PG17 on loopback 55443. Separate shopping_dev and shopping_test databases share a local role. Credentials stay in ignored .env.local. Applied db:migrate and db:seed. After interruption the local cluster needed restarting. Sandbox EACCES and Edge launch restrictions required outside-sandbox local verification.

**Visual review.** Compared the reference against desktop, tablet, phone, menu, dock and showcase captures. Preserved the large italic gradient heading and right-hand illuminated stage. Moved the planet below the mobile copy, darkened the backdrop behind products and shortened the desktop hero and dock to expose categories. The stage uses a single raster per showcase, with residual transparency, a Next development aspect-ratio warning and less spatial detail than dedicated 3D models. Lighting in the artwork remains when CSS glow is off. No frame-rate benchmark or manual screen-reader audit.

**Production checks.** Initial navigation passed but axe flagged a missing mobile Shop name and mismatched AI labels. Added a stable Shop name and let disabled AI buttons expose their visible text. npm ci, 6 integration tests using the isolated test URL, npm run check (lint, type checking, 11 unit tests, production build and 4 Edge desktop/mobile tests including serious/critical axe checks) passed locally. No glow labels in 12 production JS files. Remote CI remains unverified.

## 10 December 2026 · M3.1 plan before implementation

S1, S2, Q1, Q3, Q7. Inspected the approved WebP, project documents, M2 repository and dependencies. Preserve the transparent header, left gradient headline, right glass platform and planetary lighting. Only the synthetic placeholder exists as a standalone asset. Prepare provisional isolated renders, separate CSS atmosphere and reusable navigation, showcase, tile and shared entry components. Use CSS motion and Lucide icons. Stack hero and scroll categories on small screens. Verify database destinations, keyboard and touch, reduced motion, build boundaries and axe. Compare five viewport captures, menu, focus, scroll and glow states before refinement.

## 10 December 2026 · M2 implementation and verification

**Objective and plan.** Starting at 7614867, review C1–C6, S2–S5, Q1, Q3 and Q7, isolate local PostgreSQL, migrate the six catalog tables, publish six synthetic products and prove same-SKU reads and rollback. Reviewed repository documents, source, tests and owner WebP. Recorded visual decisions in docs/design/ui-ux-design.md without changing the shell.

**Observed work.** Used Git and PowerShell inspection, image viewing, package installation, patch editing, migration generation, PostgreSQL tools, Vitest and Playwright. Active model, effort and selection rationale were not observable. Changed package files, .env.example, AGENTS.md, drizzle.config.ts, drizzle/, catalog/six.ts, public/products/placeholder.svg, scripts/catalog.ts, src/domain/catalog.ts, src/services/catalog.ts, src/server/db/ and catalog and connectivity tests. Promoted pg 8.23.1 to runtime. Installed pinned drizzle-orm 0.45.4, drizzle-kit 0.31.11 and tsx 4.23.15.

**Decisions.** Stable source-derived UUIDs, bigint paise, typed relational facts and a shared product or SKU predicate. Drizzle Kit initially failed serializing a bigint default. Changed the revision default to SQL 1 and regenerated with drizzle-kit generate --name=catalog. Added cycle and leaf checks in migration SQL. The small catalog selects matching rows in SQL then groups and sorts in memory. The importer accepts only the project placeholder and fixed M2 dictionaries. No full-text interface, customer data or later milestone tables.

**Verification.** No server responded on 5432. Used initdb, pg_ctl and createdb on temporary loopback clusters at 55441 with separate shopping_dev and shopping_test databases. npm.cmd run db:migrate and two db:seed runs succeeded. Test setup migrated the fresh test database. npm.cmd run test:db passed six tests including reimport, price revision isolation, transaction rollback and same-SKU filtering. Stopped both clusters. No persistent service configured. An earlier sandboxed standalone tsc invocation stalled. The subsequent npm.cmd ci --prefer-offline --no-audit --no-fund and npm.cmd run check with PW_CHANNEL=msedge passed lint, type generation, strict type checks, 11 unit tests, production build and two viewport smoke tests including axe. npm warned about legacy esbuild-kit dependencies and the known ESLint 9 support issue. Remote CI and full release verification remain pending.

## 9 December 2026 · Planning and Design handoff to M1

**Objective and traceability.** Establish a reproducible local shell and check pipeline for S1, Q1, Q3 and Q7. These checks cover the foundation only. Product behavior and full release gates remain future work.

**Observed capabilities.** Repository and environment inspection, official documentation lookup, dependency resolution, patch editing, local shell execution, PostgreSQL, Vitest and Playwright diagnostics. Actual Codex model and effort were not exposed. Selection rationale is unknown. The design's suggested settings are recommendations only.

**Changes.** Recorded owner approval, preview conditions and P6 capacity. Added root App Router shell, strict TypeScript alias, Tailwind, server-only environment validation, PostgreSQL connectivity test, browser accessibility checks, GitHub Actions and AGENTS.md. No catalog schema or final UI.

**Environment and commands.** Checked node -v, npm.cmd -v, npm.cmd view next version engines, pg_isready and docker info. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation) requires Node 20.9 or newer. Used [Node LTS](https://nodejs.org/en/about/previous-releases) 22.18.0 and npm 11.13.0. Registry DNS failed in the sandbox. Retried with approved access using npm.cmd install -E and -DE. See package.json for exact direct pins. Registry reported ESLint 10.16.0 and TypeScript 7.0.2. Selected TypeScript 5.9.3 for the tested tooling and ESLint 9.39.5 for React and jsx-a11y peer ranges. npm warns ESLint 9 is unsupported. Recheck plugin support before upgrading.

**Local verification.** Docker Desktop daemon unavailable and no response on local PostgreSQL 5432. Used installed PostgreSQL 17.5 with initdb, pg_ctl and createdb for a disposable loopback cluster on port 55439. npm.cmd run test:db passed one parameterized query and the cluster was stopped. For ongoing use, create a dedicated local shopping_test database with password authentication and export TEST_DATABASE_URL as illustrated in .env.example. Avoid production credentials.

With PW_CHANNEL=msedge, npm.cmd run check passed ESLint, Next type generation, tsc --noEmit, one Vitest configuration check, production build and two Playwright tests with axe at 1280 and 360 px. Browser tests start the production server. Mobile coverage here is emulation. No remote Actions run, paid call, deployment or manual accessibility certification.

**Failure proof.** A temporary Vitest assertion expecting 1 to equal 2 made npm.cmd test exit 1. Removed the temporary file. npm.cmd ci --prefer-offline --no-audit --no-fund installed 407 packages from the lockfile. The full npm.cmd run check passed again. Reviewed git diff --cached --stat and git diff --cached --check. This was a clean dependency reinstall in the working tree, not a second checkout.

**Reproduction.** Use npm ci and npx playwright install chromium, then npm run check and npm run test:db with the isolated environment variable. npm run dev serves development. npm run build followed by npm start serves production. Individual checks are npm run lint, npm run typecheck, npm test and npm run test:e2e after build.
