# Codex evidence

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
