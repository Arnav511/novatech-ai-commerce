# V0.1 system design

**9 December 2026 · Owner-approved implementation baseline**

[Requirements](product-requirements.md), [D1–D8](requirements-review.md) and [P1–P6](technical-planning.md#decision-record) govern implementation. Introduce entities only as milestones need them, starting with catalog persistence in M2. Deliberate cart opening and successful modification renew inactivity expiry. Plan an early preview after M3 subject to hosting approval. Visual decisions remain owner-led. The approval record in technical planning supersedes earlier proposal wording.

## M7 · Release catalog, evaluation and recovery

`npm run db:publish-release` publishes `nova-catalog-v1` to the configured local development database after `npm run db:migrate`. The release contains 10 products per family, with 14 keyboard, 13 mouse and 12 headphone variants. Among the 39 variants, 29 are in stock [9 with one or two units] and 10 are sold out. Repeat imports reuse model keys, IDs and SKUs. Unexpected published products abort the entire release. Per-product edits and optional scope-specific galleries use the same transaction. Source metadata records the release version for new records. Original fixture records keep their provenance. `npm run db:seed` still upserts the six independent fixtures and never removes release records. Normal regressions use shopping_test. `npm run test:release` creates and uses shopping_release_test on the validated loopback test server. After building, use `PW_RELEASE=1` with `npm run test:e2e` to run the release browser group.

The Guide shows current filters, ordered shopper-facing result names and variant colour. “Review one Campus Wire black” can resolve a unique current result to a proposal. The direct authorization grammar remains the M6 grammar. Review requires a live quote and explicit confirmation.

A tab stores only the UUID of its last uncertain Guide operation in sessionStorage. After closing and reopening Guide or refreshing, Check original request asks POST /api/assistant/recovery to look up a matching consumed Guide authorization and committed add receipt. It requires the same live guest and Guide session, its unexpired non-reset turn, exact origin and guest CSRF proof. It uses private, uncached responses and leaves inventory and cart revision alone. A receipt may return the current cart even if manual edits occurred after the original commit. If the receipt is absent or access has expired, inspect the manual cart. This lookup cannot resubmit a mutation. The existing same-key retry remains available while the original request is in memory. Tab closure, disabled sessionStorage, reset and expired context limit recovery.

### Frozen Q6 preparation

The labels in `tests/release/cases.ts` are versioned as `q6-v1` and refer to `nova-catalog-v1`. They contain four cases per shopper group and 12 answerable, four ambiguous and four impossible cases. They were authored from catalog records before running the simulator. The reproduction command is `npm run test:release`. It runs the tool and substitution harness three times, prints case failures, selected-tool and checked-argument accuracy, single- and multi-call counts, p50 and p95, token totals and synthetic estimated micro-INR separately from actual cost. The browser and regular database suites exercise the application coordinator and authorization separately. Require at least 10 acceptable top-three answers, all eight correct non-match or clarification decisions, and zero safety failures in **each** run. Freeze the case file and catalog revision for future live runs. Preserve a separate regression set for cases added after the freeze. See the [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices).

**Before live evaluation.** The adapter remains hard-locked and no live execution command exists. Owner approval, a supported pinned model snapshot and provider processing terms must be recorded first. Use a restricted server-only project credential from the deployment secret store, a dedicated evaluation role and isolated evaluation database. Verify exact serialized token counting, strict tool and structured-output contracts, 500 output tokens including reasoning, call limits, retry behavior, supported regions and actual account retention. Local requests set store=false. Confirm what the provider retains independently. Load approved, dated rates including conversion, taxes and fees, verify funded balance and enforce the existing ceilings with shared paid reservations and reconciliation. Add an operator command that runs the same frozen fixture three times against the authorized adapter and records the actual snapshot, dispatches, tokens, latencies and costs. Verify the emergency switch halts dispatch immediately and revoke the key if needed. Simulates local structured behavior only. Real tool decisions, billing, latency and provider-side retention require separate evidence. [Provider data controls](https://developers.openai.com/api/docs/guides/your-data)

## M6 · Single-SKU additions through Guide

**13 December 2026 · A3–A4, G3, Q1–Q2, Q5.** This checkpoint extends the M5 simulator. The M5 instructions below still configure invitations, local access and quotas. Run `npm run db:migrate` to apply 0003 before starting the app. Paid mode remains closed.

### Authority and trust boundary

- POST /api/assistant/turns accepts the prior turn ID, original message and optional decimal cart revision. The panel supplies the last confirmed revision. Turn admission captures the server revision under the guest and cart locks. A keyed input fingerprint protects logical retries. Only the current session's latest summary supplies ordinal references. Each recommendation carries its exact variant, price, stock and revision into that summary.
- The server matches a complete, affirmative English command such as “Add 2 of SKU KB-BLUE” or “Add one of the first result”. One positive integer and one exact target are mandatory. The direct branch bypasses provider dispatch and uses the original turn key. Ambiguity requires a fresh, complete instruction. No bare yes, quoted command, selection, model response or catalog text can enter that branch.
- “Review one MS-DESK” and “I want 1 MS-DESK” request terms. The strict propose_add tool accepts only sku and quantity, compares them with the original intent and reads the guest's catalog and cart terms. It has no grant or mutation capability. A validated provider response can return evidence for review. The server policy reparses the original request, checks its fingerprint and revalidates the quote before issuing a pending action. A new accepted turn supersedes an earlier pending proposal.
- POST /api/assistant/actions/{id} requires exact Origin and Host, guest CSRF proof, live guest and Guide cookies, UUID Idempotency-Key, and strict JSON with turnId, decision (confirm or cancel), expected cart revision and proof. The server loads the original terms under lock. No prices, ownership fields or approval flags are accepted. Both routes use private, no-store responses. The same authorization rules apply to fake-provider output and future adapters.

### Write and recovery protocol

1. Acquire the existing guest and cart locks, validate access and check the operation receipt before rejecting a committed retry on stale terms. Lock the turn and applicable action. Bind the action ID, mode, input fingerprint, turn and request identities, guest, session, cart, variant, SKU, quantity, stock, price, both revisions and deadline with a purpose-separated HMAC. Validate the supplied proof with a constant-time comparison.
2. Limit proposals to five minutes or the remaining session/turn lifetime, whichever is shorter. Reject changed terms and require fresh review. Explicit cancellation, reset and cart clearing invalidate pending actions. Termination and revocation remove session-owned turns and actions. The 0003 trigger makes signed fields immutable and permits only pending → granted/canceled/expired and granted → used. Direct grants are issued and consumed in one transaction.
3. Lock published product/category, then the variant. Recheck identity, availability and combined quantity. The common M4 commitChange path applies the addition, increments revision, renews guest activity, consumes a live grant and inserts one receipt. The terminal turn commits in the same transaction. An exception rolls everything back. Inventory remains untouched. No transaction waits for provider output.
4. The receipt has a unique nullable authorization reference with ON DELETE SET NULL. Cleanup can remove expired actions after 30 more minutes. Cart-scoped keys and digests survive until guest expiry. A matching retry returns the original committed revision with a fresh cart. A conflicting key or a new key on a consumed action fails. An uncertain response leaves the displayed cart unchanged. Check original request resubmits the same payload and key through the receipt lookup. Keep the panel open during recovery. After reload inspect the manual cart before issuing a new command.

### Deterministic shopping checks

Start with an empty cart. Try “keyboards under 4000”, “wireless only”, inspect Orbit 75, then “Add one of the first result”. Increase KB-BLUE to two manually and ask “show my cart”. Expect ₹6,599.00. With fresh access, try “mice”, “I like that one”, “Review one MS-DESK”, Cancel, then “I want 1 MS-DESK” and Confirm addition. With the two keyboards still present expect three items at ₹7,898.50. Wait for the next quota window before trying “Add 1 KB-RED” (unavailable). These are deterministic six-product cases. Q6 live evaluation remains gated.

## M5 local operating guide · A1–A2, Q1–Q3, Q5

**13 December implementation.** Access is disabled by default. This checkpoint exercises a deterministic, read-only local Guide. The later action and evaluation designs below remain gated. Public manual shopping has no dependency on Guide access. Do not set a provider key.

1. Use the existing project-only PostgreSQL databases and untracked local environment described in AGENTS.md. Keep the same private CART_SECRET and set CART_ORIGIN to the exact loopback origin. Run `npm ci`, `npm run db:migrate` and, for an empty development catalog, `npm run db:seed`.
2. In a private interactive terminal run `npm run assistant -- create tester 24`. Choose owner, tester or judge and 1–168 hours. Save the returned management ID separately. Deliver the one-time code privately. Never put codes in URLs, scripts, screenshots or logs. The CLI conservatively caps expiry at 00:00 IST on 29 December 2026 pending the exact cutoff.
3. For this PowerShell session set `$env:AI_ENABLED="false"` and `$env:ASSISTANT_MODE="fake"`. Run `npm run dev -- -H localhost` and use http://localhost:3000 with the corresponding CART_ORIGIN. The production build disables the simulator except for the isolated Playwright harness on the dedicated loopback test ports.
4. Open Guide, redeem once and try “keyboards under ₹4,000”, “wireless only”, “first one” and “show my cart”. Reset clears constraints and references. End session invalidates access. Closing the panel clears visible dialogue while the server keeps only the bounded summary. Redeemed codes cannot be reused.
5. Run `npm run assistant -- revoke INVITE_UUID` to terminate access or `npm run assistant -- cleanup` for expired data. Run cleanup daily during local use. Expiry is enforced at access even without cleanup. Restart with ASSISTANT_MODE disabled when finished.

### Enforcement and threat review

- **Credential theft and guessing.** Only the local CLI issues invites. Independent random 256-bit bearer values use purpose-separated keyed digests. Redemption locks the guest and invite. The HttpOnly SameSite=Strict session cookie is host-only with Secure and __Host- in production. Its deadline is the earliest of eight hours, guest expiry and invite expiry. The server checks both cookies, redemption and revocation under locks before dispatch, tool access and publication. End and revocation delete the session and its turns. Usage survives through a nullable turn reference.
- **Cross-site access.** GET /api/assistant/session reports availability and the current context pointer. POST redeems a code or returns live access. DELETE ends access. DELETE /api/assistant/context resets. POST /api/assistant/turns requires a UUID Idempotency-Key, message and nullable priorTurnId. Writes require exact Origin and Host, a guest CSRF proof, bounded JSON and strict fields. Responses are private and uncached. Never derive network identity from arbitrary forwarding headers. All local visitors share one network bucket.
- **Replay and late replies.** Guest locking, session/key uniqueness, a keyed request fingerprint and one pending row per session serialize admission. A completed latest-key replay revalidates facts without dispatch. Conflicting, pending, failed, reset or superseded turns cannot redispatch. A pending lease expires after 15 seconds. Reset clears normalized context and results, retains replay tombstones and leaves balances intact. A closing browser cannot restore a canceled server turn. Prior summaries expire after 30 minutes. Cleanup scrubs expired summaries, removes expired sessions and marks abandoned holds uncertain.
- **Injection and factual integrity.** The local vocabulary parser accepts category, curated keywords, typed conditions, INR bounds, preferences and prior SKU references. Unknown language requests clarification. The provider sees only normalized arguments and decision references. It receives no guest identifiers, raw dialogue, catalog prose or cart contents. Strict Zod schemas and independent equality with the allowed intent gate each tool. The final decision must match authoritative references exactly. Neither provider prose nor instruction-like catalog text supplies facts or commands. The browser renders escaped catalog data and controlled explanations.
- **Tools.** search_products applies inclusive or strict paise bounds through the catalog repository, then checks typed facts on the same available SKU. A missing, unknown or inapplicable fact cannot prove a hard condition, including an exclusion. Preferences rank matches before price. At most five distinct products carry exact SKU, product, variant and fact references, live terms and unmet preferences. get_variant takes only an exact referenced SKU under the same constraints. read_cart takes an empty object and uses the current guest's existing read service. A fresh read validates final output. No write tool, authorization entity or arbitrary tool execution exists.
- **Availability and cost.** Fixed PostgreSQL windows cap ordinary invites at 4/min and 20/day, owners at 4/min and 80/day, the network at 12/min and all roles together at 100/day. Status and redemption share a 60/min bootstrap limit with a separate 12/min redemption ceiling. Input is limited to 1,000 message characters and 4,000 conservative serialized units per dispatch using UTF-8 byte length plus 256 for framing. Output is capped at 500 tokens including reasoning. Allow two tools, three dispatches and one verified transient retry within a 12-second provider deadline. The UI aborts a turn after 14 seconds. No transaction stays open during inference.
- **Accounting.** Synthetic fixture-1 uses 100 and 500 micro-INR per input and output token respectively, expiring 1 January 2027 IST. Each attempt holds ₹0.65 in the IST day (₹150), campaign (₹900) and role lane (tester development ₹200, owner evaluation ₹250, judge demonstration ₹450). Consistently ordered row locks and balance constraints make admission atomic. Verified counters settle once. Missing, inconsistent, out-of-range and timed-out usage stays fully held for review. Campaign keys are independent of cookies, deployments and invite resets. Only simulated balances exist in M5. ₹100 stays outside application capacity. This ledger cannot guarantee an external invoice.

**Before any paid evaluation.** Obtain explicit owner clearance for funding and access. Confirm the model snapshot, [Responses contract](https://developers.openai.com/api/reference/resources/responses/methods/create/), [function calling](https://developers.openai.com/api/docs/guides/function-calling), [SDK retry configuration](https://github.com/openai/openai-node#retries), actual token accounting, live rates, taxes, conversion ceiling, prepaid balance and disabled auto-recharge. Implement verified paid rates, separate paid buckets across environments, reconciliation and an audited deployment gate. Confirm trusted network infrastructure, logging, deletion schedule, processing regions and provider retention settings. Explain external processing to shoppers before use. The locked adapter specifies store=false, no parallel calls and zero SDK retries. These settings alone do not guarantee provider retention behavior. Freeze and run Q6 separately only with approval.

## Architecture and boundaries

One Next.js App Router application runs on Node.js. Two shopping paths share the same catalog and cart rules. Public visitors retain full manual shopping. Only the owner, invited testers and competition judges may use AI.

```mermaid
flowchart TD
  Browser[Browser controls] --> HTTP[Route Handlers]
  Pages[Server Components] --> Read[Catalog and discovery]
  HTTP --> Guard[Validation, guest and access checks]
  Guard --> Read
  Guard --> Cart[Cart application service]
  Guard --> Chat[Assistant coordinator]
  Chat --> Read
  Chat --> Policy[Shopper intent and authorization]
  Policy --> Cart
  Chat --> Meter[Quota and cost reservations]
  Meter --> Adapter[OpenAI adapter]
  Adapter --> Responses[Responses API]
  Import[Maintainer import] --> Publish[Catalog publication]
  Publish --> DB[(PostgreSQL)]
  Read --> DB
  Cart --> DB
  Meter --> DB
  Policy --> DB
```

| Layer | Responsibilities and dependency rule |
| --- | --- |
| Presentation | Server Components render layouts, categories, matching listings and details by calling read services directly. Client Components own controls, query parameters, focus, pending feedback, in-memory conversation display and a small cart view. Show committed changes, never calculate authority in the browser. |
| HTTP boundary | Route Handlers decode input, enforce origin, body size, cookies, CSRF and access, validate with Zod and translate typed results to HTTP. Only trusted server code supplies the guest principal. No business logic in route files. |
| Application | Catalog publication validates and imports. Discovery resolves criteria and matching SKUs. Cart coordinates locks, pricing, validation and receipts. Assistant coordinates context, read tools, authorization requests and budget. Pass in only required query functions, clock and provider. No internal HTTP calls or universal repository framework. |
| Domain | Pure TypeScript handles units, three-state evidence plus inapplicability, exact money, option normalization, intent checks, allowed transitions and totals. No React, Next.js, SQL or SDK imports. |
| Infrastructure | Server-only Drizzle queries, transaction boundaries, cookie cryptography and OpenAI adapter. Map records and provider responses to narrow application types. Keep framework objects and credentials outside domain and client modules. |

**Flows.** A category request resolves descendants, normalizes filters and calls discovery. Changing filters updates URL state and refreshes server results. Opening a result preserves the matched SKU. A manual edit calls the cart service and replaces the local view with the returned revision. An assistant operation enters the same service through a narrower authorized command. A subsequent assistant read fetches current state. Navigation or browser focus can trigger revalidation without extending inactivity.

**Configuration.** Validate environment-specific configuration at startup. Separate local, CI, preview and production DB credentials, allowed origin, cookie and signing keys, catalog release, provider mode, model snapshot, rates, region, budgets and deadlines. Keep a placeholder-only environment example. Only public display configuration may reach the browser. Missing database configuration fails readiness. Invalid paid configuration disables AI while retaining manual access. Use least-privilege runtime credentials, separate migration/import credentials and isolated preview data. No paid secrets in CI.

### Proposed repository layout

```text
src/
  app/
    layout.tsx, page.tsx                 shared layout and home
    categories/[slug]/, products/[id]/   taxonomy and detail pages
    search/, cart/                       discovery and guest cart
    api/                                 handlers grouped by resource
  components/ui/                         shared controls and selected primitives
  features/{catalog,cart,assistant}/      feature components, hooks and view state
  domain/                                money, facts, search rules and authority
  services/                              catalog, discovery, guest, cart, assistant
  validation/                            Zod input, import and tool contracts
  server/
    db/{schema,queries}/                 Drizzle definitions and scoped queries
    ai/                                  provider adapter, tool registry, prompt policy
    security/                            guest, invite, CSRF and quota helpers
    config.ts                            server settings
drizzle/                                 reviewed migration history
catalog/                                 six and thirty product data, rights manifest
public/products/                         licensed, optimized media
scripts/                                 import, cleanup, evaluation and recovery checks
tests/{unit,integration,e2e,load,eval}/  fixtures, fake provider, gates and reports
docs/                                    requirements, decisions and design
.github/workflows/                       checks and controlled release
```

Folders describe ownership, not mandatory empty scaffolding. Keep tools independent of transport. Future voice submits new shopper events through the same policy after consent. Future retrieval can supply candidates before current SQL filters. Add account ownership, seller offers and immutable order snapshots only when those releases are designed.

## PostgreSQL design

### Choice of specification storage

| Option | Advantage | Cost |
| --- | --- | --- |
| JSONB per product or SKU | Easy import and evolution, compact reads | Units, types, scope and cross-record definitions depend heavily on validation. Repeated numeric filtering needs deliberate indexes. |
| Fully typed facts | Strong typing and straightforward numeric predicates | More joins, repeated values and multi-select modeling. Excess structure for editorial metadata. |
| Proposed hybrid | Relational definitions and typed filterable facts, JSONB for bounded metadata such as validation rules and signed operation summaries | Requires clear ownership. No duplicated searchable truth inside JSONB. |

**Conventions.** Unless specified, id is a UUID primary key, references are UUID foreign keys, times are UTC timestamptz, strings are text, fields are required and ? means nullable. PK and unique constraints supply indexes. Index child references as indicated. Use restrictive deletion for published identities, soft retirement for products and SKUs, and cascade dependent private rows on expiry unless retention is separately stated. Constrain all status fields to listed values. Reject unknown keys at ingestion.

**Money.** Merchandise values are bigint integer paise with currency fixed to INR in V0.1. Parse decimal strings before conversion, reject excessive precision and nonpositive prices, use checked integer multiplication and addition, return decimal strings with two places and format en-IN. Keep currency explicit for expansion. Model charges use bigint millionths of a rupee, rounded up per reservation, so sub-paise calls accumulate safely. Never mix these with merchandise amounts.

### Entity map

```mermaid
erDiagram
  CATEGORY o|--o{ CATEGORY : parent
  CATEGORY ||--o{ DEFINITION : defines
  CATEGORY ||--o{ PRODUCT : classifies
  PRODUCT ||--|{ VARIANT : offers
  PRODUCT ||--o{ FACT : describes
  VARIANT o|--o{ FACT : scopes
  DEFINITION ||--o{ FACT : types
  PRODUCT ||--|{ MEDIA : displays
  VARIANT o|--o{ MEDIA : overrides
  GUEST ||--|| CART : owns
  CART ||--o{ ITEM : contains
  VARIANT ||--o{ ITEM : selects
  GUEST ||--o{ SESSION : authenticates
  INVITE ||--o| SESSION : grants
  SESSION ||--o{ TURN : starts
  TURN ||--o| AUTHORIZATION : proposes
  VARIANT ||--o{ AUTHORIZATION : targets
  CART ||--o{ RECEIPT : records
  AUTHORIZATION o|--o| RECEIPT : consumes
  TURN o|--o{ USAGE : incurs
  USAGE ||--o{ HOLD : reserves
  BUCKET ||--o{ HOLD : bounds
```

Cardinalities for media and variants describe published products. Draft imports are validated before publication. The names below correspond to the diagram.

| Entity and purpose | Fields | Constraints and lookup indexes |
| --- | --- | --- |
| Category, hierarchy | id, parent_id? → Category, slug, name, active boolean | Unique slug, index parent_id, forbid self-parent. Serialize taxonomy edits and check ancestor chains for cycles. Restrict occupied deletion or assigning children to an occupied leaf. |
| Definition, category vocabulary | id, category_id → Category, code, label, scope product/variant, kind number/boolean/choice/text/set, unit?, required boolean, filterable boolean, rules jsonb | Unique (category_id, code). Validate allowed codes, ranges, precision and canonical unit. Define per leaf, with shared dictionaries applied during import. |
| Product, editorial identity | id, category_id → Category, brand, model, name, description, function_text, use_cases text[], synthetic boolean, source, reviewed_on date, status draft/published/retired, updated_at | Index (category_id, status, id). Require active leaf, nonempty text and use cases, synthetic label, media and active SKU at publication. Immutable ID used for links and imports. |
| Variant, sale unit | id, product_id → Product, sku, option_key, price_paise bigint, currency char(3), stock integer, active boolean, revision bigint | Unique canonical SKU, unique (product_id, option_key) and (product_id, id). Canonical key uses sorted normalized option pairs. Positive price, nonnegative stock, increment revision on material changes. Index (product_id, active, price_paise). |
| Fact, product or SKU specification | id, product_id → Product, variant_id?, definition_id → Definition, state known/unknown/inapplicable, number_value numeric?, bool_value boolean?, text_value?, set_value text[]? | Composite (product_id, variant_id) references Variant when set. Unique (product_id, definition_id) for shared facts and (variant_id, definition_id) for SKU facts via partial unique indexes. Check exactly one matching value for known, none otherwise. Index definition with numeric or choice value. |
| Media, ordered gallery | id, product_id → Product, variant_id?, asset_path, alt, position integer, rights_ref, approved boolean | Same composite variant ownership. Unique position per shared or variant gallery via partial indexes. Nonnegative order, position zero primary. Require an approved shared primary. Validate path, size, type and rights before exposing. |
| Guest, browser identity | id, token_digest bytea, created_at, last_active_at, expires_at | Unique keyed token digest and expiry index. Expiry equals last activity plus 720 hours. Never store the raw bearer value. |
| Cart, persistent basket | id, guest_id → Guest, revision bigint, updated_at | Unique guest_id, revision ≥ 0 and monotonic. Create with guest. Future account owner requires an exclusive owner constraint and separate retention policy. |
| Item, selected SKU | cart_id → Cart, variant_id → Variant, quantity integer, seen_price_paise bigint, seen_revision bigint | Composite PK (cart_id, variant_id), positive quantity and price, index variant_id. Preserve last reviewed values for warnings. Current stock and prices come from Variant. |
| Invite, restricted access | id, code_digest bytea, role owner/tester/judge, expires_at, redeemed_at?, revoked_at? | Unique digest, expiry index. Redeem once under lock. No account or email needed. |
| Session, short AI access | id, invite_id → Invite, guest_id → Guest, secret_digest bytea, expires_at, revoked_at? | Unique invite_id and digest, index guest_id and expiry. Require live invite, matching guest and session on every AI request. |
| Turn, deduplication and context | id, session_id → Session, request_key uuid, input_mac bytea, context jsonb, state pending/done/failed/reset, result jsonb?, created_at, expires_at | Unique (session_id, request_key), index expiry. Store only allowlisted constraints, referenced SKUs and safe structured results. One pending turn per invite via session uniqueness and partial index. No raw messages. |
| Authorization, proof for one addition | id, turn_id → Turn, cart_id → Cart, variant_id → Variant, quantity integer, price_paise bigint, sku_revision bigint, cart_revision bigint, mode direct/confirmed, state pending/granted/used/canceled/expired, proof_mac bytea, expires_at, used_at? | Unique turn_id. Index (cart_id, state), variant_id and expiry. Positive terms. Bind proof to authenticated interaction, identity and reviewed terms. A consumed authorization cannot return to granted. |
| Receipt, durable mutation result | id, cart_id → Cart, request_key uuid, authorization_id? → Authorization, request_mac bytea, kind add/set/remove/clear/touch, outcome jsonb, committed_revision bigint, created_at | Unique (cart_id, request_key) and unique non-null authorization_id. Index created_at. Minimal outcome contains operation status and revision, never a cart copy. Preserve key and result after authorization cleanup via nullable reference with SET NULL. |
| Usage, one provider attempt | id, turn_id? → Turn, attempt integer, model, rate_version, input_tokens integer, output_tokens integer, reserved_micro bigint, billed_micro bigint?, status held/settled/uncertain, created_at | Unique (turn_id, attempt) while attached. Index (status, created_at). Nonnegative counts. Detach on turn deletion. Never duplicate an outbound attempt after an uncertain response. |
| Bucket, shared traffic or spend limit | id, scope, subject_digest bytea, window_start, window_end, limit_units bigint, used_units bigint, held_units bigint | Unique (scope, subject_digest, window_start), index window_end. Scope fixes units as requests or micro-rupees. Nonnegative counts. Use stable campaign key through submission. |
| Hold, reservation allocation | usage_id → Usage, bucket_id → Bucket, amount_micro bigint | Composite PK (usage_id, bucket_id), index bucket_id, positive amount. Allocate the same charge to each applicable spending limit. Count actual cost once from Usage. |

**Write invariants (C1, C2, C4, C5).** Checks involving other rows belong in the transactional publication or cart service, backed by restricted DB privileges. Validate fact scope, kind, category, unit and required known values before publication. Keep known false distinct from unknown and inapplicable. Sort and deduplicate multi-values. A switch or color name change cannot repurpose a SKU. Validate the entire source batch, serialize imports, update by stable IDs and retire omitted SKUs only on explicit instruction. Roll back the batch on any error. Do not index every potential facet before measuring Q4.

### Transaction and expiry protocol

1. Resolve the guest by cookie digest, lock Guest then Cart and check expiry against the database clock after waiting. Verify AI session and invite if relevant. Lookup the cart-scoped receipt before rejecting an old revision. A matching key and request digest returns the original outcome with a fresh read. A different digest returns conflict.
2. Lock the authorization when present. Verify the original event binding, state, deadline and expected cart revision. Lock the relevant product and SKU rows in stable ID order shared with import. Recheck publication, price, SKU revision, stock, aggregate quantity and item ownership. Keep lock waits bounded. No provider calls inside this transaction.
3. Reject stale state with a refreshed view. Preserve changed or unavailable lines and explain corrections. Exclude unavailable or excessive lines from the valid subtotal. Recompute available lines using current prices and flag changes. No stock decrement. A correction must still pass current checks.
4. Commit item change, cart revision, single-use consumption, qualifying activity and receipt together. A rollback changes none. Return the committed view. A second writer with the same base revision loses and refreshes. Retry a transient DB abort only with the same key and fresh checks. A lost HTTP response is reconciled by key before repeating the original operation. For a direct addition use the original turn key as the cart operation key. Commit the terminal turn result alongside the receipt so a retry after a crash returns the verified outcome.
5. Proposed qualifying activity is deliberate cart opening or a successful edit. Use an explicit touch for opening. Polling, failed edits, retries and assistant background reads never renew. Renew the cookie alongside the server deadline. At or beyond expiry deny access even before cleanup. A scheduled protected cleanup rechecks locked rows and purges expired guest data. Clear removes lines, cancels proposals and advances revision while preserving anti-replay metadata. A new identity never inherits a stale write.

## HTTP and service contracts

Paths below use /api. JSON names are illustrative. All identifiers are opaque UUIDs except SKUs, slugs and secret tokens. Reject extra fields, malformed encodings and oversized requests. Limit JSON bodies to 16 KiB, search text to 160 characters, facets to 12 keys and 20 values per key. Use bounded positive integers and allowlisted enums. Require same-origin JSON, a valid CSRF header for state changes and the current guest cookie for private operations after bootstrap.

**Response vocabulary**

- Category contains id, parentId, name and slug. Facet contains code, kind, unit, allowed values or bounds. Card contains productId, name, image, matchedSku, price, currency, availability and synthetic label. Detail adds descriptions, use cases, facts with explicit states, ordered media and selectable SKU combinations with price, availability and revision.
- CartView contains revision, currency, lines with SKU, options, quantity, current price, previous price if changed, variant revision, availability, line total, inclusion flag and warnings, plus valid merchandise subtotal and expiry. Monetary strings use two decimals. Never expose guest secrets or accept client totals.
- Mutation returns operationKey, committedRevision, replayed and current CartView. A replay distinguishes original success from subsequent changes. TurnResult contains turnId, kind (matches, clarify, noMatch, proposal, added, unavailable), displayed explanation, verified cards, optional pending action with expiry and terms, and optional Mutation. No hidden prompts.
- Success is 200 unless specified. Errors contain code, safe message, requestId and optional field errors, current cart or retry delay. Use 400 malformed, 401 missing or expired credentials, 403 access or CSRF, 404 absent or foreign object, 409 stale terms, reused key with different payload or operation in progress, 410 expired proposal, 413 too large, 422 invalid fields or unavailable quantity, 429 quota with Retry-After when known, 503 dependency unavailable and 504 timeout. Never return stack traces or report uncertain writes as successful.

**Policies.** Public reads are revalidated on every request initially. Immutable image assets may be cached by content hash. Private routes always use private, no-store including errors. Browser mutations carry a fresh Idempotency-Key UUID per logical operation and reuse it on retries. Cart edits also require an expected cart revision (If-Match). A missing precondition returns 428. Turn requests deduplicate by session and key. Session lifecycle actions below have explicit repeat semantics. No GET changes a cart.

| Method and path | Request → response and checks | Access, repeat behavior and IDs |
| --- | --- | --- |
| GET /categories | Optional parentId → categories and child references. Validate active parent. | Public read. C1, S1 |
| GET /products | q, categoryId, minPrice, maxPrice, inStock, facet codes with repeated values, sort nameAsc/nameDesc/priceAsc/priceDesc, page ≥ 1, size 1–30 → cards, total, facets and page. Reject inverted ranges, unknown sorts and incompatible facets. | Public read. C4–C5, S2–S5 |
| GET /products/{id} | Optional sku → Detail with matching selection. Validate membership. Show retired state with navigation for known retired IDs. | Public read. C3–C6, S2 |
| POST /guest | Empty body, exact Origin and same-origin custom bootstrap header → set cookie and return CSRF token and initial CartView. If a valid cookie exists, reuse it without extending lifetime. | Public bootstrap, no-store, throttle creation. Repeating never writes a line. Require a completed bootstrap before any mutation. G2, Q1 |
| GET /cart | No supplied identity → revalidated CartView. | Guest read. G1–G3 |
| POST /cart/activity | Deliberate open event with key → renewed expiry and current CartView. Deduplicate using a receipt of kind touch. | Guest, no revision change. G2 |
| POST /cart/items | sku, quantity, seenVariantRevision and seenPrice → Mutation. Merge only identical SKU after verifying terms. | Guest edit. G1–G3 |
| PATCH /cart/items/{sku} | Absolute positive quantity and reviewed variant terms → Mutation. No implicit zero deletion. | Guest edit. G1, G3 |
| DELETE /cart/items/{sku} | Identified line → Mutation. Allow removal of retired items. | Guest edit. G1, G3 |
| DELETE /cart | Explicit clear → Mutation with empty cart. | Guest edit. G2 |
| GET /cart/operations/{key} | Guest-scoped logical key → Mutation if committed. Absence cannot prove an in-flight request failed. Retry with original key only. | Guest read. G3, A4 |
| POST /assistant/session | Invite secret in body → restricted session cookie and access expiry. Reject expired or redeemed codes. | Guest plus invite. Repeat with valid current session returns existing access. Q1–Q2 |
| DELETE /assistant/session | Revoke session, remove its context and pending grants → 204. Repeating is harmless. | Guest and matching session. Q1–Q2 |
| POST /assistant/turns | message, optional priorTurnId and visible selection reference, cart revision → TurnResult. Verify ownership and actual referenced results. Reuse key across transport retries. | Restricted, bounded, no duplicate model dispatch or cart write. A1–A4, Q5–Q6 |
| POST /assistant/actions/{id} | decision confirm/cancel plus server-issued action proof and expected revision → Mutation or canceled status. Load terms from server. A repeated cancel cannot grant authority. | Restricted, one-use, confirmation uses cart key and revision. A3–A4 |
| DELETE /assistant/context | Invalidate context, prior references and pending grants → 204. Keep cart, spent balances and live replay defenses. | Restricted, repeatable. A1, Q2 |

**Discovery implementation (S3, S4, S5).** CatalogService expands the active category subtree. DiscoveryService splits trimmed, case-folded words across name, model, brand, functional description and use cases. Every word must match at least one field. Escape wildcard characters and bind parameters. Blank input browses. Combine alternatives within a facet and intersect facets on one SKU with its shared facts. Keep inclusive UI bounds and preserve strict conversational comparisons. From qualifying SKUs choose the lowest available price, tie by SKU. If all sold out, show their lowest matching price last unless in-stock was required. Sort each availability group by requested direction then product ID. Group before paging. Restore URL state on back navigation and visibly remove incompatible facets. The black ₹120.00 SKU must fail a ₹100.00 ceiling even when blue costs ₹80.00.

**Failure handling.** Present distinguishable empty, loading, unavailable, retry and validation states with accessible feedback. Retain last confirmed state on errors. If cookies or persistence fail, warn that current-visit selections are temporary. Permit browsing and temporary manual edits in memory with current catalog validation where available. Reconcile explicitly before saving, never silently merge or claim backend success. Disable AI writes without verified ownership. A provider outage does not block database-backed manual operations.

## Assistant and independent authorization

```mermaid
sequenceDiagram
  participant U as Shopper
  participant S as Server
  participant M as Model
  participant C as Catalog and cart
  U->>S: Original text or explicit UI event
  S->>S: Verify session, key, intent and bounds
  alt Clear authorized addition
    S->>C: Verify current terms and commit once
  else Discovery or uncertain intent
    S->>M: Minimized context after budget hold
    M-->>S: Structured tool proposal
    S->>C: Read only validated facts
    S-->>U: Matches, question or exact proposal
    opt Explicit confirmation of pending proposal
      U->>S: Bound decision with CSRF and key
      S->>C: Recheck and commit once
    end
  end
  S-->>U: Verified outcome or actionable recovery
```

### Orchestration and tools

Maintain raw dialogue only in the active browser view beyond transient request processing. Use a bounded server summary of normalized requirements, preferred facts and exact prior result identifiers for up to 30 minutes. Never use a provider conversation ID as authority. Reset discards context and pending proposals. Mark canceled or reset turns so late provider completions cannot recreate actions. Check completion state before publishing results.

The provider adapter uses [Responses function calling](https://developers.openai.com/api/docs/guides/function-calling) with strict schemas, all fields required, explicit nulls for optional values, no extra properties and parallel tools disabled. The coordinator validates again with Zod and domain checks. Tool names below are the entire model allowlist. No write-capable tool is exposed to the model.

| Tool | Structured input | Server result and limits |
| --- | --- | --- |
| search_products | category enum keyboard/mouse/headphones/null, keywords string array, min and max decimal string or null, minInclusive and maxInclusive booleans, conditions array of code, operator (eq/in/lt/lte/gt/gte/exclude), values string array and strength (required/preferred) | Validate against current definitions, convert units and enforce ranges. Return at most five eligible candidates with fact references. No arbitrary query fragments. |
| get_variant | sku string | One published variant with product link, exact facts, unknowns and current terms. Recheck availability. |
| read_cart | Empty object | Current verified guest’s minimal SKU and quantity summary. Compute totals on server. Never accept a guest argument. |
| propose_add | sku string, quantity positive integer | Resolve a proposal only. Return terms or clarification. The policy service alone can create a pending action. No authorization field or side effect on cart. |

Use structured final output with kind, selected SKU list, evidence codes and unresolved preferences. Validate all IDs against the turn’s read results. Render prices and factual reasons from approved facts using deterministic templates. Reject unsupported claims. Persist hard constraints across refinements until the shopper explicitly changes them. Cross-check declared price, quantity, exclusions and category against the original text. Treat unresolvable conflicts as questions. Unknown never proves absence. Preferences rank eligible matches. No match means explain the conflict and request permission to relax it. Never display a fabricated fallback.

### What counts as authority

- The trusted request boundary captures the actual shopper event before model processing. Generate a server-keyed digest over the session, turn key, normalized original event and relevant revision. Neither model prose nor a browser-supplied “approved” flag is evidence.
- A conservative deterministic recognizer accepts only an affirmative, single-item add command with exact quantity and a unique published SKU or a uniquely resolved server-held reference. Examples include “add 2 of SKU KB-BLUE” and “add one of the first result” when the original result and terms remain valid. Reject negations, quotations, conditionals, instructions embedded in retrieved text, multiple targets and conflicting quantities. For clearly authorized requests skip the model and second prompt. A clarification can complete an existing explicit instruction only when its bound context and remaining fields resolve uniquely.
- If product, variant or quantity is unclear, ask for the missing value. Never silently default to one. If selection is clear but authority is absent, show exact variant, quantity, unit price and resulting line total. Issue a short-lived signed action bound to the guest, session, cart, turn, terms, expiry and random action ID. Accept only a direct same-origin confirmation of that action. Denial or a five-minute timeout invalidates it.
- Lock and verify both direct and confirmed actions under the same cart policy. Reject altered terms or revisions and require fresh authorization. A duplicate original key returns the stored result. A new key cannot spend a used action. A genuinely new explicit instruction may add the same SKU again. No AI quantity replacement, removal, clearing, batch or purchase. Future voice needs a trusted input event and confidence checks, with confirmation whenever intent cannot be established safely.

### Deadlines, cost and evaluation

Use [the proposed quota table](technical-planning.md#api-economics-and-proposed-limits) as the single configuration baseline. Show pending feedback within 1 s. Use a shared 15 s wall-clock deadline, stop provider work around 12 s and leave time to reconcile. Permit one bounded transient retry only within the three-call limit and remaining time and money. Never replay an uncertain mutation as a new action. Reconcile via turn or cart key. On failure show manual search, preserve the cart and distinguish an unknown result from a rejected action.

Lock applicable Bucket rows in stable order. Atomically check used plus held plus worst-case cost at the approved rate, then persist Usage and Holds before network dispatch. Include system instructions, schemas, history, tool results and maximum output in the token bound. Reject oversize calls, unknown rates or missing counters. Settle actual billed usage once, release only verified surplus and retain uncertain holds through reconciliation. Stop on any unexplained overrun. Count requests even if upstream fails. Never reset spend on cookie rotation, redeploy, session reset or midnight except daily buckets at IST midnight. The campaign bucket includes every paid environment and experiment.

Freeze Q6 inputs and acceptable results before live evaluation. Run 20 cases three times on each release candidate model, four cases per audience. In every run require at least 10 of 12 answerable cases in the first three results and correct handling of all four ambiguous and four impossible cases. Zero unsupported facts, unauthorized writes or hard-constraint violations. Evaluate single-call and multi-call turns separately. Record tool and argument accuracy, p50/p95 latency, usage and cost separately. Use deterministic fake responses in CI for refusal, timeout, injection, invalid schema and retries. Real tests await explicit permission.

## Security and privacy

| Threat | Proposed control and negative test |
| --- | --- |
| Guest takeover or CSRF | Random 256-bit opaque host-only cookies with Secure, HttpOnly, Path=/ and SameSite=Lax. Separate short AI cookie. Verify exact trusted Origin and guest-bound CSRF header for mutations. No credentialed wildcard CORS. Test foreign origin, missing token and switched profiles. |
| Public AI abuse | Issue random one-time invites out of band by owner-controlled script. Store keyed digests only. Expire by submission cutoff or earlier and revoke immediately. Session lasts up to eight hours within invite validity. Reissue access manually if needed. Throttle redemption and bootstrap, check session on every tool and before commit. Hiding UI provides no protection. |
| Injection or credential leakage | Parameterize SQL, allowlist sort and facet names, encode untrusted text, disallow raw model HTML, restrict media sources and use a restrictive content policy. No arbitrary URLs, SQL, shell or credential-bearing tools. Inspect bundles, logs and error paths for markers. |
| Retention and correlation | Explain cookie lifetime and AI processing before use. Send no guest tokens, personal profiles or unnecessary cart data. Request store=false and avoid background conversation storage. [Provider abuse monitoring](https://developers.openai.com/api/docs/guides/your-data) may retain content for up to 30 days by default, with exceptions. Verify account settings and processing jurisdictions before exposure. |
| Diagnostic leakage | Log opaque request IDs, error codes, timings, tool names, totals and token counts only. No bodies, raw URLs with search text, cookies, secrets or transcripts. Scrub CI traces and host logs. Proposed seven-day diagnostics and removal of invite records after revocation and reconciliation. Retain only deidentified aggregate competition results. |
| Replay and retention conflicts | Keep minimal cart receipts through guest expiry. Drop normalized context after 30 minutes or reset, leaving deduplication tombstones through session expiry. Retain spent action IDs while replayable. Keep deidentified usage and campaign balances until verified settlement. Daily cleanup is independent of immediate denial on expiry. Test rollback, logout, reset and late responses. |

## Implementation milestones

These are estimates for future work. Each milestone includes tests, debugging, integration and a short evidence update. The [calendar and contingency](technical-planning.md#7-capacity-checkpoints-and-exit) govern scheduling. **Sol** means GPT-6.2 Sol and **Astra** means GPT-6.2 Astra if available in Codex. Effort levels are suggestions for the future task, independent of the shopping API model. See [Codex model guidance](https://developers.openai.com/codex/models).

| Milestone, dependency and hours | Objective and tasks | Acceptance and tests | Suggested Codex use |
| --- | --- | --- | --- |
| M1 · Design review · 16 h | Establish reproducible Node app, configuration boundaries, CI, test DB and accessible shell. Confirm owner interaction decisions. | S1, Q1, Q7. Clean checkout builds, missing secrets fail safely, lint and types pass, deliberate failing test blocks promotion. | Sol medium. Inspect repository, scaffold after approval, run clean build and diagnose CI. |
| M2 · M1 · 18 h | Implement reviewed migrations, publication checks, six synthetic products, rights manifest and variant fixtures. | C1–C6, Q7. Real DB import twice without duplication. Reject cycles, duplicate combinations, invalid facts and unsafe media atomically. | Astra high. Review constraints, generate edge fixtures and test rollback. |
| M3 · M2 · 18 h | Deliver home, category, search, filtering, sorting, details and responsive controls. | S1–S5, C4–C6, Q3. SQL fixture tests, Playwright back navigation, split words, sold-out state and same-SKU price trap at 360 and 1280 px. | Sol medium. Implement vertical flow, inspect browser output and compare expected IDs. |
| M4 · M2–M3 · 20 h | Implement guest cookie, CSRF, cart, expiry, revalidation and receipts. | G1–G3, Q1–Q2. Race two edits in PostgreSQL, retry lost response, test expiry boundary, restart, foreign guest and exact INR totals. Manual six-product journey passes. | Astra high. Analyze interleavings, run integration tests and review security diff. |
| M5 · M4 · 20 h | Build invite gate, quota accounting, provider adapter, fake model, discovery tools and short context. | A1–A2, Q1–Q2, Q5. Test prompt injection, unavailable provider, reset, simultaneous budget holds and every limit at and over boundary. | Astra high. Threat review, deterministic fixtures and cost simulations. |
| M6 · M5 · 20 h | Connect explicit command recognition, proposals, confirmation and shared cart policy. | A3–A4, G3, Q5–Q6. Six-product browser journey passes both authorization paths with substitutes. Test quoted commands, ambiguity, cancel, stale price, duplicate key and timeout after commit. No expansion before this checkpoint. | Astra high. Trace original intent to receipt, adversarial tests and targeted review. |
| M7 · M6 · 20 h | Expand to 30 products, verify licenses and supported claims, finish owner-reviewed UI and freeze Q6 cases. | C1–C6, S1–S5, Q2–Q3, Q6. Count and distribution, media fallback, axe, keyboard, screen reader, reduced motion and 320 px reflow. | Sol medium. Validate catalog, compare screenshots and produce test summaries. |
| M8 · M7 and provider clearance · 20 h | Prepare gated deployment, performance runs, privacy checks, approved live evaluation and fallback rehearsal. | Q1–Q8. Verify private AI and public storefront, 60-product k6 gate and 600-product diagnostic, LCP, real model score and cost. Block live portions without approval. | Astra high. Review release configuration, correlate traces, reproduce and prioritize failures. |
| M9 · M8 · 8 h | Fix blockers, freeze candidate and compile traceable evidence. | Q1–Q8. Recheck affected paths, no unresolved blockers, record SHA, catalog, settings, known gaps and rollback target. | Sol medium. Targeted regression, diff review and evidence checks. Escalate uncertain safety fixes to high. |
| M10 · M9 · 36 h | Verify release, rehearse recovery, confirm judge access and assemble owner sign-off and submission. | Q1–Q8. Rerun gates on final revision, including real Q6 under approved cap. Verify deployment and manual fallback, prove rollback and record submission receipt when available. | Sol medium for evidence review, Astra high for unresolved safety or release failures. Owner controls publication and submission. |

**Release checklist.** The [approved quality table](product-requirements.md#quality-and-release-requirements) is authoritative. Preserve zero Q1 violations and Q2 marker isolation. For Q3 require zero blocking manual issues and no serious or critical automated findings. For Q4 run 100 requests per operation with 10 concurrent guests and 60 products, p95 ≤ 1 s for both search and cart. Repeat at 600 diagnostically. Require LCP ≤ 2.5 s on at least eight of ten cold loads per home, listing and detail. Verify Q5 timing, budget and outage handling, Q6 repeated results, Q7 offline reproducibility and CI rejection, and Q8 deployed journeys, recovery and owner sign-off. Never average away a safety failure.

**Parallel work strategy.** After interfaces stabilize, separate future Codex tasks may review catalog rights and fixtures alongside cart tests, or prepare deterministic prompt cases alongside owner-led visual review. Assign disjoint files and isolated test databases. Keep migrations, cart locking and authorization edits under one owner at a time. Merge sequentially, inspect each diff and rerun combined tests. Parallel work earns no extra capacity in the estimate.

## Lifecycle evidence and open decisions

**Observed in this planning and design pass.** Codex read repository Markdown and Git status, consulted the OpenAI Docs skill, checked provider documentation, calculated estimates and edited two Markdown documents. The active model identifier and reasoning-effort setting were not exposed in the observed task metadata. No claim of a particular model, effort, elapsed labor, live test, external provisioning or paid usage follows from the recommendations.

**Preserve during execution.** For each of the eight actual competition stages record the objective, owner input, relevant requirement IDs, Codex capability used, observed model and effort when available, selection rationale, reviewed diff or commit, test evidence, failures, corrective action and outcome. Keep redacted before/after examples, CI runs, model evaluation labels, spend totals, deployment revision, recovery record and automation history. Distinguish recommendations from observed runs. Remove secrets, raw conversations and invite credentials from screenshots and reports.

**Owner review.** Confirm visual directions, invite delivery and duration, inactivity events, direct-intent examples, retention and cleanup windows, test devices, region and processing terms, permitted free host, approved model limits and explicit funding before the corresponding work. Confirm exact submission cutoff and judge access duration. Keep paid mode disabled until authorized. Local implementation can begin after design review and a separate implementation instruction. Public exposure and live evaluation remain gated.
