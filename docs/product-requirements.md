# Product requirements for V0.1

**Stage** — Understand complete · **Status** — Approved baseline · **Decision date** — 7 December 2026

A guest in India can describe a need, inspect matching products, choose an exact variant and return to an accurate cart. Ordinary browsing and manual cart operations must work independently of the assistant. V0.1 ends at a validated cart. It makes no sale or stock reservation.

The [requirements review](requirements-review.md) records D1–D8, their rationale, the competition rubric and remaining planning constraints. Owner approvals refine the [V0.1 checklist](../AI%20E-Commerce%20Website/Version%200.1.md). The requirements and quality targets below are approved. Illustrative data is for testing. Technology, detailed architecture and test environments remain open.

## Who the release should help

| Shopper | Example task | What counts as a good result |
| --- | --- | --- |
| Student | Find headphones with a microphone within a fixed budget | See an available variant at or below the limit and verify the microphone |
| Developer | Find a compact keyboard that retains arrow keys | Check layout and key facts before choosing a switch |
| Gamer | Find a wired mouse below a specified weight | Compare values in consistent units and exclude unknown weights |
| Office worker | Find a mouse suitable for quiet shared spaces | See evidence for quiet clicks and any uncertainty |
| Non-technical shopper | Ask for headphones for online classes | Get a plain-language reason and a clarifying question if the connection matters |

Use these as overlapping needs. No demographic inference or user profiles are required. The primary success measure is task completion with the right variant, quantity and subtotal. Chat volume alone says little about shopping success.

## Release boundary

**Must** deliver a functional deployed website with 30 distinct products, product media and use cases, responsive storefront, keyword search, filtering, sorting, persistent guest cart, text-assisted discovery and authorized single-SKU additions, automated tests and continuous integration. Start development with six products, two each for keyboards, mice and headphones. Expand to approximately ten per family for release.

**Market** — Use English and INR with two decimal places across listings, details, cart and assistant. Show a clearly labeled merchandise subtotal. Exclude shipping and tax calculations. Keep market, currency and language assumptions replaceable for later releases. Verify a unit price of ₹1,299.50 yields ₹2,599.00 for two units across both shopping paths.

**Competition** — Submit by **29 December 2026**. One developer will use Codex across all eight lifecycle stages from Understand through Automate. V0.1 is the minimum working release. Prioritize reliable end-to-end behavior and complete lifecycle evidence. Include later increments in the same codebase only if time permits. See the [grading criteria](requirements-review.md#competition-constraints).

**Optional after the musts pass** — Shareable filter links, autocomplete, spelling help, related items, extra gallery interactions, a second listing layout and restrained decorative animation. None is a release gate.

**Later releases** — Monitors, speakers, laptop stands, hubs, adapters and other categories, advanced semantic and hybrid search, saved conversations, general two-way page control, shopping lists, multi-item budget optimization, comparisons, compatibility guarantees, voice, 3D, adaptive interfaces, accounts, payments, checkout, order management, seller and admin dashboards, personalization and automation. A price ceiling on one variant and a short follow-up in chat are in scope. Planning an entire setup is deferred.

## Functional requirements and acceptance tests

All rows below are musts. Each ID names both the requirement and its minimum acceptance check. Verify against a known catalog with expected results, independent of the assistant's answers.

### Catalog and editorial workflow

| ID | Required behavior | Acceptance check |
| --- | --- | --- |
| C1 | Support named categories with stable identities, parents and descendants. Assign one primary leaf per published product. | A parent includes all descendant products once. Reject cycles, missing parents and removal of an occupied category without reassignment. A rename preserves links by identity. |
| C2 | Provide repeatable, maintainer-only import, update and validation of realistic, clearly labeled synthetic products. Count published products separately from SKUs. | Validate six products (two per family) during development and 30 (roughly ten per family) at release. Include multiple prices, available, low-stock and sold-out variants, with a multi-variant product and available item per family. Reimport without duplicates or identity changes. Update one record and verify unrelated records remain unchanged. Invalid input reports record and field and preserves the last valid version. |
| C3 | Require product identity, name, brand, model, category, plain description, functional description, at least one use case, specifications, media and at least one active variant. Mark synthetic data and track its source and review date. | Reject incomplete publication. A shopper can read what the product does and why it fits a use case. An editor can trace a factual claim. Synthetic demo content is labeled. |
| C4 | Define typed category attributes with permitted values or range, units, required status, filterability and product or variant scope. Support new categories without major structural changes. | Add a test category with its own attributes without restructuring existing product records. Add a mouse facet without changing keyboard requirements. Reject invalid units, values and missing required facts. Unknown or inapplicable facts satisfy neither positive nor negative factual constraints. |
| C5 | Give each sellable option combination a stable, globally unique SKU, exact price, currency, active state and independent whole-unit stock. Use INR with two decimal places. | Reject duplicate SKUs or equivalent option combinations, nonpositive prices, excessive precision and fractional or negative stock. Zero stock is valid and disables adding. A price or stock edit affects only its SKU. |
| C6 | Maintain ordered images, a primary image, meaningful alternatives and optional variant images. Allow an editor to add, replace, reorder and remove media. Record ownership or appropriate license rights. | Changing variant shows its images or clearly identified shared imagery. Reject removal of the last required image without replacement. A broken image leaves a labeled fallback and usable controls. Unapproved media cannot be published. |

**Minimum attribute dictionary** — Require the facts in the middle column. Store each fact at the level where it is true. A product with one configuration still has one SKU.

| Family | Required facts | Optional facts and variant examples |
| --- | --- | --- |
| Keyboards | Layout or size, connection modes, switch technology | Arrow keys, backlight, switch choice, color |
| Mice | Connection modes, handedness, weight in grams | Quiet-click evidence, maximum DPI, color |
| Headphones | Form factor, connection modes, microphone present | Active noise cancellation, battery hours, color |

Connection modes can contain several values. Distinguish Bluetooth from a wireless receiver. Distinguish false, unknown and inapplicable. For example, a wired-only headset has no applicable battery duration. Normalize comparable units before filtering. Keep editorial suitability claims separate from measured facts. A gaming label cannot prove low latency.

### Storefront and discovery

| ID | Required behavior | Acceptance check |
| --- | --- | --- |
| S1 | Provide a homepage, consistent navigation, category and subcategory pages, listings, details, search, cart access and text assistant entry. Use a small shared set of typography, spacing, controls and feedback states. | At 360 and 1280 CSS pixels a guest reaches each family, opens a product, returns to the filtered results and opens the cart. Loading, empty, missing product and retryable error states are distinguishable. |
| S2 | Show one listing per product with image, name, matching price or clearly labeled starting price, currency and availability. Details show the gallery, descriptions, use cases, specs and valid options. | Selecting a variant updates price, stock, image and differing specs together. Impossible combinations cannot be added. A retired link shows unavailability and a route back. |
| S3 | Match case-insensitive keywords in name, brand, model, functional text and use cases. Trim whitespace and require all query words across those fields. Blank search browses the current scope. | A fixture with “online” and “classes” in separate indexed fields matches “ ONLINE classes ”. A nonsense query returns an empty state with a clear reset action. |
| S4 | Combine category, inclusive price bounds, availability and category-specific filters. Use OR within one facet and AND across facets. Apply all variant constraints to the same SKU. | Run the fixture below. Reject inverted ranges with an actionable message. Changing category clears incompatible filters visibly. Removing all filters restores the scoped set. |
| S5 | Offer name and price sorting in both directions. Use the lowest matching available price per product, then stable product identity for ties. Place sold-out products last, showing their matching price and stock status. | Verify ordered IDs against a fixture with equal prices, multiple variants and sold-out products. Repeat the search twice with identical results. An in-stock filter removes sold-out items. |

**Cross-variant test** — One keyboard has blue at 80 with stock 2, black at 120 with stock 1 and red at 70 with stock 0. All numeric price fixtures use INR and must display two decimals. Black with a ceiling of 100 returns nothing. Blue or black with that ceiling returns the product once at 80 and opens on blue. Red alone shows sold out. Red with availability required returns nothing. The assistant must respect the same rules.

### Guest cart

| ID | Required behavior | Acceptance check |
| --- | --- | --- |
| G1 | Add, inspect, change quantity and remove exact SKUs manually. Merge repeated additions of the same SKU. Show options, unit prices, quantities, line totals, currency and merchandise subtotal. | Add blue twice and black once from the fixture. Two lines total 280. Remove black and get 160. Reject zero, negative, fractional and overstock quantities without altering the last valid cart. Provide explicit removal. |
| G2 | Persist guest carts in the backend database. Associate each browser with a secure, opaque guest identifier in a cookie. Retain carts for 30 days of inactivity. Support explicit clearing and explain shared-device limits. | Verify refresh and restart restore the same cart with its cookie. Simulate inactivity just below and at 30 days. Verify restoration before expiry and an empty cart at expiry using independent fixtures. Qualifying activity resets the window. Clear and reopen to verify removal. A different profile or missing or invalid cookie cannot retrieve the cart. Warn if persistence fails and keep current-visit shopping usable. |
| G3 | Revalidate current price, publication, variant availability and stock on every restoration and change, including assistant additions. Reject stale edits. Carts never reserve stock. Flag price changes and exclude unavailable or excessive lines from the valid subtotal. | Raise blue to ₹90.00 and reduce stock to 1 before restoring quantity 2. Show both changes, retain the flagged line, exclude it from the labeled subtotal and allow correction to 1 for ₹90.00. Retire the SKU and verify it cannot be added. Never silently substitute, remove or reduce an item. |

**Future account compatibility** — Preserve a path to account-owned carts, cross-device access and guest-cart merging at login. Account carts will have no routine expiry, subject to account deletion and applicable retention policies. Only guest carts ship in V0.1.

### Text shopping assistant

| ID | Required behavior | Acceptance check |
| --- | --- | --- |
| A1 | Accept plain-language needs and follow-ups in the current conversation. Distinguish hard constraints from preferences. Ask for clarification when ambiguity affects selection. Offer a reset. | After “headphones with a mic under 100”, “wireless only” keeps both initial constraints. Exactly 100 fails “under” and passes “at most”. Reset removes prior constraints. |
| A2 | Display inspectable catalog matches with product links, exact matching options, current prices, availability and reasons supported by recorded facts. Explain unknowns and unmet preferences. | Every recommended SKU exists, is available and meets every hard constraint. With no exact match, explain the conflict and ask before relaxing a constraint. Never invent specifications, discounts or compatibility. |
| A3 | Search, recommend, explain, refine and read only the current guest’s cart without confirmation. Permit a single-SKU addition when the shopper explicitly instructs it and the SKU and quantity are unambiguous. Clarify missing or ambiguous details. If authorization is absent, require explicit confirmation of the exact proposed addition. | “Add 2 of SKU KB-BLUE” with valid current terms adds two without a second prompt. “Add that” with two candidates or an unclear quantity changes nothing until resolved and authorized. A recommendation or selection alone grants no permission. For a proposal, show SKU, options, quantity, unit price and resulting line total before confirmation. Cancellation leaves the cart unchanged. Show the actual result and updated cart. The next cart read reflects manual edits. |
| A4 | For both paths, independently verify shopper authorization, guest ownership, exact variant, quantity, current price, stock and relevant cart state before writing. Model output cannot authorize a write. Bind each authorization to one operation. Enforce idempotency and replay protection. | Retry each authorized action twice and observe one addition. Reject expired, canceled, forged, cross-guest or reused approvals. If reviewed terms or cart state change, stop and obtain fresh authorization on corrected terms. Reconcile timeouts before retrying. Reject AI removals, quantity edits, batch changes and purchases. Keep manual controls available. |

## Quality and release requirements

The following are approved release gates. Record the environment, version, inputs, expected and actual outcomes for each run. Failures of guest isolation, cart authorization or factual hard constraints block the release regardless of aggregate scores.

| ID | Requirement and measurable check |
| --- | --- |
| Q1 · Security | Treat user text, catalog copy and model output as untrusted. Enforce guest ownership, permitted actions and protection against forged cross-site writes. Protect the opaque cookie against interception and script access. Keep API keys and credentials out of client files and logs. Test malicious markup, embedded instructions, forged prices, foreign cart references, cookie tampering, cross-site writes, replay and oversized input. Require zero script execution, unauthorized reads or writes, or leaked secrets. Use encrypted transport for deployment. |
| Q2 · Privacy | Explain the guest cookie, 30-day inactivity limit, clearing and external chat processing before use. Request no payment or contact details. Send only necessary shopping context, excluding guest credentials. Default to no permanent raw prompts or transcripts. Sanitize diagnostics. Test unique markers for absence from analytics, logs and unrelated sessions. Verify chat reset, backend cart clearing and expiry, and provider handling against approved settings before paid evaluation or public exposure. |
| Q3 · Accessibility | Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Complete browse, filter, variant selection, cart edit, chat confirmation and cancellation by keyboard and with a screen reader. Check visible focus, named controls, announced status/errors, contrast, reduced motion and reflow at 320 CSS pixels. Require zero blocking manual issues and zero serious or critical automated findings. Record coverage gaps separately from conformance claims. |
| Q4 · Performance and growth | On an agreed mobile profile and network, target largest contentful paint within 2.5 s on at least 8 of 10 cold loads per home, listing and detail page. With 60 products and 10 concurrent guests, p95 non-AI search and cart responses each stay within 1 s over 100 requests per operation. Repeat at 600 synthetic products and record degradation for planning. The 60-product benchmark gates release even though 30 products ship. The 600-product run is diagnostic only. |
| Q5 · Resilience and cost | Show pending chat feedback within 1 s. By 15 s show a result or actionable timeout. Simulate outage, quota exhaustion and a lost response after a write. Manual shopping remains usable, no duplicate appears and success is never reported without evidence. Configure and enforce request, token and spending limits. Test each at the limit and one over. |
| Q6 · Discovery quality | Freeze 20 labeled prompts before evaluation, four per shopper group. Include 12 answerable requests, four ambiguous cases and four impossible requests. Run three times. In each run at least 10 of 12 answerable requests yield an acceptable SKU in the first three. All eight other cases must clarify or report no match as labeled. Require zero fabricated facts, hard-constraint violations or unapproved changes across all runs. |
| Q7 · Reproducibility | Document clean setup, required configuration without secrets, catalog loading, automated tests and deployment of the release. A clean checkout can reproduce the sample catalog and run checks without paid AI access. Continuous integration must reject a deliberately failing check. Test real assistant behavior separately after the spending cap and provider safeguards are finalized. |
| Q8 · Release evidence | Deploy one identifiable revision to the deployment audience agreed in Planning. Run manual and assisted journeys there, including AI failure. Verify a rollback or recovery rehearsal and record revision, test reports, catalog version, AI evaluation settings, redacted failure counts, known limitations and owner sign-off. No unresolved blocker may pass. |

## Definition of done

All approved musts pass against the release revision. Automate catalog validation, price arithmetic, filter intersections, cart persistence, action authorization and a full browse-to-cart path with predictable assistant responses. Supplement with the real assistant evaluation, accessibility checks and deployed smoke tests. Keep evidence linked to the IDs above so a reviewer can trace a need to a result. No implementation, evaluation or deployment is claimed at this stage.
