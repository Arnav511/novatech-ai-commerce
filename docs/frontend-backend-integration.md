# NovaTech integration readiness · M7.6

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
