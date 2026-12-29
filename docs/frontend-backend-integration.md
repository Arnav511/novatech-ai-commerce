# NovaTech frontend and backend integration · M10B.1

## 29 December 2026 · Local candidate

The dedicated `integration/novatech-release` worktree combines these checkpoints. The M7.6 handoff below predates the freeze. Its working-tree inventory and suggested merge steps are historical.

| Role | Verified Git revision |
| --- | --- |
| Backend, first parent · `codex/semantic-hardening` | `93a63ec51a85a419be980ed9be008a844aad7642` |
| Frontend, second parent · `manual/frontend` and annotated `frontend-m7.6-freeze` | `226789db89db3a534eb2f753bf4b46a66f8e16c2` |
| Common ancestor | `2590fce6cbb31a7307b4e9776790baee3e8c5183` |

The branches diverged by 11 backend commits and one frontend commit. The backend changed 68 paths and the frontend changed 179, with 318 files in the frozen frontend tree. The four overlapping files required two manual resolutions.

- **C4–C6, S1–S5, A2.** Git combined `src/domain/assistant.ts` and `src/services/assistant/tools.ts`. A verified candidate carries optional model and known variant colour. The existing `card()` projection removes ranking evidence. The 39 media identities match the 30-product release fixture, including 25 public images and 14 local development concepts. The production build uses shared or labelled fallback artwork for unavailable concepts. All 79 public NovaTech files, the gallery, listing-only Suspense boundary and display helper re-exports are unchanged from the freeze.
- **A1–A4, G1–G3, Q1–Q3, Q5.** Resolved `src/features/guide.tsx` by retaining Nova’s lazy panel, conversation hook, status and review components. Shared `GuideAccessState` and `GuideResult` replace temporary types. Advice appears and is announced only for a matching SKU on that turn. Results remain in server order. Text-only lessons use the server’s label. The server controls access, expiry, consent, stock, price, intent, confirmation proof and cart revision. The panel preserves the operation UUID during denial, retries an uncertain attempt with its original body and key, and uses read-only receipt lookup after dismissal or reload.
- **Q7–Q8.** Interleaved the new sections in `docs/codex-log.md` chronologically and kept the shared history once. See [the integration results](codex-log.md#m10b1) for observed failures, fixes and limitations.

## Run this local checkout

Use fresh PowerShell 7 terminals. The integration-only PostgreSQL 17 cluster is on 127.0.0.1 port 55471. Its data and credentials are ignored local files. Keep this cluster separate from both source worktrees. The commands below assume the prepared checkout, installed dependencies and verified production build. Run the first block to start the cluster if needed.

```powershell
Set-Location -LiteralPath 'D:\Build With Codex\AI E-Commerce Integration'
pg_ctl -D .env.pg17 status
if ($LASTEXITCODE -ne 0) {
  pg_ctl -D .env.pg17 -o "-h 127.0.0.1 -p 55471" -l .env.pg17/server.log -w start
  if ($LASTEXITCODE -ne 0) { throw 'Private PostgreSQL startup failed' }
}
npm.cmd run start -- -H 127.0.0.1 -p 3410
```

Open [the storefront](http://127.0.0.1:3410). This uses the 30-product development database and leaves AI disabled. Port 3000 was occupied. To inspect development-only artwork, stop this server and use `npm.cmd run dev -- -H 127.0.0.1 -p 3410` instead.

For the interactive offline simulator, keep PostgreSQL running. Use the test role in a fresh terminal. The supplied Playwright helper starts its own server on 127.0.0.1 port 3210, prepares the release fixture, redeems a one-time tester invitation privately and pauses in the opened browser. Stay in that window. Resume the Playwright inspector to finish. Run only one browser fixture at a time.

```powershell
Set-Location -LiteralPath 'D:\Build With Codex\AI E-Commerce Integration'
$env:TEST_DATABASE_URL = (Get-Content -LiteralPath .env.m10-test) -replace '^TEST_DATABASE_URL=', ''
pwsh -NoProfile -File .\review\m7\nova\preview.ps1
```

Try “Gaming mice up to 6000”, “I prefer lighter mice”, “Is the expensive one worth it?” and “Show me something cheaper.” The local simulator uses deterministic interpretation and curated answers. It can decline general questions. For the integrated mock HTTP shopping and general education rehearsal use the same test shell after closing the simulator.

```powershell
$env:PW_GUIDE_HTTP = 'advice'
try { npm.cmd run test:e2e -- --headed }
finally { Remove-Item Env:PW_GUIDE_HTTP -ErrorAction SilentlyContinue }
```

## Reproduce on another machine

1. Check out this merge with Git. Use Node 22.18.0, npm 11.13.0, PostgreSQL 17 and PowerShell 7. Run `npm.cmd ci` and `npx.cmd playwright install chromium`. Keep provider, evaluation, hosting and operator variables unset.
2. Follow [the local catalog instructions](../AGENTS.md) on a new isolated loopback cluster. Use empty `shopping_dev` and `shopping_test` with separate non-superuser owners. Precreate `shopping_release_test` for the test owner so the release setup needs no cluster-wide database creation right. Do not reuse a populated database.
3. Use the checked-in `.env.example` as a template for an ignored `.env.local`. Supply the local `DATABASE_URL` for `shopping_dev`, `CART_ORIGIN=http://127.0.0.1:3410`, a locally generated stable 32-byte random hex `CART_SECRET`, `AI_ENABLED=false` and `ASSISTANT_MODE=disabled`. Export the test role’s `TEST_DATABASE_URL` separately to the test shell, targeting `shopping_test` on 127.0.0.1. The optional ignored `.env.m10-test` used above contains that single assignment. Never distribute either file.
4. On those fresh fixtures run `npm.cmd run db:migrate`, `npm.cmd run db:seed`, `npm.cmd run db:publish-release` without remote flags, `npm.cmd run test:db`, `npm.cmd run test:release` and `npm.cmd run build`. Use the launch commands above with the new working directory and cluster path. Leave the test URL explicitly exported when running the preview. Its fallback assumes the same local role can access both databases.
5. For a runnable handoff, pin the public repository link to the verified merge and include these setup steps and smoke commands. Omit local configuration, databases, dependencies, generated builds, browser profiles and private evidence. Publication, submission and evidence packaging require separate owner action.

## Offline limits and release gates

**P3–P5, A1–A4, Q1–Q2, Q5–Q8.** The real tariff and operator invitation cutoff remain closed at 00:00 IST on 29 December 2026. The mock uses an in-process symbol and a fixed tariff date of 20 December 2026 UTC. The marker cannot be sent by HTTP or environment configuration. The default network transport rejects marked permits. Only isolated test or release-harness callers use this path. Session, cart, proposal and quota clocks use real time. The synthetic meter has a finite 24-hour lifetime from process startup. Restart a long-running simulator to create a fresh fixture. No changes to the real schedule, prices, spending limits or authorizations.

The hosted assessment recognizes six states. Actual hosted responses remain disabled or temporarily unavailable. Mock consent confers no hosted consent. Hosted activation needs separate rate, accounting, issuer, consent, provider and deployment decisions. General education needs its own authorization. The local checks establish no live Q6 score, public release, full accessibility conformance, or Q8 approval.

---

## Historical M7.6 handoff

Rechecked both worktrees on 29 December 2026 after resuming. Both HEADs and the four overlapping paths were unchanged. The backend had no tracked edits. No merge performed.

| Checkout | Ref | HEAD |
| --- | --- | --- |
| AI E-Commerce Frontend | `manual/frontend` | `2590fce6cbb31a7307b4e9776790baee3e8c5183` |
| AI E-Commerce Website | `codex/semantic-hardening` | `93a63ec51a85a419be980ed9be008a844aad7642` |

The common ancestor is the frontend HEAD. Committed distance is 0 frontend-only and 11 backend-only commits across 68 files. The backend includes M8.2E.8D at `b81ad8b696a339195b602417af81fe1585db6e81` and the newer M10A.2 configuration isolation. A comparison of commits alone misses the entire premium storefront.

## Preserve before integration

- Frontend at entry had 32 tracked edits (26 source, five tests and the evidence log) plus 270 untracked files. These included 34 under `src` covering search, catalog, guest lists, overlays, motion, P01–P07 and cart, four browser specs, 80 public files, 21 docs/design files, 128 reference files under `NovaTech/` and three preview files. M7.6 also adds `src/features/nova/`, `tests/e2e/nova.spec.ts` and this note. Keep review recordings, secret files, concept approvals and reference archives out of a source commit. Review the untracked runtime art, route handlers and styles explicitly.
- Backend had no tracked edits. Its untracked skill directories, nested workspace, financial evidence, design references, screenshots, preview and skills lockfile belong to that checkout.
- The final frontend inventory has 34 tracked edits and 277 untracked files. In addition to the entry inventory, preserve the three Nova modules, `src/domain/catalog-display.ts`, `src/features/catalog/listing-loading.tsx`, the Nova browser tests and this document. The listing fallback moved from `src/app/products/loading.tsx` into the listing page’s Suspense boundary. Bringing back the segment-wide fallback would hide the standalone product gallery on first paint.
- Preserve each working tree independently. After owner review, inventory with `git status --short` and `git ls-files --others --exclude-standard`, retain a private backup including untracked material and commit a reviewed frontend snapshot on its own branch. Refresh both IDs and the shared-path list. In a **new worktree** create a dedicated integration branch from the reviewed backend commit and apply the reviewed storefront changes there. Never replace either source tree wholesale.

## Four overlapping paths and ownership

The M7.6 performance pass also extracts the existing display helpers into `src/domain/catalog-display.ts` and re-exports them from `src/domain/discovery.ts`. Preserve both files together. The inspected backend revision did not modify that module.

| Path | Resolution on the future integration branch |
| --- | --- |
| `src/domain/assistant.ts` | Keep backend schemas, context, preferences, access states, optional advice and missing quantity. Retain the frontend optional model and colour identity on candidates. |
| `src/services/assistant/tools.ts` | Keep eligibility, ordering, stock and evidence on the server. Carry the two image identity fields from the frontend through verified candidates and the public card projection. Check that private evidence stays server-only. |
| `src/features/guide.tsx` | Keep the Nova shell, conversation hook and same-turn RecommendationNote presentation. Replace the temporary UI intersections with the backend types. Preserve host-disabled handling, status announcements and original operation recovery. |
| `docs/codex-log.md` | Keep both chronological evidence streams and add separate integrated results. |

The backend owns dispatch, access, redaction, consent, summary, selection resolution, education, catalog facts, ranking, guest isolation, proposals, receipt verification and cart mutation. The frontend owns P08, tour, draft and bounded in-memory history, selection prompts, imagery and manual showroom/comparison handoffs. Also review indirect dependencies in the locally changed cart service, domain and catalog queries, and the backend Playwright configuration. No new endpoint or persistence contract is required for this presentation.

## Contract checks and blockers

- A1–A2. Both versions use session status and redemption, turns with prior turn, optional inspected SKU and cart revision, context reset and session termination. Keep `matches | clarify | noMatch | cart | proposal | added | canceled`. The backend supports optional `advice`, `missingQuantity`, `resultPosition` and a bounded summary. Preserve array order and attach advice only to that turn’s exact SKU. Test the existing `tests/advice-http` assertions for reason and optional trade-off together. Education can be a text-only match or clarification. The server puts “General guidance” in the text itself. No prose classification or HTML rendering.
- A3–A4, G2–G3, Q1–Q2. Selection stages a read-only message. Only an explicit unambiguous authorized instruction can use direct addition. Use server-issued review identity, proof, revision, quantity and expiry. Superseding turns, stale terms, cancellation, expiry and an uncertain decision must retire the old controls. Retry with the identical key and body, or after dismissal use the original UUID for read-only recovery. The guest cart stays server-authoritative.
- M10A.2 defines six assessment states. Its actual hosted HTTP projection is closed and returns disabled or temporarily unavailable. Hosted invitations, consent versioning, finance, issuer, provider transport and live education still require backend and owner work. Existing local mock consent is not hosted consent.
- The frontend's operator invitation cutoff and `standard-20261213` campaign window ended at midnight IST, 29 December 2026. The ordinary isolated Playwright simulator still works. The campaign-dependent database, conversation and mock-HTTP checks require an approved current test policy or maintained offline clock fixture. Do not extend dates or activate live dispatch as part of frontend integration.

## Post-integration test matrix

| Requirements | Evidence required on combined revision |
| --- | --- |
| S1–S5, C4–C6 | All three non-AI starters, autocomplete, release catalog, exact variants, fallback art, comparison, filters, URL and history |
| A1–A2 | Real integrated offline discovery, refinements, position two, recommendations, trade-offs, price alternatives, education, no-match, clarification, inspection and ordered comparisons |
| A3–A4, G1–G3 | Direct and proposed paths, missing quantity, price/stock/revision changes, rejection, duplicate confirmation, interruption by education, lost response and read-only recovery with exactly one committed change |
| Q1–Q3, Q5 | Two guests, restricted and stopped modes, processing consent, expiry, network loss, manual fallback, keyboard, touch, screen-reader review, zoom and axe |
| Q4, Q6–Q8 | Lint, strict types, build, unit, isolated PostgreSQL, conversation and release suites, backend HTTP scenarios and cold mobile measurements. Record new evidence and obtain separate release approval. |
