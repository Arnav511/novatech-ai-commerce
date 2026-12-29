# NovaTech storefront review

## M7.6 · 29 December 2026 · Nova and integration readiness

- [x] P08, S3 · Read both worktrees, the handoff and the committed backend at `93a63ec`. See [integration readiness](frontend-backend-integration.md). No merge or backend edits.
- [x] P01–P08, Q3–Q4 · `src/features/{store,guide,tour}.tsx`, `src/features/nova/`, `src/app/{layout.tsx,globals.css,guide.css}`. Load the Guide, character, styles and tour on demand. Check the floating and expanded Guide, small-screen sheet, portrait restore button, hide control, contextual tour, focus, draft, bounded history, latest control, display preferences and keyboard-aware review.
- [x] A1–A4, G3, Q1–Q2, Q5 · Preserve invitation, consent, exact result order, product links, comparison, explicit selection prompts and server decision paths. Reconcile the original operation on interruption. Verify all three catalog starters separately without assistant traffic.
- [x] P08, Q3 · `tests/e2e/nova.spec.ts` adds deterministic UI coverage. Check advice and missing quantity against test-only responses, stale review dismissal, disabled access, consent, expiry, drafts, tour progress and the three starters. Keep the Guide, release and cart journeys on their original services.
- [x] C6, S3 · Assert human-readable discovery variant labels in `tests/e2e/assistant.spec.ts` and `nova.spec.ts`. In `tests/e2e/search.spec.ts` wait for the mobile drawer before editing the price.
- [x] Q4 · Keep catalog validators out of the shared browser bundle via `src/domain/catalog-display.ts`. Keep the same public exports and INR values in discovery, search, comparison, Nova and the drawer.
- [x] Q4, S2 · Restrict the existing catalog loading shell to `src/app/products/page.tsx` via `src/features/catalog/listing-loading.tsx`. Confirm the standalone gallery is visible on the first contentful paint. Preserve listing and inspection URLs.
- [x] Q4 · `npm.cmd run benchmark -- 60 mobile` passed 10/10 on each route. Maximum LCP was 2,016 ms home, 2,360 ms listing and 1,924 ms detail. The [log](codex-log.md) retains the earlier misses.
- [x] P08 · Visually inspected the single local desktop and mobile review in `review/m7/nova/NovaTech-M7.6.mp4`. The middle chapter is marked as a presentation fixture.
- [x] Inspected 320, 360, 390, 430, 768, 820, 1024, 1280, 1440 and 1672 px, short 320 × 373 viewport and Chromium 200% zoom. See [evidence](codex-log.md) for commands and the local preview.
- [x] Resumed verification · Build, lint, TypeScript, 53 unit, 60 full browser and four release cases passed. Rechecked 30 affected cases and all four release cases after extracting display helpers, then 10 affected navigation cases after scoping the loading shell. The invited simulator smoke test also confirmed all three release-catalog starters work independently of AI.
- [ ] Integrated backend verification awaits the reviewed integration branch. Campaign-dependent database, semantic and mock HTTP checks require a current approved test policy. Hosted AI, live education, physical-device and screen-reader sign-off remain outstanding.

## M7.5.1 · 28 December 2026 · consolidated refinement

- [x] S1–S3, Q3, Q5 · Compare `review/m7/search` and `review/m7/store` with the unmodified checkout before edits. Test ordinary search on `/`, header search and `/products`. Inspect the 16 queries, result order, reopening with delayed requests and A → B cancellation in `review/m7/refine`. See [audit findings](codex-log.md). Added coverage to `tests/e2e/search.spec.ts`.
- [x] P01–P05 · `features/navigation.tsx`, `features/catalog/{search-preview,suggestions,filters,filter-panel,price-range}`, `app/{search,storefront}.css`. Check menu hover, arrows, Home and End, highlighted previews, skeletons, narrow listing search, precise INR inputs, synchronized handles, collapsible facets, URL chips and sticky drawer actions.
- [x] P06, C6 · `features/catalog/{gallery,gallery-fit,product-media,product-detail,comparison}`, `app/showroom.css`. Check measured photo framing, illustrative setup label, zoom and pan, SKU-specific swatches, grouped facts and differences.
- [x] P07, G1–G3 · `app/bag.css`. Verify saved products, drawer edits, quantity limits, remove, undo and `/cart` using the existing operation and confirmation paths.
- [x] Q3 · Reviewed search and catalog at 320, 360, 390, 430, 768, 820, 1024, 1280, 1440 and 1672 px. Check desktop and phone footage at `review/m7/refine/NovaTech-M7.5.1.mp4`. The local preview uses synthetic data and may show labeled concepts.
- [ ] Physical keyboard and assistive technology review on devices. Typo correction, inferred attributes and free-form budget parsing are outside the current keyword contract. No artwork approval or M7.6 work.

## M7.3–M7.5 local review · 28 December 2026

- [x] Start at [the storefront](http://localhost:3000/) and try the Shop and Purpose panels with pointer, keyboard and touch. Check the home suggestions, shopping tools, saved variants, history and [catalog](http://localhost:3000/products).
- [x] Follow Keyboards → filter and sort → Orbit 75 → gallery → variant → wishlist → compare with Ledger Full → add → quantity and colour edits → remove and undo → [full cart](http://localhost:3000/cart) → continue shopping.
- [x] Checked 320, 390, 430, 768, 820, 1024, 1280, 1440, 1672 and 1920 px. Ran the new `tests/e2e/premium.spec.ts`, updated the direct-sort assertion in `tests/e2e/discovery.spec.ts`, checked axe and release fixtures. See [verification and performance evidence](codex-log.md).
- [x] Local review recording at `review/m7/store/NovaTech-M7.3-M7.5.mp4` (desktop and phone, 91 seconds). Development previews can include labeled concept images.
- [ ] Owner review of these milestones and pending artwork. Physical phone keyboards and screen readers remain manual release checks. Deals and New Drops need supported catalog fields.

## 28 December 2026 · M7.5 · P07 (G1–G3, A3, Q3, Q5)

- [x] CartProvider, drawer, shared useModal, bag.css and CartContents on /cart. Server receipts still drive counts, edits, subtotal, retry and undo. Guest lists are independent of cart authority.
- [x] TypeScript and focused local Playwright passed at 1440 and 390. Verified keyboard fullscreen next, KB-BLUE add and both quantity directions, change to KB-BLACK, save, remove, undo and full cart. Corrected narrow concept label placement during visual inspection.
- [x] Checked cart failures and stock limits, uncertain-write reconciliation, guest restoration, refresh failure and recovery. Shared styles in `src/app/bag.css` and behavior in `src/features/cart/{cart,drawer}.tsx`.

## 28 December 2026 · M7.4 · P06 / comparison (S1–S5, C6, G1, Q3)

- [x] Shared showroom and media, SKU controls, grouped specifications and similar items in product-detail, gallery, inspect-product, inspection-dialog and showroom.css. Comparison supports the existing same-family pair, replacements, differences and explicit Guide handoff.
- [x] Local Playwright on /products?category=keyboards checked Orbit 75, fullscreen, illustrative setup, black selection, save, comparison with Ledger Full, Escape and recent order at 1440 / 390. TypeScript passed after narrowing the optional scene URL. Resolution and available catalog photography limit zoom and alternate angles.
- [x] Checked `/products/[id]`, intercepted inspection, full gallery, exact colour comparison, keyboard return, scroll restoration and shareable detail URL. Comparison and gallery reuse `features/overlay.tsx`.

## 28 December 2026 · M7.3 navigation, homepage and catalog

- [x] S1–S5, C6, Q3. Shared depth and glass in `src/app/storefront.css`, `features/home/use-depth.ts`, `navigation.tsx`, `store.tsx`, `display.tsx` and `home/home.tsx`. Check both disclosures, suggested filter destinations, shopping tools and the walkthrough. The approved reference governs the first screen. No deal or arrival metadata exists.
- [x] Browser-only public ID and SKU lists in `features/catalog/guest-lists.ts` and `library.tsx`. Re-resolve the exact option before offering cart actions. Verify persistence, storage denial, removal and clearing.
- [x] P02–P05. `app/products/` and `features/catalog/` cover filter counts, sticky controls, one-step sorting, progressive results, loading and recovery. Playwright exercised both menus, saving, tools, sorting and mobile filters. Removed an old positioning rule after the first purpose panel overflowed. Final integrated checks are recorded in the log.

## 28 December 2026 · M7.2 search and autocomplete

- [x] **P01, P05, S03 · S1, S3** · Shared the same combobox across `/`, header search, the expanded dialog, `/products` and floating or inline docks on details and cart. Replaced the separate expanded result list. Entry points are in `src/features/store.tsx`, `src/features/home/home.tsx` and `src/app/products/page.tsx`.
- [x] **S2–S5, C6** · `src/features/catalog/search-preview.ts` provides deterministic terms, family completions and a three-product shortlist from the existing public catalog. Check “key”, “rbi”, “Arena” and a nonsense query. Search text, category navigation and exact SKU inspection remain distinct. No schema, service or inventory changes.
- [x] **Q3, A3** · `src/features/catalog/suggestions.tsx`, `search-placement.ts`, `src/app/search.css`, `layout.tsx` and `discovery.css`. Verify arrow navigation, Enter with and without a selection, Escape retaining the query, clear, outside dismissal and an unsent Ask Nova draft. Resize and scroll with the panel open. Check both display preferences.
- [x] **Browser coverage** · `tests/e2e/search.spec.ts` and the expanded search case in `tests/e2e/novatech.spec.ts`. Review evidence is local in `review/m7/search/`, including the 23-second desktop and phone demo `M7.2-autocomplete.mp4`. See the [Codex evidence](codex-log.md).
- [ ] Future backend ranking and term intelligence can replace the preview provider. Confirm browser autofill overrides and real mobile keyboards on physical devices before release. No new art approved.

## 28 December 2026 · M7.1 homepage motion

- [x] **S1, C6 · `/`** · `src/features/hero-showcase.tsx`, `src/features/home/home.tsx`, `src/app/hero.css`. Keep the initial Gaming render immediate. Switch the selected control, headline, supporting text, lighting and product together when the requested scene is ready. Reuse cached scenes, ignore stale completions and retain the last good scene on failure. Keep production fallback art and the development concept boundary.
- [x] **S1, Q3, Q5 · Homepage and shared controls** · `src/features/home/use-depth.ts`, `src/app/motion.css`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/cart.css`, `src/features/store.tsx`. Share timing and easing, follow fine pointers with a damped spring and settle the foreground and glass separately. Preserve keyboard, touch and independent motion and glow settings. No dependency, catalog, cart or Guide contract changes.
- [x] **Regression and visual review** · `tests/e2e/motion.spec.ts` and `tests/visual/home.spec.ts`. Six focused Chromium tests passed. Recorded the same journey before and after in `review/m7/motion/M7.1-before-after.mp4`. The original geometry matches at 1672, 1440, 1024, 820 and 390 px. Keep recordings and traces local.
- [x] **Q3–Q5 verification** · `npm.cmd run check` passed lint, type checks, 53 unit tests, production build and 36 browser tests. All 86 isolated database tests and the 11-width visual test passed. Inspected transition frames, pointer reversal and settling, keyboard, emulated touch, focus and display settings. The isolated trace recorded no layout shifts or long tasks, with some frame intervals up to 50 ms.
- [x] **Q4 mobile** · `npm.cmd run benchmark -- 60 mobile` met 2.5 s LCP on 10/10 cold loads per route for home, listing and detail. See [the Codex log](codex-log.md) for ranges and local files.
- [ ] Owner review of motion and the existing unapproved artwork. Physical devices, other browser engines and assistive technology remain outside this local Chromium evidence. No release approval is implied.

## P01–P08 storefront

27 December 2026 · Local implementation on `manual/frontend`, starting at `2590fce`. The owner retains visual and release approval. No deployment, publishing, paid call or schema change.

## Starting point

- [x] Read the project instructions and product, review, planning and system design documents. Used the installed Next 16.5.1 App Router docs. The existing home, catalog, intercepted and full product detail, guest endpoints, cart drawer and invited Guide were already in place.
- [x] Kept the in-progress edits to `globals.css`, `layout.tsx` and `store.tsx` as the starting point. The handoff, three design files, preview folder, public NovaTech tree and ZIP, environment and hero CSS, showcase and home environment were already untracked. The affected originals are backed up locally in `review/m7/nova/original/`. No staging or reset.
- [x] Used `NovaTech/` read-only. Reviewed the homepage art, desktop and smaller references, local HTML prototype, PLAN, SCREENS, VISUAL, maps and selected Design Guide boards, giving pages 77–86 priority. No handoff HTML, fixture state, review links, test delays or screen-sized screenshot was imported into the storefront.
- [x] Baseline lint had one unused icon warning. Type checking, 53 unit and 85 database tests passed. The initial full browser suite was not measured separately before editing. The first implementation run caught accessible-name mismatches and a duplicated Undo control. Both were corrected.

## Screen checklist

Paths under `src/` are relative to that directory. Evidence below is from local runs.

| Screen and requirements | Route and main implementation | Checks and remaining decisions |
| --- | --- | --- |
| P01, S01–S03 · S1, Q3 | `/`, `app/page.tsx`, `features/home/`, `features/hero-showcase.tsx`, `features/store.tsx`, `features/display.tsx`, `app/{globals,environment,hero}.css`. Planet, crystals, separate deck, four manually selected scenes, Nova, search, category and purpose navigation, featured items and footer. | Checked geometry, focus, menu Escape, suggestions, touch, saved motion and glow choices. Accessories opens the three real families. No accessories inventory was added. Owner to approve visual differences and secondary scene art. |
| P02–P05, S04, S06, S08–S10 · C1–C6, S2–S5 | `/products` plus category, purpose, query, sort and facet parameters. `app/products/`, `app/not-found.tsx`, `features/catalog/{filters,progressive,suggestions}.tsx`, `app/api/catalog/route.ts`, `server/db/catalog.ts`. | Tested scoped filters, inclusive prices, invalid bounds, no results, history, focus and progressive reveal. Cards are server-rendered and revealed 12 at a time from the returned set. Server pagination for larger catalogs remains unmeasured. The current schema cannot distinguish every retired product from an unknown URL. An unavailable SKU on an existing product has a separate recovery link. |
| P06, comparison, S07 · C4–C6, S2, G1 | `/products/[id]?sku=…` in-page or directly, comparison dialog, `/api/catalog`. `services/storefront.ts`, `features/catalog/{choices,comparison,inspect-product,product-detail,product-media}`, `app/{discovery,compare}.css`. | Verified exact colours, out-of-stock option, alternatives, two columns, differences, price delta and return to selected option. Close-up uses the same photograph. Setup is labelled illustrative. No extra angle or 3D claim. |
| P07, S05 · G1–G3, Q1–Q3, Q5 | Drawer and `/cart`, `features/cart/`, `app/cart.css`, `domain/cart.ts`, `services/cart.ts`. Existing guest and cart routes. Optional `replaceWith` on manual PATCH checks the same product, owner, revision, quantity, destination terms and combined stock in one transaction. | Exercised same SKU, separate colours, swap, undo, clear, guest isolation, reload and browser restart. Database tests cover price and stock drift, inactive lines, expiry, rejected swaps and receipt replay. An unconfirmed operation retains its original key. No optimistic subtotal or browser-owned cart. |
| P08, A05–A08 · A1–A4, Q1, Q2, Q5 | Guide dialog, `features/{guide,tour,overlay}.tsx`, `app/guide.css`, `domain/assistant.ts`, `services/assistant/tools.ts`. Existing invitation, session, turns, actions and recovery routes. | Tested local simulated search, refinement, inspection, manual changes read back by Nova, ambiguous input, direct exact addition, proposal, cancellation, expired terms, interruption, duplicate protection and fallback. Comparison and explanation prompts start as editable drafts. Only the existing backend can grant a direct operation or issue a review. No live model accuracy claim. |

## Artwork and visual review

- [x] Reconciled the 92 entries in `spec/assets.csv`. The 65 existing files matched. Added the supplied Nova portrait and nine pose assets to `public/novatech/guide/`, plus local Inter fonts and their license. Verified all 39 exact identities against the 30-product `nova-catalog-v1` fixture. `features/catalog/media-map.json` contains no prices or inventory.
- [x] Twenty-five SKU mappings use existing art. Fourteen product concepts and three secondary hero scenes are in `docs/design/nova-concepts/`, outside the public tree. The allowlisted `/concepts/[file]` handler is for loopback development only. Production uses approved media, labelled category illustrations and the existing secondary showcase images. Failed or mismatched media cannot establish an option or a fact.
- [ ] Owner review of HP-FOCUS-W, HP-QUIET-W, KB-BLACK, KB-RED, KB-SIGNAL-W, KB-STUDIO-B, MS-AIM-R, MS-CUT, MS-FLOAT, MS-FRAME, MS-FRAME-W, MS-HUSH, MS-SNOW and MS-SPRINT. Check colours, legends, number pad, mouse shells and button layouts at full size. Also review Productivity, Audio and Accessories art and Nova poses before public use.
- [x] At 1672 × 941 the desktop search spans about x244–1428, y334–387. The purpose cards start around y544 and the featured row around y770. The live sold-out label, add controls, exact device colours, portrait and scene crops differ from the art board. On phones the copy sits above the stage and two-column rows finish with one full-width card.
- [x] Local pairs in `review/m7/nova/{baseline,after}-WIDTH.jpg` cover 1672 × 941, 1440 × 900, 1280 × 800, 1024 × 768, 820 × 1120, 430 × 932, 390 × 844, 360 × 800 and 320 × 730. Additional captures include `sample-1672.jpg`, `browse-*`, `detail-*`, `compare-*` and `nova-*`. The 22-width sweep covered both sides of breakpoints and all four scenes without horizontal page overflow. The captures and logs are local ignored evidence.

## Repeat locally

1. Use Node 22.18.0 and npm 11.13.0. Install with `npm.cmd ci` and `npx.cmd playwright install chromium`. Follow AGENTS.md for separate PostgreSQL 17 loopback development and test databases. Never point test or release fixtures at development. This run reused the existing project databases and left the populated development catalog in place.
2. For the local preview, keep AI disabled and run `npm.cmd run dev`. Visit [localhost](http://localhost:3000/) using the configured cart origin. Open Orbit 75 from a filtered keyboard search, change colour, compare with Ledger Full, close comparison and add. Open the drawer, follow View full cart, edit the colour, remove, undo and reload.
3. For automated verification use the isolated test URL in the shell. Run `npm.cmd run check` and `npm.cmd run test:db` separately. For the 30-product browser fixture, set `PW_RELEASE=1` for `npm.cmd run test:e2e` only. These browser tests enable the existing deterministic, invited local simulator. The ordinary review server has the Guide disabled.
4. For Q4 use a production build and `npm.cmd run benchmark -- 60 mobile` on the project's dedicated benchmark database. The fixture adds suffixes to product and SKU IDs, so it exercises category fallbacks. The 30-product release suite separately exercises the mapped photos.

See [the evidence log](codex-log.md) for results and remaining release gates. Setup Builder, voice, additional 3D, rigging, checkout and accounts remain outside this pass.
