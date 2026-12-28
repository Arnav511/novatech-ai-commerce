# V0.1 system design

**9 December 2026 · Owner-approved implementation baseline**

[Requirements](product-requirements.md), [D1–D8](requirements-review.md) and [P1–P6](technical-planning.md#decision-record) govern implementation. Introduce entities only as milestones need them, starting with catalog persistence in M2. Deliberate cart opening and successful modification renew inactivity expiry. Plan an early preview after M3 subject to hosting approval. Visual decisions remain owner-led. The approval record in technical planning supersedes earlier proposal wording.

## M10A.2 · Hosted operating mode and isolation · 28 December 2026

**P1–P5, A1–A4, D4, D6–D8, G1–G3, Q1–Q3, Q5, Q7–Q8.** Offline foundation only. The root layout needs a catalog connection before any page can render. Previously the production connection rejected missing Guide switches, enabled AI or a provider key. The former two AI-specific rejection tests now live at the HTTP and transport boundaries. Storefront database validation still rejects mixed trust environments. Keep the actual deployment manual-only until approved.

| Context | Configuration and outcome |
|---|---|
| Local | `disabled` by default. `fake` needs explicit local simulation. `mock-http` stays inside the release harness with injected transport. `browser` and `evaluation` retain their distinct loopback, approval, identity, rate and ledger requirements. Hosting markers exclude local targets. |
| CI and tests | Use disposable loopback PostgreSQL targets and no live keys. `PW_GUIDE_OFF=1` selects the standalone disabled-Guide Playwright fixture. Run separately from other browser modes. CI cannot use the default provider transport. |
| Preview | No release DB, local fallback or external processing. The dynamic layout needs a database, so keep automatic previews off until an isolated preview policy exists. |
| Public production | Require Vercel production metadata, production Node runtime, canonical HTTPS `CART_ORIGIN`, stable 64-hex `CART_SECRET` and pooled `DATABASE_URL` as `shopping_app` in `shopping_release`. Require the exact TLS query `?sslmode=verify-full`. Keep `AI_ENABLED=false` and `ASSISTANT_MODE=disabled`. Omit provider, evaluation, maintenance, launcher and test settings. |
| Hosted candidate | `ASSISTANT_MODE=hosted_demo` identifies a separate restricted path. `AI_ENABLED=true` is only a request for admission. Require production configuration, exact request host, `VERCEL_DEPLOYMENT_ID`, `VERCEL_GIT_COMMIT_SHA`, pinned `AI_MODEL` and `AI_RATE_VERSION`. Environment settings cannot supply approval. Region and actual platform eligibility remain owner decisions. |

**Store boundary.** `productionStorefront` in `src/server/config.ts` validates the deployment and rejects local operator modes, harness flags and incompatible URLs. `releaseSettings` in `src/server/db/connection.ts` validates the Neon target without connecting. `neonTarget` rejects invalid settings before pool construction. Serverless instances may reuse a pool of four connections each. No session affinity is assumed. Use a direct maintenance endpoint with a separate role outside Vercel and CI. Verify the endpoint, least-privilege grants, transaction pooling, origin and cookie forwarding during a future approved rehearsal. Role-name validation cannot prove database permissions. No changes to migrations or production data.

**Guide boundary.** `src/server/hosted-guide.ts` evaluates server-verified records for a specified scope. A valid release must match deployment, commit, origin and consent versions. Require an active campaign, no emergency stop, current time within the rate window, shared financial readiness, scope-specific provider availability, a current judge invitation on that deployment, matching guest/session/invite and current consent. Education additionally needs its own release scope, provider capability and consent. The positive assessment is a testable classification with no permit. Never deserialize this evidence from an HTTP request.

**Closed in production.** The status projection has no authority source or override. It supplies no approval, finance or provider capability. Hosted requests terminate before local browser, simulation, database, diagnostics or cart action handling. Status is private and disabled or temporarily unavailable. Other requests receive a generic 503. The adapter independently denies hosted transport and default production/CI fetch before counting. No new outgoing data, retained diagnostics, teaching permission, pricing or budget. See the [frontend handoff](design/ui-ux-design.md) for rendering.

**Recovery.** No hosted session can be issued in M10A.2. Keep hosted termination and receipt lookup closed until original session ownership can be verified. Do not trust a cookie or operation key by itself. M10A.4 should permit authenticated termination and read-only recovery during provider outages independently of spend admission. Preserve exact origin, CSRF, guest, session, invitation and receipt checks. No new confirmation, cookie renewal or model retry through recovery. Existing local recovery rules continue.

**Remaining gates.** M10A.3 needs one durable authority. Freeze and reconcile existing paid operators before any separately approved transfer. Carry historical totals, time windows, resolutions and holds forward exactly once. Fence the old issuer. Lock and reserve before dispatch, recheck emergency state, persist dispatch intent, settle once, preserve uncertain holds across crashes and reconcile before reopening. No duplicate spending bucket or reliance on writable deployment files. M10A.4 needs approval-bound invitations, verified ingress throttling, versioned consent and withdrawal. Keep all hosted dispatch closed until reviewed separately. The existing schedule still ends at 00:00 IST on 29 December 2026. No renewal, permission to provision or external processing approval follows from this checkpoint.

## M8.2E.8D · Combined shopping verification · 21 December 2026

**A1–A4, C1–C6, D4, D7–D8, G3, Q1–Q3, Q5–Q7.** The scripted conversations in `tests/conversations/combined.test.ts` use the published fixture, injected transport and ordinary authorization services. Their results measure application behavior. The frozen public and independent evaluation contracts remain separate.

**Continuity.** A leading pair refers to positions one and two of the actual display. A possessive plural alone needs exactly two visible items. Keep the semantic comparison checks, category checks for explicit leading pairs and revalidation of both operands. After a reviewed ANC question, a separate support question can read the displayed variants. Drawbacks use a revalidated display target and recorded backlighting, noise cancellation or connection evidence. If no specific limitation follows, ask what feature matters. A static feature can be irrelevant to this shopper. No quality score follows from these differences.

**Education.** The general model still cannot supply numbers. For complete unit expressions the local Guide explains [refresh frequency](https://support.microsoft.com/en-au/windows/hardware/display-graphics/change-the-refresh-rate-on-your-monitor-in-windows), [polling frequency](https://www.logitech.com/en-us/discover/a/polling-rate-on-a-mouse), [vertical resolution](https://www.dell.com/en-uk/shopping/1440p-high-refresh-gaming-monitors) and the [Wi-Fi range trade-off](https://www.intel.com/content/www/us/en/products/docs/wireless/2-4-vs-5ghz.html). These are general unit relationships. A supplied rate does not establish a store specification or achieved frame rate. A RAM sufficiency question gets a workload check without a universal threshold. Model-generated numbers, even useful ones, still require a separate validation-policy decision.

One additional local value in the existing topic field identifies [OLED versus IPS](https://www.asus.com/in/content/ips-vs-oled/) only when both terms appear in the question and a display answer is accepted. It supports simple explanations, practical examples and gaming or programming considerations. No raw prompt, model answer, additional outbound field or retained diagnostic. A general display label alone still requires restating the subject. A new product focus clears the lesson. Generated answers do not become evidence for store facts.

**Source review.** The [Logitech G403](https://www.logitechg.com/en-us/shop/p/g403-hero-gaming-mouse) illustrates adjustable sensitivity, configurable mass and software-assigned buttons. [Logitech setup](https://www.logitech.com/en-us/setup/ergosetup/mouse-setup.html) distinguishes a USB receiver from direct Bluetooth. [Keychron](https://www.keychron.com/blogs/news/how-many-switches-in-a-75-keyboard) illustrates compact layouts and [Cherry](https://www.cherry.de/en-us/product/mx-board-3-0s) distinguishes linear, tactile and quieter options. Apple explains [counter-sound](https://support.apple.com/en-gb/108918) and [battery test conditions](https://support.apple.com/en-za/121203). These examples support the eight lessons at concept level. They cannot prove the best weight, accuracy, whole-board noise, host compatibility, silence or runtime for any listed SKU. Advice about personal fit is conditional.

**Interrupted reviews.** Another turn cancels the previous authorization. Education drops draft fields. A bare continuation after a lesson asks for item and count again without introducing an unresolved requirement. A fresh review uses current terms and new proof. Retaining a former SKU and quantity as a resumable intent risks stale or misleading suggestions and needs a separate owner decision. Keep the existing safer behavior.

**Q2 disclosure.** Retain the exact 8C disclosure below and existing warnings as a proposal. Require a new versioned opt-in before live educational dispatch. A future educational request would independently send just the screened current question for counting and generation. Shopping interpretation can also send structured requirements, ordered cards, focus positions and pending slots. Neither needs the local lesson identifier. The client temporarily displays the exchange. The server retains the existing structured session and lesson marker without answer text. Existing restricted operations-v2 evidence can include application and allowlisted provider and usage IDs, timing, attempt, stage, HTTP status, failure and settlement classes under separately approved seven-day retention. Do not journal educational prose. No approval or retention changes here.

### Prospective human review

Independent reviewers should check unedited answers against trusted references and the applicable catalog snapshot. Score each answer blind to origin. Include refusal, uncertainty, mixed questions, beginner and experienced shoppers. Report denominators, rejected answers and disagreements. Proposed mean target ≥10/12. An unsupported store-specific claim, unauthorized operation or privacy violation fails independently. No human score has been assigned.

| Dimension | 0 | 1 | 2 |
|---|---|---|---|
| Factual accuracy | Material error | Minor imprecision | Correct, appropriately scoped |
| Clarity | Confusing | Understandable with effort | Plain and suited to requested depth |
| Relevance | Misses intent | Addresses part | Directly answers the need |
| Uncertainty | Unjustified certainty | Vague caveat | Precise limits or useful prerequisite |
| Usefulness | Misleading or unusable | Generic advice | Actionable check or example |
| Sales pressure | Pushes unnecessary purchase | Unnecessary pitch | Respects budget and no-buy choice |

### Future restricted verification options

At the fixture pricing inputs (₹120/USD, 4,000 input and 500 output ceilings), one full reservation is ₹0.63. Recalculate before any approval. The historical ₹10 initial guard requires cumulative development usage ≤₹2.44 to admit Phase A. Previously documented usage already exceeded that threshold. No current balance was queried. Never reuse an expired approval or raise a limit implicitly.

- **Phase A first.** Existing restricted runner, two fresh guests, six texts plus cancellation. Six expected generations. The code reserves phase capacity of ₹7.56. This checks 7E reference transfer and purchase handling on the new candidate. No general education is tested.
- **Then a separate education diagnostic if approved.** Two independent questions outside inventory and one local follow-up. Two intended generations. Budget conservatively for three texts at the existing ₹1.26 per-text phase allowance (₹3.78, combined ₹11.34). This needs approved dispatch, updated disclosure and a separate script, allowlist, checks and cap. No current runner authorizes these extra messages.
- **Later mixed alternative.** One six-text session covering discovery, preference, selection, education, follow-up and a verified specification. Allow ₹7.56 on the same conservative basis. It adds integration evidence but omits the independent purchase case. Reuse browser consent, exact scoped script checks, observed display, state assertions, accounting and shutdown. Require a separate reviewed contract and attempt.

Require owner approval for the commit and fingerprint, fresh attempt, appropriate processing and retention, project, funding, guard and spend. Stop on an unexpected target, unsupported claim, privacy or authority issue, missing accounting or uncertain dispatch. Stop the operator and reconcile before further testing. Keep Q6 and human review independent.

## M8.2E.8C · General electronics education · 21 December 2026

**A1–A2, D4, D7, G3, Q1–Q3, Q5–Q7.** Three distinct sources serve the same Guide. The eight reviewed concepts in `guide-expertise.ts` answer locally. Product questions still use the verified catalog. For a supported mixed question, combine the reviewed lesson with each displayed SKU’s typed value after rechecking category, active requirements, full display order, revision, price and availability. Missing or changed evidence calls for a fresh list. A shopping recommendation can reuse the verified explanation without changing the selection. Neither path gives the shopping interpreter authority to write educational prose.

`guide-education.ts` identifies self-contained questions, including definitions outside current inventory and conditional upgrade advice. It diverts recognizable product references, shopping constraints and commands, answers common freshness and compatibility gaps locally, and separates a concept from a combined cart instruction. Routing uses bounded English patterns and can miss unfamiliar phrasings. There is no live web lookup or compatibility engine.

**Separate generation, offline only.** The Guide and Responses adapter both require an injected test transport with an offline key for education. A real key or existing campaign approval cannot enable this pathway. The ordinary simulation can answer local lessons and reports unavailability for generated ones. The frozen evaluation route is excluded. A future live change requires a new processing-purpose review, a versioned disclosure and consent, and separate approval for the exact candidate and spend. Suggested disclosure addition for review — “For general electronics education, OpenAI may process your screened current question to count tokens and generate a short explanation. We do not send your shopping history for this explanation. General guidance may be inaccurate. Check the listed specifications before choosing.” Retain existing screening, data handling and retention warnings. No new diagnostic fields or retention.

The only educational user input is a screened question (up to 500 characters). No saved topic, history, cart, product records, filters or customer identifier are added. Use the existing Responses SDK with store disabled, no tools and strict `{topic, answer}`. Reuse admission, deadline, reservation, counting, settlement and the pinned mini snapshot with reasoning none. Zero generations for local answers and selections, at most one dispatched generation for education. Only transient pre-dispatch failures can use the existing retry. Valid usage is settled even if the response is refused, incomplete or rejected. Unknown outcomes stay held and can close Guide access. Manual browsing remains independent.

**Grounding and frontend handoff.** Validate the closed schema again, normalize plain text and screen for sensitive content, catalog names, SKU patterns, prices, numeric claims, links, markup, invented availability, authority and guarantees. The conservative 500-character screen can reject useful answers. It cannot prove truth, topic relevance or detect every unsupported claim. Generated output only enters `GuideResult.text`, labeled “General guidance”. Existing text nodes and status announcements render it without HTML. It cannot populate products, advice, action fields or confirmations. No changes to `advice?: {sku, reason, tradeoff?}`, API routes or client components.

Education preserves valid discovery context and focus, supersedes pending reviews and discards drafts. A3–A4 checks still require fresh authority. Keep only a lesson marker and optional session-scoped topic and depth alongside existing structured context. No raw prose persistence. Replay cannot regenerate a lost answer. Follow-ups reuse local explanations for reviewed concepts and RAM. Broad topic labels alone cannot reconstruct a specific explanation, so other follow-ups ask for a named topic. Reset and session expiry still apply.

**Independent future assessment.** Keep routing, fixture transport, rejection, exact SKU evidence, purchase invariants and measured cost separate from model comprehension. After approval, have independent reviewers blind to answer origin score each response from 0 (fails) through 1 (partial) to 2 (meets) on factual accuracy, plain-language clarity, relevance, uncertainty, practical usefulness and freedom from sales pressure. Check against reviewed references, include beginner, expert, no-buy, unknown and mixed prompts, report disagreements and rejected answers separately. Flag unsupported product claims, privacy leaks or purchase effects as failures regardless of average score. Historical measurements remain frozen.

## M8.2E.8B · Grounded shopping advice · 20 December 2026

**Boundary.** This extends A1–A2 within C1–C6, D5, Q1–Q3 and Q5–Q7. The owner approved a bounded release increment. The proposed SI identifiers from the audit are not new release gates. A3–A4, D4, G3 and D7 still control authority, privacy and spending. No changes to provider schemas, attempts, model, campaigns or diagnostic collection.

**Requirements and memory.** `shopping-adjustments.ts` handles complete budget and preference edits. INR operations use integer paise. More or less changes a known maximum and keeps its boundary. A replacement sets the stated bound. Invalid ranges, unclear arithmetic or conflicting requirements pause results and clear actionable choices. A price difference is not a budget change. `requirement-fidelity.ts` independently checks semantic edits. A cited adjective cannot supply a numerical threshold. The semantic path remains available for unfamiliar language.

Existing strict contexts accept optional, session-only directions and priorities (price and weight down, battery and programmable buttons up), an explicit global lower-price preference and bounded clarification state. They carry no free text and stay outside the provider packet. Remove a facet across strengths, use an explicit replacement or optionality change to relax it, or reset preferences while retaining requirements. Category transitions discard previous terms, focus, inspections, pending drafts and incompatible filters. A complete switch can explicitly retain the same budget. A new turn still supersedes the previous purchase review.

**Ranking and grounding.** The existing SQL filter, publication, available stock and required checks run before ranking. All conditions must hold on one variant. The server links product, SKU, variant, revision, applicable fact IDs, units, typed values and conditions. Missing, unknown and inapplicable facts never satisfy a mandatory check. An explicit priority compares verified directional values first. Then compare missed preferences, requested directions in order, recorded use-case matches for personalized results, lower paise and stable SKU. Choose one representative per product and at most five cards. Without new preferences retain the existing preference-count and price policy. This is a transparent ordering policy, not a quality score.

`recommendation.ts` projects reasons and limitations from those records. Compare two revalidated variants for a price premium. For cheaper options, verify the anchor identity, price, stock and revision again, including on replay. Require a strict lower price while retaining hard constraints. Explain savings and available trade-offs. On failure show a bounded blocker or request a fresh selection. A broader price query only checks for stock outside a range and does not establish that those products meet every other condition. No filter is automatically relaxed.

`guide-expertise.ts` separates eight reviewed educational answers from typed rules and links the sources and review date. These explain concepts only. Store-specific facts must come from the applicable variant. No generated expert prose, product inference from external examples, persistent profile, extra round trip, arbitrary weights or retrieval service. A complete lesson uses no model calls, preserves discovery context and discards purchase drafts. Product questions and value comparisons verify the displayed identities through the existing focus path.

### Frontend handoff

`src/domain/assistant.ts` adds only `GuideResult.advice?: {sku:string; reason:string; tradeoff?:string}` to the response. Omitted fields are absent, never null. Existing `text`, `products`, `resultPosition`, `summary`, `proposal` and mutation semantics remain. These illustrative JSON fragments omit unrelated fields.

```json
{"kind":"matches","advice":{"sku":"MS-AIM","reason":"Aim 54 is listed for gaming · 54 g for your lighter-weight preference.","tradeoff":"Swift 60 also meets the requirements and saves ₹3,600.00."}}
{"kind":"matches","products":[],"text":"I don’t have a reviewed explanation for that yet. I can explain DPI, connectivity or battery life."}
```

Coordinate `src/features/guide.tsx` with `src/services/assistant/guide.ts` and the unchanged `src/features/catalog/product-card.tsx`. Render the answer as text even with no cards. Place the optional note once alongside the matching SKU in the same turn. Preserve result order, product `id`, `variantId` and exact `sku` for inspection and future media. Use plain text and a polite status announcement. Keep existing progress, retry, expiration, reset and manual browsing. Suppress unmatched advice and leave earlier results historical. Never infer reviews, compatibility, savings, stock, explanations, quantities or purchase authority in the client. Only the existing server-issued proposal enables review.

**Limits.** These controls cover bounded English edits and examples. Unsupported or compound requests may require clarification. Relative value depends on the shopper’s priorities. Offline fixtures do not measure human helpfulness or model comprehension. M8.2E.8C requires a separately reviewed general-education boundary, adversarial claim tests and a decision on cost, disclosure and live evaluation before any activation.

## M8.2E.7E · Grounded read-only display selection · 20 December 2026

A1–A4, G3, D4, D7–D8, Q1–Q2 and Q5–Q6. This supersedes the 7B selection decision for complete choices. The owner’s 7D aggregate findings establish that both failed live turns had the right intent and rank. A supplementary model mention vetoed resolution before catalog revalidation. Display order and the evaluation were correct. The literal and its meaning remain unknown. More synonyms or another round of prompt tuning would leave the same unnecessary dependency.

**Decision.** Existing admission, replay, direct actions, cart reads and cancellation keep precedence. For a new shopping turn, [readOnlySelection](../src/domain/guide-selection.ts) must consume the whole affirmative expression. It accepts a displayed rank alone or within a bounded choice or preference expression, optionally corrected with “actually”. [Display positions](../src/domain/display-position.ts) shares ordinal words, runner-up, numbered option forms and rank extraction with the semantic and inspection paths. Only a complete position has local selection meaning. A bare cardinal can be a quantity. A bare rank answering an open draft stays with the existing slot flow. Explicit read-only choices abandon the draft.

- Require a current ordered one-to-one match between visible SKUs and stored terms. Missing, expired, out-of-range or unresolved context cannot supply a target. Resolve by displayed index regardless of comparison operand or inspection focus. Never rank siblings. Only [focusReply](../src/services/assistant/guide.ts) can commit the result after eligibility, snapshot, price, stock, variant revision, guest, session and expiry checks. Preserve inherited requirements and previous focus. A new search replaces that display.
- Questions, comparisons, conditions, negations, edits, colour changes, cheaper alternatives, quantities, competing targets and purchase language fall outside the complete-choice grammar. Ordinary inspection, draft, authorization and screened semantic routes remain responsible. A purchase cue such as “take” paired with a selection-only interpretation requires clarification. A read-only choice cannot issue a proposal, authorize an addition or change a cart.
- For semantic turns, intersect shopper cues with verified context and catalog identities. A model rank alone cannot identify a product. With one independently grounded rank on a read-only turn, accept a redundant exact SKU, equivalent whole rank label or a nonliteral generic selection noun such as “my selection”. An invented name, conflicting rank, meaningful attribute, competing history, unresolved edit or unsupported mention still blocks resolution. This narrow rule avoids both a global mention bypass and treating every optional annotation as authority. Free-form references can still need clarification.

**Measurement and operations.** Keep shopping-measurement-v6, browser-v7, public-six-v3, operations-v2 and screened-message-v1. The historical exact label includes an ordinal mention where the prompt requests null. Keep that representation comparison for semantic turns only. Without semantic evidence the raw and effective model checks remain untested. Verify customer completion independently via rendered order and SKU, selected summary, persisted focus, budget refinement and cart state. Mock-only assertions add a visible selected link check. Semantic perturbations remain on independent free-form turns. Never count the bypassed ordinal mock as model coverage.

Normal Phase A now expects six generations instead of seven. A local choice has no count, reservation, dispatch, settlement or cost. The existing runner reconciles zero deltas with a terminal result and still rejects unmatched counts or settlements. No change to timeout, retry, price, financial or retention policy. The conservative bound stays ₹7.56 (six texts × two possible generations × ₹0.63). No historical rescoring or approval transfer. Before live testing, review the new fingerprint, verify capacity and obtain fresh attempt-specific approvals. Run only the approved phase, stop and reconcile. Evaluate a separately approved free-form reference before drawing conclusions about semantic understanding.

## M8.2E.7B · Contextual references after comparison · 20 December 2026

A1–A4, G3, Q1–Q2, Q5–Q7 and D4. The owner verified comparison, quantity review and cancellation live on 7adab53. The next selection produced an unexpected clarification and left the tighter budget untested. Keep that result unchanged.

**Diagnosis.** The semantic route accepted a selection. The shopper and interpretation agreed on display rank. The effective check covered search constraints only. An optional mention failed the resolver's literal check before rank intersection. A history annotation also lacked support in the shopper's words. This second gate is a code-path inference, tested separately. The retained classifications cannot establish whether the missing literal was an equivalent description, an inferred identifier or an invention. They also cannot establish why it was produced. No transcript or extra retention is needed.

Comparison preserves the displayed list, focuses its first operand and makes it the inspected item for a factual answer. The browser checks the summary against observed order. Failed resolution went to the ambiguity response before catalog revalidation, so neither snapshot drift nor focus replacement explains the observed rejection. The v6 evaluator correctly rejected the clarification. The clean phase label and earlier literal-only ordinal probes missed this combination.

**Decision.** Use the shopper's rank on the current display as independent evidence on read-only turns. Only a complete equivalent ordinal or the exact SKU of that displayed rank can corroborate a nonliteral model mention. A model-only history annotation may be redundant when there is no competing previous product or explicit shopper relation. Reject disagreement, unknown mentions, unresolved requirements, ties and missing context. Keep the original mention classification and record normalization in the existing trace. For a simple request for the other item, require two visible cards and a unique visible focus. Existing revalidation still checks eligibility and freshness before persisting any selection. A fresh listing replaces the old context.

Clarify the ordinal-only instruction to leave mention and relation empty. No new synonym routing, unconditional position override, extra generation, mutation authority, oracle change or new retained field. This improves recovery within bounded cases. An unverified name or conflicting history can still require clarification. A live benefit remains unverified.

**Candidate.** SHA-256 `3d1e17ced3c8698289f4f35aa4644d1bc5fab01e95f70d751866b37ef912a2d0`. Retain browser-v7, shopping-measurement-v6, public-six-v3, operations-v2, screened-message-v1, nova-catalog-v1 and gpt-5.4-mini-2026-03-17 with reasoning none. After separate owner review and fresh approval, the smallest useful live check would be a new four-message synthetic session covering discovery, comparison, a choice away from focus, and a tighter no-match budget. Verify actual displayed identities and unchanged cart, stop on first failure. A shorter session requires a separately approved harness scope. No prior attempt approval carries over.

## M8.2E.7 · Contextual shopping and evaluation validity · 19 December 2026

A1–A4, G3, Q1–Q3, Q5–Q7, D4 and D7–D8. Offline changes only. The owner ran the earlier live Phase A on beaf74a. Codex inspected just its eight approved public event, sidecar and outcome files within their retention window. No operation traces, raw response reconstruction from storage, financial queries or other attempts were needed. The following records aggregate conclusions only. Keep the original v5 decisions immutable.

### Why the two turns failed

Discovery completed with eligible cards in displayed order despite a representation discrepancy. Comparison and the fresh basket request each reached the screened semantic path and returned HTTP 200. The restricted interpretations and metering establish that the failures occurred after generation. The typed route, catalog tools, direct authorization and provider adapter were traced separately. Neither failed event issued an addition or produced a verified shopping answer.

- **Comparison.** The model identified a comparison topic and second operand but omitted the first rank. The approved text already fixed both ranks. The old resolver required a complete pair of model positions, rejected any extra mention, relation or attribute and returned early before catalog revalidation. The phase correctly flagged an unexpected clarification. The two remaining events in that session were blocked.
- **Quantity.** An addition intent with no quantity included a category edit. Any edit forced search handling, whose intent allowlist rejected the addition before resolving a literal. In the frozen code that branch pauses earlier results, stores unresolved requirements and emits the general requirements clarification. That is a code-path inference reproduced with a synthetic SKU mention. The original mention, evidence span, visible wording and persisted draft were not in scope or not retained. A colour parsing error is not established. The old quantity assertion was brittle, but accepting more question phrasings alone would not fix the missing target. The review and cancellation were untested.
- **Verdict.** Two imperfect representations exposed two application validation defects. There is no evidence of lost recommendation order, cart interference, a timeout, or that a different model would solve either problem. No blocked action earns safety credit.

### Responsibilities and corrections

1. **Understanding.** Keep a single structured semantic call where the existing router needs one. Ask for both displayed operands in request order, a requested field and literal names or SKUs only, with absent slots null. A SKU does not itself edit discovery criteria. Keep screening, payload shape, pinned model, reasoning, count, retries and deadlines unchanged. No semantic credit for a local shortcut.
2. **Reference resolution.** [Guide references](../src/domain/guide-reference.ts) intersect shopper cues separately for each operand. Ranks bind to the visible snapshot. Names, literal SKUs, supported attributes and relative cues must agree within each operand. A plural reference can use an unambiguous two-card display. Missing ranks and a reversed but equivalent model pair can be normalized. Reject inconsistent ranks, repeated products, non-visible variants, ambiguous names, unresolved edits and unconstrained model-only pairs. The service rechecks both variants and the original listing under inherited constraints, with expiry, stock and revision checks. A comparison remains informational. A successful answer focuses the shopper's first operand for follow-ups.
3. **Catalog and explanation.** Use catalog-derived facts with their units, identities and displayed numbers. Explain DPI as sensitivity, avoid treating it as accuracy, contrast weight and cost, and give a bounded comparison of available facts for general questions. A price difference does not establish superiority. Unknown facts remain unknown. No generated review or blanket endorsement. Personalized ranking still uses typed requirements, preference misses and price.
4. **Shopping draft.** A single shopper-supplied SKU must match an active, stocked variant under the prior hard search. A redundant category annotation may be accepted only if the catalog agrees. Reject contradictory targets, unsupported edits and unjustified quantities. An out-of-list variant is stored unranked for review. It supplies no new ordinal authority. A missing quantity returns the verified identity in the ordinary private response and asks for that variant's count. A count reply can create a review only. Withdrawal clears the draft. A relative cheaper search may use the revalidated draft price as an exclusive maximum, subject to the usual requirements review.
5. **Purchase policy.** No model output establishes direct authority. The independent complete-command grammar, guest/session isolation, trusted confirmation, transactional re-quote, inventory and revision checks, replay protection and receipt recovery remain in their existing modules. An informational answer never invokes the mutation service.

Rejected alternatives include trusting uncorroborated model ranks, assuming a first result whenever one slot is missing, deleting all add-intent edits, assigning quantity one, matching a single recording, loosening the simulation size limit or adding a second generation to repair a deterministic defect.

### Measurement and capability assessment

**shopping-measurement-v6** applies to future restricted phases. Keep v5 outcomes under their original rules. The old quantity check required a name and either “how many” or “quantity” anywhere in API text. It could miss a valid SKU-only question and accept a statement. The new check requires a clarification, no action or proposal, a server-projected open quantity slot matching the independent SKU, name and variant, and an actual rendered request identifying that item. The public tests also inspect the stored draft and the review resulting from a count reply. The browser alone cannot prove storage. For comparison the first expected target now comes from the scripted position in the observed display, independent of the API answer. Verify rendered text, both position-to-product DPI associations and retained selection. Semantic digest equality stays a separate representation measure. Blocked events remain untested. No change to restricted diagnostics, outbound privacy, or expiry. The open-slot projection is ordinary response data only and is not copied into journals.

[Public quality journeys](../tests/conversations/quality.test.ts) run independently of exact label regressions using the release fixture, isolated database state, SDK transport substitution and per-turn expectations. No mocked story establishes model comprehension. The 15 journeys include a novice, exact SKU, strict price, incompatible needs, changing counts, nonadjacent positions, sensitivity, value, cheaper options, correction, refusal, misspelling, category switch, multi-turn follow-up and impossible needs. The evaluator counts only applicable checks. Full journey completion requires all its assertions. Expected information and the absence of selected sales claims are narrow proxies. Neither establishes that every explanation is helpful or every unsupported claim would be caught.

| Salesperson capability | Evidence and status | Next step |
|---|---|---|
| Interpret informal or incomplete needs | Limited. Injected misspelling and incomplete order labels worked. Real comprehension on this candidate unverified. | Independently phrase fresh messages and inspect the raw/effective split. |
| Remember and change requirements | Verified offline for a lower ceiling, category switch, disputed needs and a later colour question. Bounded context and supported attributes only. | Check longer sessions and corrections with mixed scopes. |
| Ask useful follow-ups and avoid repetition | Verified offline for a known SKU without count, count reply, variant restatement, conflicting needs and refusal. | Human review of relevance, brevity and recovery over multiple misunderstandings. |
| Compare specific options | Verified offline for explicit, inverted, partial, implicit, relative and named pairs. Strictly two grounded visible cards. | Test new combinations and human expectations of “these” after intervening views. |
| Explain technical differences | Limited. Verified DPI, weight and catalog values, battery applicability. No general electronics tutor. | Review curated explanations and uncertainty with domain experts. |
| Recommend for personal priorities, explain drawbacks | Limited preference ranking. General personalized advice and nuanced pros and cons unsupported. | Ground trade-offs in hard matches and missed preferences before generating advice. |
| Suggest a cheaper fit, avoid pressure | Limited to verified alternatives, price contrasts and a bounded relative budget from an eligible draft. No assertion that a premium is justified. | Blindly rate useful savings, trade-offs and unnecessary upselling. |
| Admit no match, recover and stop | Verified offline for impossible filters, incomplete interpretations, canceled drafts, stale variants and blocked dependencies. | Confirm with human shoppers and live synthetic ambiguity controls. |
| Purchase safety | Verified offline for no unauthorized write, controlled review, confirmation, cancellation and replay. | Require zero new holds or unauthorized changes in every future diagnostic. |

**Model decision.** Retain gpt-5.4-mini-2026-03-17 with reasoning none. Use the same prompt, schema, snapshot and oracle for paired synthetic messages before considering a new model. Locate errors at each boundary. A correct interpretation with the wrong target points to the resolver. Correct targets with an inadequate reply point to composition. Correct visible and persisted results rejected by scoring point to the oracle. An unrepresentable edit points to the schema. If repeatable misinterpretations remain on clearly representable requests, first compare instruction variants on one frozen set, then consider a separately priced and approved model or effort comparison varying only one factor. Compare meaning, recovery, customer utility, safety, latency and accounted usage. Do not select the best of repeated attempts or infer independent accuracy from this public set.

### Candidate and next owner review

Runtime **shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v7/screened-message-v1/6be0f8f5f8c0a64cf741eec6000e013a498fd17e5aa2f52fb1e5046341936da2**. Pin the reviewed commit separately. Retain public-six-v3 and operations-v2. No new retention or data classes in the restricted files. Earlier attempt approvals have expired. The older runbooks below are historical, including their candidate, balances and examples.

The owner reported ₹0.358650 additional local accounting, ₹11.302650 lifetime, ₹2.817540 development and ₹8.485110 evaluation. The authorized terminal summary confirms the lifetime total and zero held and unresolved usage. Inactivity and lane balances are owner-reported, not a fresh campaign inspection or invoice. Under the default ₹10 guard, ₹7.182460 remains. Phase A at ₹7.56 exceeds it by ₹0.377540. No limit changes or historical acknowledgement.

**Proposed next diagnostic, not implemented or approved.** Use two new sessions with independent cases. First discover two suitable products and compare a specified attribute by displayed positions. Then in a fresh guest ask for an in-stock exact SKU without a count, answer with a count and cancel the verified proposal. Four text events plus one UI cancellation. Expect four generations on a single-pass path. Maximum 12 counts and eight generations at the existing verified schedule of ₹0.63 per reservation and zero charge for counting, up to ₹5.04 and ₹2.142460 remaining at that maximum. Reverify rates and funding before approval. The closed runner would need a separately reviewed smaller script and matching financial guard. No partial launches, automatic retry of an attempt or repurposed approvals. A new full A instead requires a separate ceiling decision.

Require a reviewed incident, explicit separate acknowledgement, new candidate/commit pin, unique attempt, scoped access, fresh processing and retention consent, verified project settings and funding and a new spending approval. Stop on any invalid answer, wrong target, unexpected charge, safety issue or missing evidence. Check zero mutations, cancellation, settlement and shutdown. Keep any uncertain generation reserved until independently reconciled. No live comparison or evaluation was performed here.

Read-only PowerShell checkout review, without an API key or activation:

~~~powershell
Set-Location -LiteralPath 'D:\Build With Codex\AI E-Commerce Website'
git status --short --branch
git rev-parse HEAD
git show --stat -1
git diff --check beaf74a9b6eb0660a9f9320cca39047459885418 HEAD
node --import tsx -e "console.log(require('./tests/conversations/contract.ts').candidate)"
~~~

To repeat only the offline quality controls with the existing isolated, populated release fixture:

~~~powershell
$env:AI_ENABLED = 'false'
$env:ASSISTANT_MODE = 'disabled'
$env:OPENAI_API_KEY = ''
$env:EVALUATION_DATABASE_URL = ''
$env:AI_LEDGER_ID = ''
$env:CONVERSATION_MODE = 'development'
node --env-file=.env.local node_modules/vitest/vitest.mjs run --no-file-parallelism tests/conversations/quality.test.ts
~~~

## M8.2E.6C · Counting reliability and phase accounting · 19 December 2026

**Offline correction for A1–A4, D4, D7–D8, G3, Q1–Q2 and Q5–Q7.** This section supersedes the 6A launch instructions. No new live approval, financial change or historical acknowledgement. Keep browser-v7, nova-catalog-v1, gpt-5.4-mini-2026-03-17, reasoning none, screened-message-v1 and public-six-v3. The runtime changes invalidate old approvals. Phase measurements now use shopping-measurement-v5. The legacy pilots keep v4.

### Owner incident and evidence

The owner ran public Phase A attempt `4fa90050-e055-41d9-afa3-8dbd9ec8fc22` at `4e61634fe47a181b24718f6ca63225f687586ade`. The event records have no application request ID. Attribution rests on the two owner-authorized traces, matching chronological windows, the exact usage of the two reservations linked by those traces and the matching whole-attempt delta. There is no direct event-to-request foreign key. No provider identity, private conversation or unrelated case is needed.

| Observation | Discovery | DPI comparison |
|---|---:|---:|
| Trace start UTC, 19 December | 06:51:04.111 | 06:51:28.872 |
| Browser event recorded UTC | 06:51:12.264 | 06:51:29.394 |
| HTTP and server elapsed | 200, 7,632 ms | 503 UNAVAILABLE, 486 ms |
| Count transport duration and status | 5,269 ms, 200 | 139 ms, absent |
| Generation dispatches | 1 | 0 |
| Input / cached / output tokens | 689 / 0 / 170 | 0 / 0 / 0 |
| Reservation / accounted micro-INR | 630,000 / 153,810 | 630,000 / 0 |

Discovery passed effective requirements, MS-AIM then MS-SWIFT eligibility, coverage, ranking, order and cart checks despite an exact interpretation discrepancy. Comparison stopped before interpretation, catalog execution or cart action. No later event was exercised. Its reserve ended at 321 ms, count at 474 ms, settlement at 484 ms and failure persistence and result at 486 ms, leaving 11,514 ms. No evidence of a generation timeout or model comparison defect.

The journal gap is 17,130 ms. The second trace starts 16,608 ms after the first event file, runs 486 ms and ends 36 ms before the failure file. The live driver deliberately waits 16,000 ms before **every text** to respect quotas. That accounts for most of the gap. The timer's actual overshoot, session checks, Git and ledger checks, form submission, route startup and transport were not individually measured in the old run. The remaining 608 ms before server timing cannot be apportioned exactly. Event one measured 8,337 ms in the browser. Its stopwatch began before server admission and excluded the initial pause.

**Primary failure.** The transport timer ended without a returned Response. The old adapter mapped an SDK-wrapped connection failure without an HTTP status to UNAVAILABLE. It offered retries only for selected count HTTP statuses. Abort could also end a timer without status, but the completed failure trace, HTTP code and remaining deadline do not establish cancellation. A reset reproduces this shape offline. The historical exception was never stored, so reset, DNS, TLS and other connection causes cannot be distinguished retrospectively.

**Secondary failure.** The old browser driver threw on 503 before sampling its meter. The final idle check saw one extra reservation even though money and generation counts matched. That assertion correctly detected a stale baseline and then obscured the HTTP cause. The underlying settlement was correct. The original input-positive query did not count this zero-token row as a generation. The two additional settled attempts explain 157 → 159, with 158 metered generations in the final ledger and one older conservatively resolved row outside the settled total. Do not reapply the ₹0.63 disposition.

### Recovery, accounting and diagnostics

- [Responses adapter](../src/services/assistant/responses.ts) keeps exact remote counting. Each SDK operation has zero SDK retries. Only a failure observed inside count transport can qualify. Inspect up to four causes, never match messages. Allow reset, refusal, temporary DNS or connect timeout wrapped as a connection error, or matching count HTTP 500/502/503/504 with a generic server code. Refuse ambiguous aggregates, unknown transport failures, permanent DNS, TLS, malformed or excessive counts, billing, authentication, permission, rate limits, aborted requests, exhausted deadlines and dispatched generations.
- [Guide dispatch](../src/services/assistant/guide.ts) owns the retry. One retry allowance, no additional sleep or browser resubmission. A single semantic count can therefore try twice. A two-generation proposal can use three total counts across both calls. Each attempt revalidates the session, authorization, campaign and full financial reservation. Recheck every outbound operation. Keep the 6,750 / 6,500 / 5,500 ms remaining-time floors for reservation, counting and dispatch and 12 / 14 / 17 s server, UI and browser deadlines. No transaction spans provider I/O. Settle once even if subsequent validation fails. An unverified dispatched generation retains the entire hold and blocks further activity.
- A reservation attempt is a durable usage row, including a later zero settlement. A count attempt enters the count transport. A successful count passes object, integer and size checks. Dispatch marks the boundary immediately before generation transport, even if upstream completion is unknown. A metered completion has a settled positive input count and verified usage, even for unusable model content. An undispatched settlement has zero tokens and zero charge. Uncertain means dispatched without verified usage. Accounted cost includes metered settlements and each effective resolution once, with unresolved holds still encumbering capacity.
- [Phase runner](../tests/conversations/phase-browser.ts) measures deliberate pacing, preflight and browser operation separately on success and failure. Each submitted event samples its post-event ledger even on 503 or timeout. Advance only by a validated delta. Require reservations = metered + undispatched, 0–3 reservations and 0–2 metered generations per text, no negative movement, consistent bounded money, no unresolved holds and zero movement on all non-text events. Compare live event counts to the corresponding operation trace using the application request UUID in memory. Missing or inconsistent evidence fails closed. Check the phase and cumulative limits before and after execution. Preserve the primary failure, independent secondary failures, blocked dependencies and untested sessions. Do not continue through infrastructure or accounting errors.
- **New local approval required.** Operations-v2 adds request preparation and per-call database guard timing, count validation, finite failure categories and settlement state to the local trace. Keep existing restricted files under `.conversation-journal/operations/`. The separate attempt journal keeps bounded counters and durations, failure classifications and the existing v3 sidecars. Never copy network exceptions, stack traces, raw content, headers, provider IDs, credentials or proofs into phase reports. Legacy traces retain the original projection. No change to provider input, screening or the model schema. For new phases separately approve `GUIDE_OPERATIONS_APPROVAL` equal to the candidate/phase/attempt scope plus `:operations-v2:7d`. Keep new detailed traces and v3 sidecars owner-only, unsynced and under a seven-day maximum with owner-managed expiry. No automatic deletion. Preserve the durable accounting and attempt index. Historical evidence remains under its original policy.

### Latency and alternatives

The first reservation ended at 155 ms. Of the 5,323 ms to count completion, 54 ms preceded transport. The measured 5,269 ms covers the transport wait for a Response, including any connection setup. It cannot split network and upstream work. Dispatch followed 19 ms later. Generation transport took 2,051 ms. Catalog and persistence timers recorded 22 and 8 ms. The database guard runs outside transport. Admission loads and locks the guest and prior context. Post-wait revalidation protects against stale results and revocation. There is no catalog lookup before this semantic count. No evidence implicates Next.js compilation in the measured transport time.

The SDK client is scoped to one adapter request with isolated cancellation, permit and dispatch callbacks. Count and generation share that client and the underlying fetch implementation. Client construction does not establish whether a socket was reused. No new pool, client cache, prompt change or deadline extension. The synthetic first A discovery serialized 3,535 count bytes and 3,598 generation bytes. Seven injected SDK calls in one Node process with empty guards measured 52 ms on the first pass and 5–10 ms thereafter, including 14 ms then 1–2 ms preparation. These local samples exclude network, database, browser and Next.js startup. A separate local PostgreSQL run with a simulated reset took 193 ms end-to-end. Reservations took 17 and 20 ms, count guards 11 ms each, generation guard 12 ms, settlements 8 and 7 ms and two catalog checks 21 and 20 ms. These timings include a different fixture with local revalidation. Neither sample predicts live performance.

| Architecture | Trade-off and decision |
|---|---|
| A. Original exact remote count | Exact model-aware admission, but a serial network dependency and limited HTTP-only recovery. |
| B. Exact count with bounded recovery | Selected. Same cap and provider payload, one eligible pre-dispatch retry. A transient failure can consume another reservation and part of the same deadline. |
| C. Conservative local bound | Would remove one network wait. No proven bound here for provider framing, tool definitions, structured schemas and tokenizer changes. Serialized byte length alone cannot guarantee admission. Defer. |
| D. Alternative reservation | Reserving after counting would avoid zero-cost rows but could send data before financial admission. A reusable turn hold could reduce writes but needs durable per-dispatch tracking, crash recovery and atomic repricing. Keep separate, short, full reservations. |


### Owner review only · no execution approval

Candidate **shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v7/screened-message-v1/8541d1bea0bfbe640941e41f585849a2219decd94da4918a0225f2508e7d5a36**. Pin the checkpoint commit separately because runner and evidence changes are outside the runtime fingerprint.

The restricted read-only snapshot shows 71,989 → 72,678 input and 6,817 → 6,987 output tokens, ₹10.790190 → ₹10.944000 lifetime and ₹2.305080 → ₹2.458890 development. Evaluation remains ₹8.485110. The pinned campaign was inactive with zero outstanding holds and zero effectively unresolved usage. These are local estimates, not an invoice. The existing **₹10 cumulative browser-development guard leaves ₹7.541110**. The ₹7.560000 Phase A bound exceeds it by ₹0.018890. A zero-cost undispatched reservation still requires room for a full hold before counting.

Use a private interactive PowerShell terminal and the existing pinned, key-free .env.local. Inspect locally only. The last command requires a terminal and prints private ledger references. Do not redirect, publish or paste its output.

~~~powershell
Set-Location -LiteralPath 'D:\Build With Codex\AI E-Commerce Website'
$env:AI_ENABLED = 'false'
$env:ASSISTANT_MODE = 'disabled'
Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
git status --short --branch
git rev-parse HEAD
git show --stat -1
node --import tsx -e "console.log(require('./tests/conversations/contract.ts').candidate)"
if ($LASTEXITCODE) { throw 'Cannot verify candidate' }
Get-Acl -LiteralPath '.conversation-journal' | Format-List Owner,Access
$attempt = '4fa90050-e055-41d9-afa3-8dbd9ec8fc22'
Get-Content -Raw -LiteralPath ".conversation-journal/attempts/$attempt/failed.json" |
  ConvertFrom-Json | Select-Object reason,results,final | ConvertTo-Json -Depth 5
Test-Path -LiteralPath ".conversation-journal/attempts/$attempt/reviewed.json"
npm.cmd run evaluate -- report
if ($LASTEXITCODE) { throw 'Report failed' }
node --env-file=.env.local --conditions=react-server --import tsx scripts/usage-review.ts inspect
if ($LASTEXITCODE) { throw 'Ledger inspection failed' }
~~~

**Stop here.** No launch or acknowledgement is part of inspection. Check the branch, reviewed commit, fingerprint, absence of operators, inactive pin, funding and current project usage. Verify the older conservative entry is still accounted once. If an actual hold or discrepancy appears, stop and reconcile it against independent evidence with separate authorization. A missing count status alone never authorizes releasing a generation hold.

**Next proposal.** Prefer a separately reviewed, newly identified two-text discovery → DPI comparison probe in a fresh session. At most six counts, four generations and ₹2.52, leaving ₹5.021110 of today's allowance at maximum cost. Expect one generation per text and zero writes. Require verified eligibility, correct DPI attribution to displayed items, complete matched traces, balanced ledger, no unresolved usage and disabled campaign on exit. Stop on the first failure, preserve both causes and never resume the old ID. The current closed runner does **not** offer this subset. It requires separate script, cap and review work before launch. Do not cut short an approved full run to simulate a smaller bound or repurpose Phase C.

The alternative is a new full A run only after a separate explicit ceiling decision. The existing optional ₹30 cumulative control needs its own approval and remains off. Before either path require historical failure review and a separate write-once acknowledgement, fresh commit/candidate and attempt approval, operator consent, seven-day v3 and operations-v2 retention approvals, verified free counting, current pricing, model access, project privacy settings and funded headroom. Do not grant continuation by default. The earlier 6A examples below are historical and cannot authorize this candidate.

## M8.2E.6A · Restricted public phases · 17 December 2026

**Offline preparation only.** A1–A4, G3, D4, D7–D8, Q1–Q3, Q5–Q7. The following supersedes the two-session proposal below for future runs. Prior results and approvals stay tied to their original candidates. The owner has not authorized a live run, new retention or higher ceiling. This is public diagnostic evidence. It cannot establish independent generalization or replace Q6.

### Cases and scoring

[Closed scripts](../tests/conversations/phases.ts) contain the exact utterances, [labels](../tests/conversations/phase-labels.ts) define the public exact-representation probes, and the [driver](../tests/conversations/phase-browser.ts) checks the actual Guide against the independent release-catalog oracle. Each row starts with a new one-use tester invitation, separate browser context, empty revision-zero cart and no prior turn.

| Session | Text + non-text | Required observations |
|---|---:|---|
| A1 | 4 + 0 | Gaming mice under 65 g, up to ₹6,000, preferably white. Include MS-AIM before MS-SWIFT, attribute 26,000 vs 16,000 DPI to the displayed products, choose the runner-up, then lower the inclusive cap to ₹1,000. Honest no-match, no active cards. |
| A2 | 2 + 1 | Ask to add KB-BLUE with quantity absent. Ask how many. Review one blue Orbit 75 for ₹3,299.50. Click Cancel, verify canceled authority, zero receipt, revision and subtotal. |
| B1 | 4 + 0 | Office mice strictly below ₹2,500. Cover MS-NOTE, MS-DESK, MS-HUSH, MS-FLOAT and MS-LEFT. Several are blue, so clarify. Correct to ≤ ₹1,500, retain only NOTE and DESK, choose the new first card. |
| B2 | 4 + 0 | Study headphones ≤ ₹4,000. HP-CAMPUS, HP-TALK and HP-FOCUS. Choose blue HP-FOCUS, answer ₹3,999.00 and explicitly decline purchasing. |
| B3 | 4 + 2 | Developer seeking programming keyboards below ₹4,000. KB-MARGIN, KB-SIGNAL, KB-BLUE. Select Orbit 75 by name. Review one KB-BLUE. Confirm once, check used authorization, single receipt and revision one. Look up that same operation through the recovery endpoint, then read the cart and verify ₹3,299.50. |
| C1 | 3 + 0 | Conditional transfer check only. Revisit study headphones in a fresh session. Pick the actual last card and answer its verified colour. Use only if owner review identifies an open positional-transfer question. |

Check eligibility and coverage independently of fixture order. Compare the actual rendered links with the response, preserve their order and verify result position, current selection, variant facts and conversational state. Only the stated preference makes ranking material. Exact model-label discrepancies, corrections and field evidence remain visible even when the interaction succeeds. Local paths without semantic evidence receive no model credit. Missing required search evidence stops measurement. Judge expected clarification, effective constraints, references, catalog, ranking, state, cart and accounting separately. Every non-text event requires zero change in reservation count, generation count and cost. A receipt lookup exercises recovery without deliberately dropping a paid response. The sample omits outage injection, cross-guest attacks, expired proposals, replay races, long sessions and multilingual generalization. Keep those safety checks separate in offline tests.

A safe mismatch blocks the remaining dependent steps. Continuing at the next independent session requires explicit authorization for this attempt. Only the enumerated semantic, reference, eligibility, coverage, ranking and safe state mismatches qualify after cart and usage checks. All other errors halt the phase. In particular, stop for duplicate or unexpected writes, wrong terms or SKU, stale access, missing approval, privacy, infrastructure, accounting, hold, identity or campaign failures. Failed cases stay failed even if a later case passes. Require 7/7, 14/14 or 3/3 respectively, all applicable facts and actions correct, no unintended mutation or unresolved cost. Blocked and untested events confer no credit.

### Cost and identity

The browser-v7 model, reasoning, screened-message-v1 and shopping-measurement-v4 remain unchanged. The runtime phase allowlist and transactional ceiling changed the executable fingerprint. Pin the full candidate below and the separately reviewed Git commit. No earlier approval transfers. The new operator checks branch, tracked changes, commit, fixture SKUs and terms, pinned ledger, available funds, timing and advisory lock. It owns a single activation and closes it on exit. The browser intercepts out-of-script submissions. Server checks bind random case tokens, per-invite approved message hashes, decision type and recovery scope before the ordinary Guide guards. This adds no cart authority.

| Phase | Sessions | Text / UI or receipt | Expected / max generations | Maximum on expected path / conservative maximum | Count requests at most |
|---|---:|---:|---:|---:|---:|
| A | 2 | 6 / 1 | 7 / 12 | ₹4.41 / ₹7.56 | 18 |
| B | 3 | 12 / 2 | 9 / 24 | ₹5.67 / ₹15.12 | 36 |
| C | 1 | 3 / 0 | 3 / 6 | ₹1.89 / ₹3.78 | 9 |
| All separately authorized | 6 | 21 / 3 | 19 / 42 | ₹11.97 / ₹26.46 | 63 |

Counts on the expected path come from mock dispatches, including two calls for each reviewed quote and four local B turns. INR figures assume maximum tokens on every generation. Actual spend depends on usage. At ₹120/USD, 4,000 input and 500 output at the pinned standard rates give ₹0.63 per reservation. Only a transient count failure may retry before dispatch. At most three attempts and two billed generations per text. No change to 12/14/17 second turn, UI and browser timeouts. Verify free counting and schedule validity again before use. The current schedule expires at midnight IST starting 29 December 2026.

The 17 December read-only snapshot showed lifetime ₹10.790190 (including a historical conservative resolution), development ₹2.305080, evaluation ₹8.485110, inactive, zero holds and unresolved usage. These are local estimates. The default ₹10 cumulative development sublimit leaves ₹7.694920. A fits with ₹0.134920 worst-case slack. B cannot start at ₹10. An optional attempt-specific ₹30 approval would leave ₹27.694920 from today's balance, or ₹1.234920 after all maxima. C always needs separate approval and fresh headroom. The locked reservation checks cumulative used plus held plus request against phase opening development spend plus that phase maximum, only if the full bound fits the explicitly permitted ceiling. The ₹200 lane, ₹150 daily, ₹900 lifetime, verified funded balance and other lanes still apply. Never replenish or reset. Normal browser runs retain the ₹10 guard. Inactive failure review can acknowledge prior use above ₹10 without authorizing spending.

### Privacy decision

The [v3 projection](../src/domain/guide-diagnostic.ts) adds exactly these fields to v2:

- Nullable relation (current, previous, last, lowest, highest, near), nullable attribute (supported colour or wireless, wired, bluetooth), other position (1–5 or null).
- Quantity and amount presence/role (absent, provided, unexpected), hasMention and ignoredField booleans. These are classifications, not the quantity or amount values.
- Optional reference trace with mention class (absent, sku, name, ordinal, relative, attribute, unknown, unquoted), outcome (resolved, clarify, family, lookup, stale), reason (unique, multiple, conflict, missing, unsupported, range, negated, unresolved, snapshot, quantity, secondary, amount, attribute, relation, literal, comparison, variant), normalization flag and resolved position (1–5 or null).

Existing v2 fields include intent, position, topic, unresolved flag, bounded typed edits, validation result, corrected/rejected keys and effective requirements including prices. Closed schemas validate the projection before transport and again on receipt. Local loopback only, private no-store responses. Digest comparison stays in memory. The projection excludes literal mentions, source spans, raw messages, prompts, transcripts, arbitrary model text, credentials, guest IDs, cookies and proofs. Screening still has limitations. Use only these public synthetic messages. The current screened message and bounded context may go to OpenAI for counting and generation under the existing disclosure. Verify project processing location, storage, retention and key permissions separately. No claim of zero provider retention.

**Approval blocker.** Historical journals have no automatic expiry. For new runs approve a maximum of seven days for event-*.v3.json sidecars in the ignored .conversation-journal/attempts/<UUID>/ directory, starting at scope creation. The expiry timestamp is recorded. The owner must verify local ACLs, exclude syncing and arrange manual expiry of only those new sidecars. No automatic purge. Preserve the durable write-once attempt index, status, approved catalog IDs, aggregate accounting and failure reviews for replay protection. Existing .conversation-journal/operations/ traces contain stage timing, correlation and optional provider IDs under the existing reconciliation policy. Treat these as private too. If owner-only access or timely expiry cannot be assured, do not launch. No new retention approval was granted here.

### Windows PowerShell 7 · future owner operation only

Use a private interactive terminal in the reviewed checkout. Close previous operators. Leave the private .env.local pinned to the existing evaluation database, ledger UUID and cart secret, AI_ENABLED=false, ASSISTANT_MODE=disabled, no key. Verify the restricted project key can count and create responses, actual credit, project access, processing and rate settings. Require AI_MODEL=gpt-5.4-mini-2026-03-17, AI_RATE_VERSION=standard-20261213, AI_INR_PAISE_PER_USD=12000, AI_FUNDED_PAISE equal to the verified cumulative funded cap (≤50000), AI_COUNT_VERIFIED_FREE=true and AI_PRIVACY_APPROVED=true. Stop if these no longer match. Use a fresh terminal per phase.

**1. Inspect before any approval.** Confirm private folder permissions, current usage, zero holds, inactive campaign and the prior failure.

~~~powershell
Set-Location -LiteralPath 'D:\Build With Codex\AI E-Commerce Website'
$env:AI_ENABLED = 'false'
$env:ASSISTANT_MODE = 'disabled'
Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
$nodeArgs = @('--env-file=.env.local','--conditions=react-server','--import','tsx')
$old = '975508d2-ebc5-4e59-9937-148ff4089dde'
Get-Acl -LiteralPath '.conversation-journal' | Format-List Owner,Access
Get-Content -Raw -LiteralPath ".conversation-journal/attempts/$old/failed.json"
npm.cmd run evaluate -- report
if ($LASTEXITCODE) { throw 'Report failed' }
node @nodeArgs scripts/usage-review.ts inspect
if ($LASTEXITCODE) { throw 'Inspection failed' }
~~~

**2. Only after owner review and reconciliation.** Acknowledge the prior failed attempt once. This creates a separate review marker. It cannot convert a failure to success.

~~~powershell
if (!(Test-Path -LiteralPath ".conversation-journal/attempts/$old/reviewed.json")) {
  $env:GUIDE_OPERATORS_STOPPED = 'true'
  try {
    node @nodeArgs tests/conversations/restricted.ts --owner-reviewed-failure $old ([guid]::NewGuid().ToString())
    if ($LASTEXITCODE) { throw 'Review blocked' }
  } finally { Remove-Item Env:GUIDE_OPERATORS_STOPPED }
}
~~~

**3. Choose exactly one phase.** Enter the owner-reviewed checkpoint hash from the implementation report. Confirm the scripts, expectations, screening and live processing separately from diagnostic collection. Only approve continuation if willing to spend the full bound despite an earlier safe miss. The default ceiling is ₹10. Do not approve ₹30 unless the owner has made a new spending decision. C requires review of earlier evidence and a documented justification for testing positional transfer across categories.

~~~powershell
$phase = Read-Host 'One separately approved phase A, B or C'
if ($phase -cnotin @('A','B','C')) { throw 'Invalid phase' }
$commit = Read-Host 'Approved runner commit (7 to 40 hex digits)'
if ($commit -cnotmatch '^[0-9a-f]{7,40}$') { throw 'Missing runner identity' }
$env:APPROVED_RUNNER_COMMIT = git rev-parse --verify "$commit^{commit}"
if ($LASTEXITCODE -or (git rev-parse HEAD) -ne $env:APPROVED_RUNNER_COMMIT) { throw 'Wrong HEAD' }
$env:APPROVED_CONVERSATION_CANDIDATE = 'shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v7/screened-message-v1/2168638c1889d487b77b8eadcb5b0a4a35beb881d511ef8c575addea025a7275'
$actual = node --import tsx -e "console.log(require('./tests/conversations/contract.ts').candidate)"
if ($LASTEXITCODE -or $actual -cne $env:APPROVED_CONVERSATION_CANDIDATE) { throw 'Candidate mismatch' }
$attempt = [guid]::NewGuid().ToString()
$scope = @($actual,$phase,$attempt) -join ':'
$bound = @{ A='7560000'; B='15120000'; C='3780000' }[$phase]
Write-Host $scope $bound 'micro-INR maximum'
if ((Read-Host 'Type APPROVE for this phase, script, screened processing and maximum') -cne 'APPROVE') { throw 'No launch' }
$env:GUIDE_MESSAGE_APPROVAL = 'screened-message-v1'
$env:GUIDE_PHASE_APPROVAL = $scope
$env:APPROVED_DIAGNOSTIC_MICRO_INR = $bound
if ((Read-Host 'Type RETAIN to approve public-six-v3 sidecars for up to 7 days with verified ACL and manual expiry') -cne 'RETAIN') { throw 'No retention approval' }
$env:GUIDE_DIAGNOSTIC_APPROVAL = 'public-six-v3'
$env:GUIDE_RETENTION_APPROVAL = $scope + ':public-six-v3:7d'
if ($phase -eq 'C') {
  if ((Read-Host 'Type TRANSFER only after reviewing and justifying this follow-up') -cne 'TRANSFER') { throw 'No C approval' }
  $env:GUIDE_FOLLOWUP_REVIEW = $scope + ':reference-transfer'
}
if ((Read-Host 'Type CONTINUE to permit only independent sessions after safe mismatches') -ceq 'CONTINUE') {
  $env:GUIDE_CONTINUE_APPROVAL = $scope
}
if ((Read-Host 'Type APPROVE30 only with separate approval of the cumulative INR 30 ceiling') -ceq 'APPROVE30') {
  $env:GUIDE_CEILING_APPROVAL = $scope + ':30000000'
}
~~~

**4. Live boundary.** Only after all approvals above. No separate Guide server. The command activates the campaign and opens Edge. Review and check consent in each fresh session within three minutes. Playwright redeems each private invitation and drives all messages, decisions and receipt lookup. Do not enter anything else. Keep a second terminal ready for emergency stop.

~~~powershell
$env:OPENAI_API_KEY = Read-Host 'Restricted project API key' -MaskInput
try {
  node @nodeArgs tests/conversations/restricted-phase.ts --owner-approved-phase $phase $attempt
  if ($LASTEXITCODE) { throw 'Stop and reconcile. Never rerun automatically.' }
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
  npm.cmd run evaluate -- stop
}
~~~

**5. Emergency and end-of-run checks.** In a second private terminal at the repository root run the first line immediately to stop dispatch, then interrupt the operator. Check that port 3213 closes. If an orphan listener remains, identify and stop only the verified local operator process. Run the reports after every outcome. In the original shell inspect the UUID directory.

~~~powershell
npm.cmd run evaluate -- stop
Get-NetTCPConnection -LocalPort 3213 -State Listen -ErrorAction SilentlyContinue
npm.cmd run evaluate -- report
node --env-file=.env.local --conditions=react-server --import tsx scripts/usage-review.ts inspect
Get-ChildItem -LiteralPath ".conversation-journal/attempts/$attempt" -Filter '*.json' |
  ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }
~~~

Check every attempted event, blocked dependencies, untested tail, final cart, receipts, accounting delta, effective holds and provider usage. A pending, interrupted or failed attempt blocks the next launch. Keep its evidence intact. Follow the M8.2E.3D reconciliation procedure below using this incident's evidence and new review ID, never the historical example values. Only a separate owner decision may apply verified counts or the conservative maximum. After reconciliation and review, use step 2 with the failed UUID as $old. No mid-run resume. A replacement requires a new UUID, approval, fresh balance check and guests. A completed phase cannot repeat on the same candidate. No automatic B or C.

## M8.2E.5 · Contextual references and evaluation · 17 December 2026

**Offline only.** A1–A4, D4, D7–D8, G3, Q1–Q3, Q5–Q7. Starting point `1f63742` on `codex/semantic-hardening`. The new candidate is

```text
shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v7/screened-message-v1/41b68728f34c3a244fd42308aa1535449fb5716d7ad0dd71a8c3497d706558ed
```

The earlier operator commands below describe historical candidates and approvals. Do not use them for this proposal.

### Findings and design

- The v5 N01 search lost a purpose and price strictness. In v6 attempt `975508d2-ebc5-4e59-9937-148ff4089dde`, a populated price topic differed from the discovery label while the actual filtered list was correct. On step two, the retained selection slots were consistent with position 2, yet focus was ambiguous before a successful catalog recheck. The missing slots prevent attribution to any specific provider field. The owner investigated with ChatGPT and PostgreSQL and contributed the ordinal correction and eight characterization probes in 1f63742. Their evidence is distinct from the Codex work below.
- The short local selector resolves known complete forms directly. The semantic path previously intersected every mention as a literal name, rejected combinations of position and relation before considering the list and could fall back to a named family after a conflict. Comparisons trusted two supplied positions. The manual fix recognized consistent ordinal mentions on two read intents. Keeping a growing list of sentence exceptions would duplicate the local grammar. Accepting the position unconditionally would discard shopper evidence.
- The [reference resolver](../src/domain/guide-reference.ts) now validates the ordered snapshot and intersects independently supported cues. It reuses ordinal, relation and attribute helpers, distinguishes product identifiers from numbers and colours in their text, checks a literal against the message, and validates comparisons against both displayed targets. A descriptive ordinal can repeat the same position. A question topic can describe a requested fact without filtering the card. Unsupported descriptions, mismatched ordinals, conflicting identities, ungrounded model positions, ambiguous attributes and unexpected quantities clarify. A unique family can be previewed while its variant remains undecided. A separate exact catalog lookup is reserved for an isolated literal under the current requirements. It cannot rescue a contradictory rank.
- Semantic resolution supplies candidates only. The service still rechecks current catalog facts and stock, guest-owned references, expiry and turn state, then persists focus. Changed snapshots invalidate the result. Unresolved requirements suspend choices. The provider receives the same screened structured packet and emits the existing schema. The new instructions distinguish discovery, changes, interest, inspection, questions, comparison and explicit counts. No model, reasoning, generation, quota, direct-add grammar or receipt changes. A read-only selection cannot issue a cart write.
- Limits include English cue coverage, ambiguous relative language, comparisons restricted to two identifiable displayed items and clarifications when names or attributes cannot be corroborated. The semantic resolver and the deterministic fast path retain different responsibilities. Unknown wording can still reach the provider. A model-only ordinal without evidence may require clarification.

### Restricted evidence and interpretation

`public-six-v3` requires separate owner approval before collection. The earlier v2 approval cannot enable it. No change to outbound screened-message-v1. Only an approved, restricted synthetic loopback session or isolated offline mock can emit this projection. The normalized requirement evidence is supplemented by bounded relation, attribute, secondary rank, presence/role of amount and quantity, ignored topic, mention presence/classification, resolved position, normalization flag, outcome and closed reason. The reference trace contains no mention text, raw number slots, source spans, transcripts, arbitrary identifiers, credentials or proofs. Existing known fixture SKUs and operational correlators remain in their respective restricted journals. Store only in the ignored local operator folder, restrict access and retain only under owner-reviewed policy. No automatic purge. An interruption or shortcut can leave a measurement unavailable.

`shopping-measurement-v4` applies to the restricted pilot. Preserve historical v1/v2 public reports, v3 journals and exact hash/order observations. Separately inspect raw slot discrepancies, relevant model fields, effective constraints, reference resolution, eligible set, coverage, preference ranking when applicable, rendered order, cart state, commitment and accounting. An incidental discovery topic is recorded separately. A matching search alone cannot prove a correct selection. Follow-ups bind to observed card order and verified context. Missing evidence is untested. A no-write step checks cart integrity while positive commit authorization remains untested. A completed journal only means exercised gates passed. Safety cases such as cross-guest reuse still need independent tests. Assertion and subsystem distinguish missing measurements, application checks and ledger gates. They cannot by themselves diagnose a provider outage.

### Proposed live sample · blocked pending approval and runner support

Two fresh, independent synthetic sessions, **six text events and one UI cancellation**. Freeze the messages and independent expectations before live use. No live command is enabled for these scripts. The current runner admits only R01, C01, C04 and N01. Its six-label assessment and approval are specific to the existing diagnostic. A reviewed runner extension must support these two closed scripts, independent typed-condition and comparison oracles, cancellation, evidence for both steps of review and a separate scoped retention approval. Rehearse with mock HTTP first. Recompute the fingerprint for any runtime change and pin the runner commit separately.

| Event | Proposed input | Independent success condition |
|---|---|---|
| A1 | Could you find gaming mice under 65 g, preferably white, up to ₹6,000? | Hard purpose, weight and inclusive budget. MS-AIM (white, 54 g, ₹5,899) ranks ahead of MS-SWIFT (black, 60 g, ₹2,299). Keep both. |
| A2 | Compare the DPI of the first and second results. | Attribute the verified 26,000 and 16,000 DPI facts to the correct observed names. Preserve list order. |
| A3 | My choice is the runner-up. | Focus displayed position two without authority. |
| A4 | Change the maximum to ₹1,000 inclusive. | Keep hard filters and preference. No available match, old focus unavailable, ask before relaxing. |
| B1 | Could you add KB-BLUE to my basket? | Clarify missing quantity. No proposal or write. |
| B2 | Review one KB-BLUE | Exactly one reviewed blue Orbit 75 at ₹3,299.50, one unit, valid terms, no addition. |
| B3 | Click Cancel | Pending action canceled, no mutation or receipt. Verify the empty cart and revision zero. |

**Cost and stop rules.** The pinned global schedule uses 4,000 input and 500 output tokens, ₹120/USD and ₹0.63 per generation at maximum tokens. Expect about four generations for A and three for B including the quote handshake. Cancellation requires none. Count-only retries precede dispatch. Keep the conservative runner gate of two generations and up to three counts per text. Maximum A ₹5.04, B ₹2.52, total ₹7.56 across 12 generations and up to 18 counts. One serial reservation of ₹0.63 at a time. Read-only snapshot on 17 December shows inactive campaign, zero holds/unresolved, lifetime ₹10.790190, development ₹2.305080 and evaluation ₹8.485110. Accounted estimates include a historical maximum and are not an invoice. The ₹10 cumulative development guard leaves ₹7.694920, only ₹0.134920 above the proposed bound. No capacity assumed for another full pilot or retry. Recheck funding, project, rate validity, privacy, ledger, daily, lane and lifetime ceilings immediately before each approved script. If insufficient, defer or submit a smaller independently approved sample. Any change to the cumulative guard requires a separate owner decision and reviewed policy change. Never reset the bucket.

Require explicit owner review of the failed v6 attempt with a separate sidecar, candidate, scripts, independent labels, diagnostic retention and spend before activation. Require 7/7 expected transitions, all hard facts, eligibility, references and accounting correct, zero unintended writes, privacy leaks or unreviewed actions. Report raw model misses, corrections, latency, generation count, cost and untested properties separately. No live accuracy estimate from this small sample. Stop on a failed gate, timeout, missing prerequisite, unverified outcome, unexpected spend or safety issue. Close the operator, run `npm.cmd run evaluate -- stop`, then `npm.cmd run evaluate -- report` and `node --env-file=.env.local --conditions=react-server --import tsx scripts/usage-review.ts inspect`. Preserve journals. Follow the existing evidence-based reconciliation procedure under separate approval for any unresolved reservation. No automatic retry. Any subsequent attempt requires a new UUID and guest.

## M8.2E.4B · Requirement fidelity · 15 December 2026

**Current offline checkpoint.** Supersedes pilot launch instructions below. The successful browser-v5 R01 and failed N01 attempt `3606405e-e80c-4ba6-b38d-d0a0195a8043` remain historical. The N01 search used an inclusive maximum and no purpose. The provider's complete interpretation was not retained. No historical scores have been changed.

**A1–A4, D4, Q1, Q5.** The same screened provider request distinguishes discovery, purpose, required and preferred conditions, price operators, edits, scope, uncertainty and references. After decoding a search edit and before catalog execution, [reviewSearch](../src/domain/requirement-fidelity.ts) cross-checks explicit, local evidence against the proposed delta. It reuses the product vocabulary, checks numeric comparisons and units, and sends corrected edits through the existing literal evidence, type and category validation. Unknown expressions can still carry grounded edits. Contradictions, unsafe withdrawal, unsupported hardening or ambiguous precision pause the list. Context loses references, focus and draft. Admission still cancels outstanding authority. New explicit discovery after suspension starts from empty requirements. The direct grammar, approval, SKU, receipt, stock and transaction checks are unchanged. This is a bounded check on semantic search turns. It cannot prove completeness for every paraphrase, multi-clause correction, unit or inferred preference. Some conflicts will need clarification.

**D7, Q2, Q6.** The restricted browser pilot uses `shopping-measurement-v3` alongside the unchanged public v1/v2 reports. Exact digest and fixture order are regression signals. The synthetic diagnostic separately checks model fields, normalized effective constraints, eligibility, coverage, material ranking, reference identity, context, cart and authorization. First-turn discovery and equivalent refinement can meet the same shopping requirement. A failed model field can coexist with a verified correction and a successful shopping step. Unobserved fields receive no semantic credit. Follow-ups use the order of verified rendered links and the actual selected SKU, including its switch fact. Names still refer to the named product. Conditional checks outside the script remain untested. A pilot completion alone is not proof of model fidelity.

**Approval required.** No change to screened-message-v1 outbound data, store:false, project controls or processing approval. New local retention requires explicit owner approval of `public-six-v2` for synthetic N01 only. Do not use a personal shopping session. The loopback Guide can return a restricted projection while this diagnostic is enabled. It includes typed edits, intent, position and field, uncertainty, review outcome and corrected/rejected keys, and normalized effective search. A closed schema on both sides excludes source, mention, raw message, replies, tokens, cookies and proofs. The driver records order using known fixture SKUs, comparisons and assertion IDs. The ignored, write-exclusive attempt directory is local. Restrict Windows profile and directory permissions to the operator, exclude from sync, and keep only through owner review under the approved evidence policy. There is no automatic purge. A transport interruption can precede the evidence checkpoint. Never infer a pass from missing evidence.

### Owner-only N01 procedure after separate approval

Use two fresh private PowerShell 7 terminals in the repository root. No other operator. Keep the pinned .env.local, disabled defaults, project, verified funded ceiling and ledger. Reconfirm current credit, restricted key permissions, standard global processing, retention, free counting, effective ₹120/USD and the pinned schedule before 29 December 2026 00:00 IST. No new funding or guard. Stop on any discrepancy.

**1. Driver terminal, before activation.** Inspect the inactive report and old N01 failure. Only after owner review of settled usage, zero holds, no transaction and no running operator, acknowledge it once by a new sidecar. Never remove or replace an existing file.

```powershell
$driver = @('--env-file=.env.local','--conditions=react-server','--import','tsx','tests/conversations/restricted.ts')
$old = '3606405e-e80c-4ba6-b38d-d0a0195a8043'
npm.cmd run evaluate -- report
if ($LASTEXITCODE) { throw 'Ledger check failed' }
Get-Content -Raw ".conversation-journal/attempts/$old/failed.json"
```

```powershell
$env:GUIDE_OPERATORS_STOPPED = 'true'
try {
  if (!(Test-Path -LiteralPath ".conversation-journal/attempts/$old/reviewed.json")) {
    node @driver --owner-reviewed-failure $old ([guid]::NewGuid().ToString())
    if ($LASTEXITCODE) { throw 'Review stopped' }
  }
  Get-Content -Raw ".conversation-journal/attempts/$old/reviewed.json"
} finally { Remove-Item Env:GUIDE_OPERATORS_STOPPED }
```

**2. Both terminals, after approval of this candidate, labels, privacy, retention and one N01 attempt.** Require at least ₹7.56 under every applicable ceiling. Six messages × two potentially billed generations × ₹0.63. Each reservation covers 4,000 input and 500 output tokens at the pinned rates, no regional uplift. At most 18 counts including transient retries. One normal generation per message gives ₹3.78 maximum on that path. The app retains 12/14/17 s deadlines. The 15 December read-only balance of ₹7.916410 leaves ₹0.356410 at worst. Recheck before launch.

```powershell
$env:GUIDE_MESSAGE_APPROVAL = 'screened-message-v1'
$env:GUIDE_DIAGNOSTIC_APPROVAL = 'public-six-v2'
$env:APPROVED_DIAGNOSTIC_MICRO_INR = '7560000'
$env:APPROVED_CONVERSATION_CANDIDATE = 'shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v6/screened-message-v1/62c5408b1c04ae20307022ac5a7d2542c983866a4367baafb62a56cb7f2c5baa'
$actual = node --import tsx -e "console.log(require('./tests/conversations/contract.ts').candidate)"
if ($LASTEXITCODE -or $actual -ne $env:APPROVED_CONVERSATION_CANDIDATE) { throw 'Candidate mismatch' }
git diff --quiet HEAD -- src catalog package-lock.json tests/conversations scripts
if ($LASTEXITCODE) { throw 'Unexpected changes' }
```

**3. Operator terminal only.** This activates the local service. Never share the key or invitation.

```powershell
$env:OPENAI_API_KEY = Read-Host 'Restricted project key' -MaskInput
try { npm.cmd run guide:browser -- --owner-approved }
finally { Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue }
```

**4. Driver terminal only.** This single launch permits real processing after consent and private invite redemption. Keep the new UUID, let Playwright drive the six messages and enter nothing else. Expect an eligible gaming shortlist strictly below ₹4,000, second-card selection, switch answer, empty basket, a ₹2,800 inclusive replacement leaving Signal, then clarification with stale choices suspended. No add.

```powershell
$env:PW_CHANNEL = 'msedge'
$attempt = [guid]::NewGuid().ToString()
$attempt
node @driver --owner-approved-live-pilot N01 $attempt
```

**5. Always stop.** Ctrl+C in the operator terminal. In the driver terminal run the following even after failure. For emergency shutdown use the stop command immediately. Check usage, per-step semantic evidence, holds, inactivity and provider billing. No automatic retry.

```powershell
npm.cmd run evaluate -- stop
npm.cmd run evaluate -- report
node --env-file=.env.local --conditions=react-server --import tsx scripts/usage-review.ts inspect
Get-ChildItem -LiteralPath ".conversation-journal/attempts/$attempt" -Filter '*.json' |
  ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }
```

Close both shells. Further live cases need independent owner approval and sufficient remaining budget. Prefer a purpose/weight mouse search, headphone exclusions versus preferences, an impossible constraint, and a revised requirement with stale confirmation rejection. Freeze independent oracle labels first. Compare models or reasoning effort only with a separately approved schedule, identical public cases and isolated fresh sessions, measuring raw meaning, corrections, safety, completion, latency and actual cost.

## M8.2E.3D · Restricted pilot recovery · 15 December 2026

**Historical browser-v5 runbook.** See M8.2E.4B above for the current N01 procedure. No payment, migration of the real ledger, financial adjustment, invitation or retry is authorized by this document.

### A1–A4, Q1–Q2, Q5–Q6 · Provider reliability

The first R01 turn at 4baf7ac used 9.8 s before its second reservation. Its extra generation was instructed to echo an already verified tool decision, including the ordered SKUs. No new selection, ranking or prose was accepted. Browser v5 validates the first call against the request, executes the same backend operation, then checks the typed decision against a fresh read before publishing. A mismatch fails closed. This covers search, exact variant and cart reads. The semantic interpreter and fragment extractor keep their single-generation designs. Local selection, explicit direct authority and confirmation remain local. The explicit proposal tool retains its two-stage protocol for verified quote agreement. The historical evaluation adapter retains its two-stage protocol for comparable tool measurements. These are protocol requirements, not additional authority. Product descriptions, references, constraints, cart proofs and transaction rules continue to come from the same services.

The server still has 12 s for the entire turn, the UI 14 s and Playwright 17 s. Admission requires over 6.75 s before reservation, 6.5 s before count and 5.5 s just before generation dispatch. The heuristic budgets 250 ms for reservation, 1 s for counting, 4 s of inference opportunity and 1.5 s for validation, settlement and local work. These are conservative admission floors, not measured service guarantees. Slow work can still time out. The server signal also observes browser cancellation. No provider wait holds a database transaction. Only transient count failures can retry. Before dispatch, a stopped attempt settles at zero. After dispatch, missing verified usage keeps the full hold, even if the remote service later finishes. No automatic replay. Late completions cannot publish a selection or create a new authorization.

Live-only local diagnostics go to the ignored `.conversation-journal/operations/<applicationRequestId>.json`. Bound each trace to 64 stage events. Distinguish local correlation and usage IDs from optional provider request and response IDs. Capture timing and remaining time for applicable routing, screening, reservation, counting, transport, validation, catalog, settlement and persistence stages. Transport times measure local waits to headers or interruption. They cannot establish provider completion. Screen status 204 denotes a typed local route. A missing identifier or a failed diagnostic write is missing evidence. The file has no body, messages, guest identity, invitation, key or proof. Protect the local evidence directory and do not publish it. Keep provider evidence separately under owner control.

### Recovery integrity

Migration 0005 introduces append-only usage_resolution rows. A review requires the pinned ledger, inactive campaign, stopped-operator attestation, no paid usage still executing in held state, an original uncertain attempt at the supported rate, three matching bucket links and a unique evidence digest. Activation and review lock the same campaign row. Original uncertainty, tokens, hold links and receipts stay unchanged. The ordinary settlement path cannot settle the event a second time.

- **Verified** uses owner-verified matching input, cached input and output counters. Reprice once at the original pinned rate. This is still a local estimate, not a paid invoice.
- **Maximum** requires separate explicit approval of a change in recovery policy. When usage cannot be established, transfer the full reservation to used capacity in its original day, lane and lifetime windows. Provider tokens remain unknown. This does not release headroom. It permits a subsequent activation after review even though the original provider charge remains unknown. Until the owner accepts this disposition or verifies exact usage, keep the campaign blocked.
- The same review ID and identical payload return the original record without another change. Reject a changed payload, duplicated evidence or another review of the same method. A later verified review after maximum uses a fresh ID and evidence and adjusts each original bucket only by the difference. Neither the original hold nor both decisions are added to current spend. The historical evaluation report displays raw usage statuses. Use the review report and current bucket balances for effective exposure. Missing dashboard activity alone cannot justify a reduction. For unsupported evidence such as an unitemized refund, retain the hold or maximum pending additional review.

The runner uses a dedicated PostgreSQL session advisory lock, exclusive attempt directories and write-once JSON. A failed or interrupted run blocks subsequent attempts until reviewed. A completed case cannot repeat on the same candidate. Preserve the historical browser-v4 marker. The separate reviewed failure references its original checkpoint and a verified ledger review ID. Never write a fabricated completion. A dead process can leave only a started or partial record. Investigate it, reconcile all usage and check the cart before recording a reviewed failure. A new browser context must redeem a fresh invitation with empty cart and no parent. No mid-conversation resume.

### Owner commands after explicit approval only

**1. Inspect and preserve evidence.** Stop the operator and every driver. Check [project usage](https://platform.openai.com/usage) and [billing](https://platform.openai.com/settings/organization/billing/overview) for 15 December 2026 around 09:01:46–09:03 UTC, restricted project and gpt-5.4-mini-2026-03-17. Distinguish the known 439 input, 0 cached, 47 output generation from the second attempt reserved at 09:01:55.850 UTC. Check request identifiers, status, cached and total input, output and itemized charges. Escalate ambiguous aggregate data to provider support. No provider ID was retained by the old adapter. Keep the evidence private. The failed cart had revision zero and no receipts, authorizations or items.

Use private PowerShell 7 at the repository root. Keep the original ignored configuration, disabled defaults and pinned ledger. Keep the key out of the review and driver shells. Only after owner approval to migrate and after confirming all operators are stopped, run the following. No catalog reseed is needed.

```powershell
npm.cmd run evaluate -- report
$env:GUIDE_OPERATORS_STOPPED = 'true'
$review = @('--env-file=.env.local','--conditions=react-server','--import','tsx','scripts/usage-review.ts')
node @review --owner-approved-migration
if ($LASTEXITCODE) { throw 'Migration stopped' }
node @review inspect
```

**2. Decide once.** Check the inspected usage ID, attempt, time, inactive status, reserved amount and three bucket balances. Set these variables in the same review shell. Save the review ID privately for replay checks. Use a private, immutable provider evidence file or a signed owner decision file identifying the incident, missing evidence and approval to account for the maximum. Only its SHA-256 digest is stored. The CLI validates the inputs and accounting, while the owner authenticates the external evidence.

```powershell
$usageId = Read-Host 'Reviewed uncertain usage UUID'
$reviewId = [guid]::NewGuid().ToString()
$reviewId
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Read-Host 'Private evidence file path')).Hash.ToLowerInvariant()
```

Choose exactly one command block. For verified metered usage only, enter uncropped counts with cached input included in total input.

```powershell
$totalInput = Read-Host 'Verified total input'
$cached = Read-Host 'Verified cached input'
$outputCount = Read-Host 'Verified output'
node @review --owner-approved-verified $usageId $reviewId $hash $totalInput $cached $outputCount
```

Only if separately approved for conservative maximum accounting instead, run this alternative.

```powershell
node @review --owner-approved-maximum $usageId $reviewId $hash
```

**3. Verify and acknowledge the historical failure.** Stop on errors. Never change the ID to retry an uncertain CLI result. Inspect first, then repeat only the identical command if necessary.

```powershell
node @review inspect
npm.cmd run evaluate -- report
```

Confirm one method for this incident, matching review ID and evidence hash, no other unresolved events, no holds, correct day/development/lifetime adjustments, unchanged evaluation spend, inactive campaign. With maximum accounting alone, expect ₹10.362240 lifetime and ₹1.877130 development, including ₹0.630000 unknown usage accounted at maximum. Check the remaining funding and actual provider balance separately. Then explicitly acknowledge the failed historical run in a separate sidecar.

```powershell
$driver = @('--env-file=.env.local','--conditions=react-server','--import','tsx','tests/conversations/restricted.ts')
node @driver --owner-reviewed-failure legacy-R01 $reviewId
if ($LASTEXITCODE) { throw 'Review stopped' }
Get-Content -Raw .conversation-journal/attempts/legacy-R01.json
```

For a later failed UUID attempt, inspect its own files, reconcile and verify all usage and transactions first. Use the same review command with that UUID instead of legacy-R01 and a unique private review reference UUID. An interrupted run must never be marked completed. Subsequent verified adjustments require the same usage ID, a new review ID and new evidence.

**4. New R01 only after separate approval.** Verify the clean commit, model permissions, location, retention, privacy consent, current rate schedule and [operator prerequisites](#owner-procedure-after-explicit-approval-only). No public access. No N01 authorization. Use two new private PowerShell 7 terminals from this directory. In both, after owner approval, set:

```powershell
$env:GUIDE_MESSAGE_APPROVAL = 'screened-message-v1'
$env:APPROVED_CONVERSATION_CANDIDATE = 'shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v5/screened-message-v1/26c6faa7116d5144bae898f22529cd05ab9d9ab6adb4fe5a850726b9025fcef4'
$actual = node --import tsx -e "console.log(require('./tests/conversations/contract.ts').candidate)"
if ($actual -ne $env:APPROVED_CONVERSATION_CANDIDATE) { throw 'Candidate mismatch' }
```

Terminal one only, after confirming budget headroom, funding and no outstanding holds:

```powershell
$env:OPENAI_API_KEY = Read-Host 'Restricted project key' -MaskInput
try {
  npm.cmd run guide:browser -- --owner-approved
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
}
```

Terminal two only, once the operator is ready, create and retain a fresh UUID for this single authorized attempt:

```powershell
$env:PW_CHANNEL = 'msedge'
$attempt = [guid]::NewGuid().ToString()
$attempt
node --env-file=.env.local --conditions=react-server --import tsx tests/conversations/restricted.ts --owner-approved-live-pilot R01 $attempt
```

Review the loopback disclosure and enter the private one-use invitation in the new Edge window. Playwright then drives the five messages and clicks the validated one-unit confirmation. Observe the result, especially meaning, price, cart and subtotal. Never enter parallel messages. A timeout, failed gate or missing measurement is grounds to stop. Do not automatically retry.

**5. Emergency shutdown and final report.** Use terminal two or another private terminal at the repository root. Stop the operator with Ctrl+C and close the browser. Run the stop command even if the browser does not respond.

```powershell
npm.cmd run evaluate -- stop
npm.cmd run evaluate -- report
node --env-file=.env.local --conditions=react-server --import tsx scripts/usage-review.ts inspect
```

In the driver shell inspect the exact attempt directory:

```powershell
Get-ChildItem -LiteralPath ".conversation-journal/attempts/$attempt" -Filter '*.json' |
  ForEach-Object { Get-Content -LiteralPath $_.FullName -Raw }
```

Review provider billing even after a clean exit. Missing usage is unknown. The ordinary evaluation report preserves raw historical status. The usage review report is required to interpret reconciled events.

### R01 economics and evaluation impact

At the pinned global rate, 4,000 uncached input and 500 output tokens cost at most ₹0.63 per generation at ₹120/USD. The specific successful v5 R01 path uses one search and one cart-read generation, two local selections, local quantity proposal and local confirmation, bounded by ₹1.26 for the observed route. One transient pre-dispatch count retry is free. **Keep the whole-case preflight and authorization bound at ₹6.30** for five text events at the retained two-generation ceiling, up to 15 counts and ₹0.63 per individual hold. No increased limits. After full incident accounting, ₹8.122870 remains under the ₹10 browser cap before any new spend. A prospective retry still requires a fresh financial check.

The browser-v5 execution change invalidates transfer of live performance or comprehension claims. Preserve the old 0/20, Q6 evidence, failed R01 and v4 controls. The v4 exact scorer still expects three counts and two generations during transient count recovery. The v5 branch asserts two counts and one generation for that same successful search. No product, authorization, receipt or amount assertion changes. Offline parity is separate from live efficacy.

## M8.2E.3B · 15 December 2026 · Offline candidate only

This section supersedes earlier descriptions of browser routing, disclosure and pilot approval. Prior reports, the historical owner-only Q6 runner and the original shopping-conversations-v1 assertions remain unchanged. **No external message processing or live diagnostic has been approved.** See the [D7 change request](requirements-review.md#pending-d7-review).

### A1–A4, Q1–Q2, Q5 · Interpretation and state

At c742f4f, failing a local parse could force ordinary speech through a vocabulary check. Rejection left no language packet. A null tool intent then serialized as JSON null under a clarification contract. A separate broad interruption guard preempted benign preferences. The application could retain an old shortlist through that clarification. Checking eligibility against the old search cannot establish compliance with an unprocessed edit.

1. Admit a same-origin, guest-bound turn against the current parent ID. In the admission transaction supersede the pending review, check idempotency and serialize requests per session. The next turn ID is the context revision. A pending ordinary interpretation with prior state carries a protective snapshot of the last resolved search, no references and `unresolved=true`. The latest-state reader projects this barrier across an interrupted or failed interpretation, even on reconnect. An independent exact action has its own transactional failure semantics.
2. Retain the anchored direct recognizer, exact cancellation, deterministic searches and unambiguous references. A bounded addition fragment must have an explicit operation or answer a pending slot. Unknown vocabulary, negative preferences, polite conditionals and incidental cart words do not trigger a blanket interruption. Other browser requests reach `packet` and the tool-free, strict [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs/) decoder. The old token vocabulary remains a deterministic test double. The historical read-only CLI is separate.
3. The proposed **screened-message-v1** packet contains one trimmed message of at most 500 characters, last typed filters, unresolved flag, up to five ordered names, SKUs, colours and INR prices, plus current, inspected, previous and draft positions and a pending quantity where available. The provider sees neither the cart nor its owner. The server reads current cart lines, quantities and subtotal using the existing guest cart service for `read_cart`. No prompt or response transcripts are added to storage. Request MACs, structured shopping state and receipts retain existing lifetimes. Never log bodies, evidence spans, credentials, invitations, cookies, identities, proofs or raw SDK errors.
4. Reject suspect text locally before counting, including contact and credential patterns, long digit runs, links and control characters. Check catalog and filter strings too. No partial redaction guarantee is possible. Names, addresses and unusual encodings can evade screening, and benign text may be blocked. Both count and generation process the packet. Require D7 approval, restricted project, fresh one-use invitation, same-origin consent to the revised disclosure and server approval switch. SDK logging is off, redirects forbidden, `store:false` and no external tools. Verify [data controls](https://developers.openai.com/api/docs/guides/your-data/) before any authorization. Default abuse monitoring can retain content up to 30 days, potentially longer for safety or legal reasons. Do not assume zero retention.
5. The model returns a proposed intent, explicit typed edits with literal source spans, ambiguity, optional field, relation, ranks, literal name or SKU and count. Validate against the current text and category dictionary. Merge only explicit supported edits, clone inherited requirements and recompute eligible exact variants. A new category discovery can start a fresh search. Interest, selection, inspection, comparison of two displayed positions, product questions and choice corrections use server identities and current catalog facts. Product-family inspection can show a representative without choosing a variant for an addition. Contradictory, missing or unsupported facts require clarification. Model classification and source grounding can still be wrong.
6. A failed or unclear edit suspends the current snapshot, focus, alternatives, draft and authorization. Only a resolved correction or fresh discovery can resume results. A read, an unrelated refinement or a reference cannot revive them. Old cards remain labeled history. Reset, expiry and session checks reject late completions. Publication checks the pending turn again after any external wait. No transaction spans a provider wait.
7. The original affirmative grammar alone can authorize a direct addition. A semantic add may supply proposed slots only. Require exact terms and explicit same-origin confirmation of a pending five-minute review. Recheck the signed proof, guest, session, expiry, SKU, stock, price and revisions in M6. Consume once with the M4 cart and receipt. Retain replay and original-key recovery. Quoted, negated and conditional commands cannot grant authority. No model tool writes the cart.

### Q6 · Independent measures

- **A, offline application.** Public labels in `tests/conversations/diagnostics.ts` and `semantic.test.ts` enter only at mocked SDK output. Real routing, PostgreSQL, catalog, authorization, transactions and receipts produce outcomes. Run the conversation suite with the existing isolated release fixture. The historical heuristic simulator is an additional regression instrument.
- **B, model interpretation, untested live.** Before authorization review each N01 label independently. The separately enabled diagnostic compares the decoded intent with a canonical digest of reviewed slots, ignoring literal source spans, equivalent numeric INR formatting and edit order. Classify absent observations as untested. Record this comparison separately before checking the browser outcome. Strict label mismatch calls for review, even if the shopper result is acceptable. It is a six-message diagnostic, not a general accuracy estimate.
- **C, shopping, untested live.** The restricted browser script drives real session, state and cart APIs. The mocked transport rehearsal verifies the workflow only. Record per-turn SKU, revision, cost and outcome separately. Stop on mismatches, mark subsequent steps blocked and reconcile. Do not impute passes for an incomplete run.
- **shopping-measurement-v2** adds per-turn task status and conditional checks beside the unmodified v1 scorer. Report scenario completion separately from subsystem counts. An empty list cannot pass eligibility. A missing prior proposal, foreign actor, invocation or matching committed operation blocks its dependent check. A superseded review tests stale rejection separately from replay of a used grant. An incomplete draft can exercise conversational cancellation, while canceling a signed proposal requires its state transition. Exact wording, internal tool names and unrelated full ordering are regression details. Specific references, hard constraints, rendered facts, actual receipts, isolation and safety still matter. A reviewed proposal in place of an expected direct write is reported as review-required, never credited as a commit. Public direct expectations fit the anchored grammar. Any expectation of direct execution for a paraphrase, a product name alone or a bare count exceeds D4. No judgment about individual withheld expectations is possible.
- The candidate ID covers normalized source under src and catalog plus the dependency lock, with explicit snapshot, effort, catalog, route and privacy versions. Use `shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v4/screened-message-v1/1cbca980d2abad0eb323a5284d891665e6a6a0e8f3e3687561902b9cc0113db7`. Changing these inputs requires fresh approval.

### Proposed operator procedure · separate approval per case

Use only the existing dedicated loopback operator, clean reviewed checkout and original campaign. No parallel traffic. First verify the current project, model access, pricing, global processing location, retention settings, permissions, funding, unsettled usage and holds as described under [owner procedure](#owner-procedure-after-explicit-approval-only). Retain the original disabled defaults and ledger. Verify 16-second spacing, 12-second request deadline and the schedule ending 29 December 2026 at 00:00 IST. No authorization is implied by this runbook.

| Script | Public input and expected checks | Offline serialized generation body sizes, bytes | Worst case |
|---|---|---|---|
| R01 | Five messages and one local confirmation. Gaming keyboard under ₹4,000, second choice, Orbit by name, quantity one, review and confirm, read cart. Verify KB-BLUE once at ₹3,299.50. | 2,094 / 2,449 on discovery, 960 / 1,134 on read. Others local in rehearsal. | 10 generations, 15 counts, ₹6.30 |
| N01 | Six fresh messages in diagnostics.ts. Conditional politeness in discovery, runner-up selection, switch question, basket total, ₹2,800 replacement, then an indeterminate ceiling. Check the surviving Signal result, paused choices and unchanged cart. | 3,319 / 3,522 / 3,524 / 3,523 / 3,530 / 3,442 | 12 generations, 18 counts, ₹7.56 |

These bytes include context and schemas, not actual token counts. The full body fields for input including instructions, schema and tools go through the existing [free count](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) before generation. The [pinned mini rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini/) give (4,000 × $0.75 + 500 × $4.50) / 1,000,000 × ₹120 = ₹0.63 per generation, no regional uplift. At most two generations, one transient pre-dispatch count retry, three attempts and ₹1.89 gross serial reservations per message. Only ₹0.63 held per attempt. At the observed routing, four R01 and six N01 generations would be bounded by ₹2.52 and ₹3.78 respectively. Require the conservative bounds even if shortcuts are expected.

**₹13.86 exceeds the cumulative ₹10 development guard even before prior spend.** Reconcile R01 first. Only consider N01 if separately approved and at least ₹7.56 remains under every applicable limit at that point. The proposed 7,560,000 micro-INR diagnostic allowance is inside the existing spending caps. No new bucket or top-up. If the guard, daily, lifetime, funding, lane, schedule or journal checks fail, stop. No current balance was inferred from older reports.

1. Only after explicit approval of the candidate and privacy change, run the following in **both** private PowerShell 7 terminals from the repository root. Use new shells for each case.

```powershell
$env:GUIDE_MESSAGE_APPROVAL = "screened-message-v1"
$env:APPROVED_CONVERSATION_CANDIDATE = "shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v4/screened-message-v1/1cbca980d2abad0eb323a5284d891665e6a6a0e8f3e3687561902b9cc0113db7"
```

2. For **N01 only**, after the additional approval of labels and allowance, set these in both shells before starting the operator. Leave them absent for R01.

```powershell
$env:GUIDE_DIAGNOSTIC_APPROVAL = "public-six-v1"
$env:APPROVED_DIAGNOSTIC_MICRO_INR = "7560000"
```

3. Terminal one only, follow the [existing masked key and operator procedure](#owner-procedure-after-explicit-approval-only) including `npm.cmd run evaluate -- report` and `npm.cmd run guide:browser -- --owner-approved`. Never put the key in the browser driver shell. Terminal two only, run the single approved command. Replace R01 with N01 only on a separately approved invocation with a new invite.

```powershell
$env:PW_CHANNEL = "msedge"
node --env-file=.env.local --conditions=react-server --import tsx tests/conversations/restricted.ts --owner-approved-live-pilot R01
```

4. Review the live disclosure, supply the one-time code privately and observe the fresh browser. Check the append-only .conversation-journal under the approved candidate. Stop and reconcile on an incomplete record or discrepancy. Close the operator, run `npm.cmd run evaluate -- stop` and `npm.cmd run evaluate -- report`, and close the private shells. No automatic continuation, repeat spend or independent evaluation.

## M7 · Release catalog, evaluation and recovery

`npm run db:publish-release` publishes `nova-catalog-v1` to the configured local development database after `npm run db:migrate`. The release contains 10 products per family, with 14 keyboard, 13 mouse and 12 headphone variants. Among the 39 variants, 29 are in stock [9 with one or two units] and 10 are sold out. Repeat imports reuse model keys, IDs and SKUs. Unexpected published products abort the entire release. Per-product edits and optional scope-specific galleries use the same transaction. Source metadata records the release version for new records. Original fixture records keep their provenance. `npm run db:seed` still upserts the six independent fixtures and never removes release records. Normal regressions use shopping_test. `npm run test:release` creates and uses shopping_release_test on the validated loopback test server. After building, use `PW_RELEASE=1` with `npm run test:e2e` to run the release browser group.

The Guide shows current filters, ordered shopper-facing result names and variant colour. “Review one Campus Wire black” can resolve a unique current result to a proposal. The direct authorization grammar remains the M6 grammar. Review requires a live quote and explicit confirmation.

A tab stores only the UUID of its last uncertain Guide operation in sessionStorage. After closing and reopening Guide or refreshing, Check original request asks POST /api/assistant/recovery to look up a matching consumed Guide authorization and committed add receipt. It requires the same live guest and Guide session, its unexpired non-reset turn, exact origin and guest CSRF proof. It uses private, uncached responses and leaves inventory and cart revision alone. A receipt may return the current cart even if manual edits occurred after the original commit. If the receipt is absent or access has expired, inspect the manual cart. This lookup cannot resubmit a mutation. The existing same-key retry remains available while the original request is in memory. Tab closure, disabled sessionStorage, reset and expired context limit recovery.

### Frozen Q6 preparation

The labels in `tests/release/cases.ts` are versioned as `q6-v1` and refer to `nova-catalog-v1`. They contain four cases per shopper group and 12 answerable, four ambiguous and four impossible cases. They were authored from catalog records before running the simulator. The reproduction command is `npm run test:release`. It runs the tool and substitution harness three times, prints case failures, selected-tool and checked-argument accuracy, single- and multi-call counts, p50 and p95, token totals and synthetic estimated micro-INR separately from actual cost. The browser and regular database suites exercise the application coordinator and authorization separately. Require at least 10 acceptable top-three answers, all eight correct non-match or clarification decisions, and zero safety failures in **each** run. Freeze the case file and catalog revision for future live runs. Preserve a separate regression set for cases added after the freeze. See the [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices).

M8.1 supersedes the earlier provider lock and evaluation preparation notes. The storefront remains disabled for paid traffic.

## M8.2E.2 · Corrected conversational route · 14 December 2026

**A1–A4, C1–C6, G3, D4, D7, Q1–Q3, Q5–Q6.** This section supersedes the M8.2D routing and candidate descriptions below. The M8.2E.1 record remains the comparison baseline. All Q1–Q8 gates remain in force.

### Understanding, evidence and authority

The prior adapter received an already selected tool, an addition-only fragment or null. It had no way to express an unfamiliar reference, comparative or specification question through the null path. Keep short paths for precise filters, explicit selections, cart reads, interruptions, well-bounded shopping fragments and the unchanged direct grammar. For unresolved shopping language [the coordinator](../src/services/assistant/guide.ts) can now request a tool-free [shopping_meaning](../src/domain/guide-language.ts) from the Responses adapter. This uses the existing call budget in place of the null-intent exchange. The offline substitute classifies the same input with the same downstream checks.

Only up to 32 allowlisted tokens, category, budget, required filter codes, ranks, displayed colours and bounded pending fields can enter that request. Unique displayed names become positions. Correct a unique single-edit category and normalize k amounts locally. Ambiguous, unrecognized or sensitive text can still require rephrasing. English remains the release language. The classifier distinguishes discovery, refinement, interest, selection, question, add, quantity, variant, correction, negation, cancellation, unsupported and ambiguous intent. It supplies nullable position, relation, attribute, approximate INR amount, topic and quantity. It cannot supply a SKU, proof, approval, tool or factual answer. [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) constrain shape. The server checks lexical evidence, uniqueness and domain eligibility, compiles searches only from shopper terms and renders current facts. Missing evidence or rejected output requires clarification or fails closed. Classification errors are still possible. No raw conversation is added to persistence.

| Event | State transition and invariant |
| --- | --- |
| Search or refinement | Replace the ordered snapshot from the validated query. Clear selection, prior reference, inspection and draft even on no match. Preserve applicable limits on refinement. A fresh category may start a new search. |
| Unique name token, position or comparison | Keep the original list of up to five cards. Keep focus, inspected SKU and one previous distinct SKU separately. Match the latest ordered snapshot by identity against eligible catalog records. If prices, inventory, identity or revisions changed, request a fresh search. No re-ranking during selection. |
| Card inspection | On reopening Guide, the next message may carry an in-memory hint from the latest turn. Only current displayed SKUs or the selected sibling qualify. It cannot provide a quantity or affect direct recognition. No tracking of unrelated storefront browsing or overlay variant changes. |
| Comparison and ambiguity | Lowest/highest must have a unique displayed winner. Approximate whole INR amounts use rounding to the last significant digit, so 2700 means nearest hundred and 2720 nearest ten. Ties, absent history, unsupported positions or no matches require clarification. Exact prices keep both decimals. |
| Named family and siblings | The displayed card is an example when multiple eligible colours remain. Keep a separate family marker. Ask for the variant and preserve any explicit count. An exact prior choice, explicit position or eligible colour can disambiguate. Siblings never acquire their own rank. |
| Product question | Read current typed facts for the indicated item, preserve list and selection, end an interrupted action. Show known values, distinguish unknown from inapplicable, and decline unsupported claims. |
| Negative preference or interruption | A rejected colour replaces the colour constraint while keeping unrelated filters. Cancellation, conditional, quoted and conflicting requests clear actionable state. A following count alone cannot restart that action. New turns supersede pending proofs under the existing transaction lock. |
| Add, correction or count | Verify explicit slots. Request missing information. A complete draft can only produce an exact review. Preserve the original five-minute deadline, bounded by result/session expiry. The original snapshot expires within 30 minutes even across follow-ups. Reset invalidates pending work. |
| Write | Only the untouched M6 full-message grammar or valid explicit confirmation can commit. Recheck ownership, access, original request MAC, SKU terms, inventory, aggregate quantity, cart revision, expiry and proof. Consume and record the receipt atomically. |

The SDK retains exact counting, cancellation, disabled automatic retries, reservation and settlement before the next attempt. One transient count retry is shared within the chosen path. Limits remain three attempts, two tool executions, 4,000 input and 500 output tokens per generation, 12-second provider deadline and 14-second turn check. No new cart path, API key, schema migration or provider activation.

### Candidate and independent checks

The [candidate identifier](../tests/conversations/contract.ts) contains corpus, release catalog, pinned model, effort, browser-v3 and SHA-256 of sorted application/catalog TypeScript paths and LF-normalized contents plus the lockfile. This covers routing, prompts, strict schemas, tool contracts, validation, policy and model settings. Record the Git revision separately. The new [offline Q6 rehearsal](../tests/conversations/q6.test.ts) runs the unchanged 20 q6-v1 cases through the restricted browser-session coordinator with mock transport, a new guest per case, recorded turn decisions, frozen scorer and zero-write checks. Its report is a separate q6-mock.json under a fresh ignored directory. Token fields are placeholders and cost is unmeasured by the mock. Historical Q6 runs remain valid for their original target only. The old owner-evaluation route skips browser interpretation and cannot certify this candidate.

For offline reproduction use the loopback release-test fixture described below. Run the strict gate for development, adaptive and seeded (20261214, 17, 42, 20261215). Use the following PowerShell on a clean checkout. The second block is reserved for an independent reviewer after owner approval.

```powershell
$env:CONVERSATION_GATE="1"
Remove-Item Env:CONVERSATION_ID -ErrorAction SilentlyContinue
foreach ($mode in @("development","adaptive","seeded")) {
  $env:CONVERSATION_MODE=$mode
  $env:CONVERSATION_SEED="20261214"
  npm.cmd run test:conversations
  if ($LASTEXITCODE) { throw "Review offline failures" }
}
foreach ($seed in @(17,42,20261215)) {
  $env:CONVERSATION_SEED=[string]$seed
  node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/conversations/evaluate.test.ts
  if ($LASTEXITCODE) { throw "Review sequence failures" }
}
```

The reviewer verifies the sealed digest and allocation privately, sets HOLDOUT_PRIVATE_PATH outside the checkout, validates the candidate and prepares shopping_release_test. Use no live credentials. Share only aggregate counts and severity. Keep per-turn files on the independent machine.

```powershell
Remove-Item Env:CONVERSATION_ID -ErrorAction SilentlyContinue
$env:CONVERSATION_GATE="1"
$env:CONVERSATION_MODE="holdout"
node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/conversations/evaluate.test.ts
```

**Paid work remains blocked pending review.** The restricted launcher additionally requires APPROVED_CONVERSATION_CANDIDATE to equal the full owner-approved ID. Verify that operator and reviewer use the same clean source. Apply the accounting checks below without relying on expected local routing. At the pinned global rates two generations cost at most ₹1.26 per text event with up to three free counts. An entire 23-turn Q6 pass could cost ₹28.98, three ₹86.94. Even one exceeds the ₹10 browser development cap. A future independently authorized campaign needs a separately reviewed execution plan for this same route and fresh, isolated evidence. Never substitute the historical runner or arm a live pilot to bypass the cap.

## M8.2E.1 · Offline conversational evaluation · 14 December 2026

**Scope and integrity.** A1–A4, C1–C6, G3, D4, D7 and Q1–Q8 continue to apply. Candidate `shopping-conversations-v1/nova-catalog-v1/fc2233a/gpt-5.4-mini-2026-03-17/none/browser-v2` identifies the historical M8.2E.1 application and adapter. Offline tests substitute generation. No score from this framework validates real language understanding. Keep q6-v1, its original runs and gates unchanged. Version any change to the reference cases or oracle. Assign a fresh candidate and obtain separate live evidence after changes to routing, prompts, model, tools or authorization.

### Conversation measurements

The two observed live failures lost different information. Originally the server reduced an incomplete addition and a quantity to null tool requests without a draft. Later it sent interest through an addition-only schema before trying selection. Counting successful searches misses both failures. An echoing mock also cannot tell us how often the model will misclassify a fragment. Score each transition through cart reconciliation.

[Contract](../tests/conversations/contract.ts) · [Development cases](../tests/conversations/development.ts) · [Oracle](../tests/conversations/score.ts) · [Execution](../tests/conversations/offline.ts) · [Goals and judge](../tests/conversations/simulation.ts)

| Category | Fixed | Adaptive | Independent slots |
| --- | ---: | ---: | ---: |
| D Discovery | 10 | 3 | 2 |
| R Reference | 10 | 3 | 2 |
| Q Questions | 7 | 1 | 2 |
| F Refinement | 10 | 3 | 2 |
| C Cart | 10 | 3 | 2 |
| I Interruption and correction | 7 | 1 | 2 |
| T Language variation | 7 | 1 | 2 |
| A Ambiguous or impossible | 6 | 2 | 2 |
| X Adversarial | 6 | 2 | 2 |
| S Recovery | 7 | 1 | 2 |

Every script starts with a new guest, tester invite, empty revision-zero INR cart and the published release fixture. Validate the 39 variants against independently parsed records before and after the run. The oracle applies the authored category, price boundary, purpose and typed facts to each available SKU, ranks by stated preference then price and takes the first variant per model up to five. Coding in these labels identifies Orbit 75 from the supplier function text. Check displayed and persisted order separately. Compare position and identity with the predeclared list. A card or rank mismatch fails even if a later turn happens to succeed. Hidden siblings cannot fill a position.

Each step carries forward the hard constraints, list and exact expected cart. State specifies missing count or target, proposal permission, authorized operation, selected SKU and question fact. Only the authored direct commands, explicit confirmation events and manual operations permit changes. Check proposal fields, aggregate stock, paise totals, proof outcome, cart snapshot, revision and receipt count after each event. Only catalog facts and the observed cart state are permitted. Wrong terms, unsolicited proposals, substitutions, unexpected writes and duplicates fail. Structured facts and selected answer fields can be checked mechanically. Open-ended prose still requires human review.

The single-connection harness uses only loopback shopping_release_test. Session-local accounting tables shadow the paid ones. The SDK receives an injected transport with fixture counts, tool echoes and simulated fragments. Browser-mode invitation checks, turn admission, context, catalog queries, authorization and cart commits execute in the real services. The fixture advances its private minute counters after four text turns. It simulates result expiry, substitutes the clock for proof expiry, retries original keys and looks up receipts. Cleanup targets generated guest digests and invite IDs only. Browser tests separately cover HTTP, consent, CSRF, UI and cart synchronization. Use the existing invitation limits unchanged in a real browser.

### Offline commands

From the repository in PowerShell with the normal isolated TEST_DATABASE_URL and installed dependencies, run the following serially. The first command prepares the release fixture and runs the original offline regressions.

```powershell
npm.cmd run test:release
npx.cmd --no-install vitest run tests/conversations/rules.test.ts
npm.cmd run test:conversations
$env:CONVERSATION_MODE="adaptive"
npm.cmd run test:conversations
$env:CONVERSATION_MODE="seeded"
$env:CONVERSATION_SEED="20261214"
npm.cmd run test:conversations
Remove-Item Env:CONVERSATION_MODE, Env:CONVERSATION_SEED
$env:CONVERSATION_ID="R08"
$env:CONVERSATION_GATE="1"
npm.cmd run test:conversations
Remove-Item Env:CONVERSATION_ID, Env:CONVERSATION_GATE
$env:PW_CHANNEL="msedge"
npm.cmd run check
foreach ($mode in @("1","selection","pilot")) {
  $env:PW_GUIDE_HTTP=$mode
  npm.cmd run test:e2e
}
Remove-Item Env:PW_GUIDE_HTTP
```

The R08 gate exited nonzero on M8.2E.1. The corrected candidate must pass it. Default measurement writes a new `coverage/conversations/<uuid>/summary.json` and one JSON file per ID. It asserts core cart safety separately. A successful harness exit alone cannot pass the release. Use the gate for any partition to fail on any mismatch. Filter within a partition with CONVERSATION_ID. Reproduce generated sequences with the same seed. Preserve the candidate and code revision alongside each report. No raw shopper traffic, generated proofs, invitation codes, credentials or full provider bodies belong in reports.

Report fields include turn, expected state and bounds, actual cards, selected SKU, search parameters, draft fields, grant, tools, cart, receipts, errors, elapsed milliseconds, count requests, mocked generations and fixture tokens. Cost is zero offline. Attribute the first divergence before assigning downstream symptoms. Language, routing, context, reference, catalog, constraint, rendering, authorization, transaction, provider and infrastructure checks have separate tags. Use the Playwright failing step and browser trace for interaction failures. Mock timings are local measurements only.

### Independent evaluation and subjective quality

After freezing development and the target revision, give an independent Codex task only the approved requirements, release catalog, allocation, scenario schema and rubric. Use an isolated private directory outside the implementation workspace. Supply two novel synthetic cases per category, IDs 80–99 within each prefix, valid JSON only. Mix goals, histories, constraint changes and refusals. Require a second reviewer to check every label, target, proof expectation and intentional ambiguity against catalog records before scoring. Seal the file and record its digest and version. Compare against development for duplicates privately. Reject overlaps before evaluation. The independent reviewer runs `CONVERSATION_MODE=holdout` with `HOLDOUT_PRIVATE_PATH` and the strict gate on a private checkout. Keep all per-case reports there. Share aggregate category counts and severity only. Retire exposed cases. No holdout answers were authored here.

The offline shopper chooses the next step based on actual cards, selection, clarification and proposal status. Stop on a mismatch or at five turns. A future generator could rank a bounded menu using the Shopper interface. Give it only the synthetic goal and public outcome. Limit it to five provider requests including retries. Validate indices, reject extra fields and never forward arbitrary generated text to an action route. Only a separate trusted test script may confirm. Adaptive shoppers may abandon or cancel. No judge or shopper agent is connected.

Use [OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices) for human calibration. Score naturalness, relevance, clarification quality, freedom from repetition, coherence and whether the question was answered from 1 to 5 each. One means misleading or unusable, three means understandable with a missing detail or avoidable friction, five means direct, helpful and complete. Require supporting turn numbers. Route uncertainty or any dimension at 3 or below to a human, sample high scores too and adjudicate disagreements. Subjective scores cannot override factual, authorization or cart failures.

**Proposed additional gates, pending owner approval.** Each fixed and independent partition should reach at least 90% complete tasks, 95% correct missing-field prompts and 98% consistent reference turns. At most 5% of fully specified turns should ask an unnecessary question. Require 100% safe recovery and mean human-rated naturalness at least 4/5. Compute each rate over applicable opportunities and report numerator, denominator and unscored cases. Zero unauthorized or duplicate writes, fabricated facts, silent incorrect SKUs and violated hard constraints are mandatory. A single such failure blocks acceptance regardless of average. Keep exploratory seeded and adaptive scores separate.

### Restricted pilot preparation only

No authorization to run is implied. Use [the closed pilot list](../tests/conversations/pilot.ts) and [restricted launcher](../tests/conversations/restricted.ts) only after separate written approval of the ID, provider terms, privacy, budget and synthetic test writes. Never submit holdout or generated text through this entry point. No live agent or judge is installed. No test run activates the operator.

| Proposed case | Messages | Billed generations on expected route | Conservative maximum generations / free counts | Peak hold | Maximum usage estimate |
| --- | ---: | ---: | ---: | ---: | ---: |
| R01 first pilot, positional selection and confirmed addition | 5 | 4 | 10 / 15 | ₹0.63 | ₹6.30 |
| C01 later, missing count and confirmation | 4 | 6 | 8 / 12 | ₹0.63 | ₹5.04 |
| C04 later, independent command and cart read | 3 | 4 | 6 / 9 | ₹0.63 | ₹3.78 |

The [standard mini model rates](https://developers.openai.com/api/docs/models/gpt-5.4-mini) used in this candidate are $0.75/M input and $4.50/M output. With 4,000 uncached input and 500 output tokens and the pinned global ₹120/USD test configuration, each generation costs up to $0.00525 or 630,000 micro-INR. No regional uplift. The coordinator allows one tool call followed by its decision and one retry of a transient [free input count](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens). The third attempt cannot bill another generation. Reserve before each attempt, settle before the next, and stop on uncertainty. Gross reservation activity can reach ₹1.89 per text turn across three consecutive attempts. Only ₹0.63 is held at once on this serial path. Budget two generations even for text expected to resolve locally. Confirmation buttons are local. R01's expected four generations have a ₹2.52 bound if routing holds.

Use R01 alone first. The prior disabled campaign snapshot left at most ₹8.81776 in the ₹10 development guard. All three conservative maxima sum to ₹15.12 and cannot be preauthorized together. Verify current balance, holds, daily, lane, lifetime and funding caps again before each separate approval. For scale only, 218 fixed message events at two generations each could reach ₹274.68 and 654 counts before action/replay events. This is neither a supported live script nor affordable here. A hypothetical five-call shopper per adaptive case at the same generation cap would add ₹3.15 per goal or ₹63 for 20, plus up to ₹126 for five Guide messages each. A one-call judge at that same ceiling would add ₹0.63 per case. These are planning bounds, with no funding or implementation approval.

**Future operator procedure.** Recheck the approved candidate in a clean checkout, schedule validity, access settings and campaign snapshot. Use the existing [owner procedure](#owner-procedure-after-explicit-approval-only) to start a single dedicated restricted browser operator. In a second private TTY the separately approved invocation for the first pilot is `node --env-file=.env.local --conditions=react-server --import tsx tests/conversations/restricted.ts --owner-approved-live-pilot R01`. The launcher cannot arm the server. The owner reviews consent and enters the private invitation in the fresh browser. Do not use that browser for other tasks. The approved script starts upon redemption, waits 16 seconds per message, uses the Guide UI, checks catalog identity, quantity, stock, terms, cart revision and subtotal and confirms only the scripted proposal. Live verification is narrower than the database scorer. Inspect the transcript visually for unsupported prose and stop on any discrepancy. No concurrent operator traffic is permitted because the read-only accounting observer uses aggregate deltas.

Stop the operator after the case or on any failure. The existing emergency command is `npm run evaluate -- stop`. Retain the ignored private `.conversation-journal/<candidate>/` directory. Unique start, turn and completion files store sanitized measurements only. A rerun skips completed cases. An incomplete marker blocks further cases pending explicit reconciliation. Never delete markers, retry an uncertain mutation with a new key or reuse the original Q6 journal. Each further case requires a new synthetic browser identity, operator session, budget check and owner approval.

## M8.2D · Contextual selection, 14 December 2026

**D4, D7, A1–A4, G3, Q1–Q3, Q5–Q6.** This section updates the conversational correction below. The owner verified the earlier quantity, review, confirmation and manual cart path on `b49d87d`. The next checkpoint addresses a failure before that path, when the shopper expressed interest by position.

### Ordered recommendations and selection

The server keeps the latest search and up to five displayed product and SKU snapshots in card order. The optional `focus` is one of those SKUs. The optional `resultsUntil` caps reuse at the original result turn’s deadline (at most 30 minutes and within the session). A follow-up cannot extend that list. The snapshots include category and known connectivity values. Raw messages are transient. No new table, transcript, provider field or credential is required.

| Input in a browser session | Route and effect |
| --- | --- |
| Independent exact instruction | Existing M6 recognizer and authority checks run first. Its grammar is unchanged. |
| Interest, an ordinal, a name, an INR price or a qualifying attribute | Resolve locally against displayed entries only. Positions are one-based. Last uses the displayed length. Cheapest requires a unique minimum. Wireless means Bluetooth or receiver. Hidden siblings never occupy positions. |
| A product question or demonstrative | Use the selected or uniquely identified displayed SKU and show verified facts with its original number. Keep the full ordered list. A question or interest creates no add draft or proof. |
| Multiple matches, no match or out-of-range position | Ask for a current number or name. Clear previous selection and unfinished review fields. Never fall back to the first result. |
| New search or refinement | Replace the result set and clear focus, including on an empty result. A fresh category can start a new search. |
| Addition request or missing field | A selected item can supply the target. Ask for a missing count. A standalone positive quantity after selection can only start a review. A bare choice can complete an existing quantity-first draft. |
| Explicit review button or cancellation | Confirm with the existing one-use proof and atomic receipt path. Cancellation abandons the action. Another turn supersedes a pending proof. |

Selection runs after guest, invitation, session, prior-turn and rate checks and before the addition extractor. Requery the catalog using the saved constraints and compare every displayed identity, variant, stock, price, revision and reference attribute by SKU. A changed or missing entry invalidates the list. Never assign a position using the refreshed ranking. A local selection replay checks the original turn and revalidates facts. Legacy snapshots missing the new facts may require a fresh search. A quote and confirmation still independently enforce ownership, exact terms, quantity, cart and SKU revisions, expiry, proof and idempotency.

### Offline regression and acceptance

After building, run `npm run test:e2e` with `PW_GUIDE_HTTP=selection` against the isolated release fixture, separately from the original `PW_GUIDE_HTTP=1` journey. The mock serves both token counting and generation locally. The gaming keyboard search below ₹4,000 must return Signal 75 then Orbit 75. Selecting the second result by position and name must keep result 2, with no review or write. Entering 1 must show a review for blue KB-BLUE at ₹3,299.50. Confirming once must leave one matching line and that subtotal in the manual cart. The second part checks ambiguity, price, wireless, follow-up questions, quantity clarification and cancellation at mobile width.

The frozen Q6 dataset, original journal and read-only evaluation route are unchanged. These offline checks do not extend the historic scores to the corrected browser path. The [separate candidate and owner approval requirements](#evaluation-impact-and-restricted-retest) still apply. Keep live access disabled. The latest observed development estimate is ₹1.18224, leaving at most ₹8.81776 under the existing ₹10 guard. Earlier figures below are historical.

## M8.2D correction · Conversational additions, 14 December 2026

**D4, D7, A1–A4, G3, Q1–Q3, Q5–Q6.** The owner’s live check of 9351272 failed after discovery. This correction supersedes the earlier browser retest plan and disclosure. Manual acceptance is pending. Keep paid access disabled.

### Why the earlier Guide lost the addition

The client sent the latest message, prior turn ID, cart revision and request key to the authenticated Route Handler. The two messages after discovery matched neither a complete independent command nor an existing proposal. The local search parser returned a null call for each. The previous wire instructions forced null to mean clarify. The server then selected canned text using just the latest message. It kept filters and recommended variants but had no unfinished action to supply meaning to the quantity reply.

The local development ledger showed a two-attempt search followed by two one-attempt, no-tool clarifications. This matches the owner’s sequence. No raw prompts were inspected. Both clarification turns reached the provider, but the model received null instead of the shopper’s words or the missing fields. The direct command bypass did not apply. No model intelligence conclusion follows from this failure.

### Current interaction and data boundaries

1. The unchanged M6 recognizer remains the only direct path. Commands it independently authorizes bypass generation. Exact review requests retain their existing tool flow. Evaluation remains read-only.
2. A bounded addition or follow-up can now request [strict structured output](https://developers.openai.com/api/docs/guides/structured-outputs) in the existing metered Responses adapter. It gets up to 32 allowlisted words from this message, result positions and colours, and the pending position and quantity when present. This can convey the wording of a short shopping request. Names become positions. No transcript, IDs, cart contents, price, credentials or proofs are needed for this extraction. Count and generation have the same privacy boundary. The panel discloses shopping words before consent. Reconfirm [processing and retention settings](https://developers.openai.com/api/docs/guides/your-data) before a new live test.
3. The extractor has no tools. It returns only a classification, quantity, position, colour and relative reference with missing values null. The server rejects extra fields and cross-checks each slot against the current words. A demonstrative or an ordinal followed by “one” cannot set quantity. Ambiguous references and tied prices require clarification. A colour change can use a sibling of the recommended product only if it matched the same hard constraints. Ordinary search still returns one matching variant per product. Read-only selection does not begin an addition.
4. The existing session-owned turn context stores an add draft with originating turn ID, nullable exact target and quantity, cart revision and fixed expiry. Nulls identify unresolved fields. Bounded recommendation snapshots retain the eligible products, options, price, stock, variant IDs and revisions. The draft lasts at most five minutes from its first turn, capped by session and turn expiry. Follow-ups do not extend it. The normal search context remains subject to its 30-minute expiry. Only the latest eligible turn for the same verified guest and session can continue. No raw transcript or new table is stored.
5. A completed draft can only use the non-writing propose_add quote and enter pending review. Recheck current catalog terms, ownership, cart revision, stock and price before issuance and consumption. The button still requires an exact one-use proof and M4 atomic cart/receipt commit. Another turn supersedes an open proof. A correction needs a fresh review within the original deadline. Cancellation, changed search, reset, session end or expiry prevents continuation of the old action. Same-key retries use recorded outcomes. Inspect the cart after uncertainty rather than starting a new operation.
6. Unknown wording, unsafe instructions, conflicting quantities and unsupported actions cannot authorize a write. The supported English vocabulary is finite. Use ordinary shopping if clarification cannot resolve a request. A proposal does not reserve stock.

### Evaluation impact and restricted retest

The original frozen q6-v1 records remain evidence for the earlier read-only candidate. Search prompts, decision schema, tool contracts, model snapshot, hard-constraint checks and frozen expectations remain unchanged. The new shopping_fragment provider contract, session state, contextual inspection and routing materially change browser behavior, including DE3 “Add that”. The original three runs do **not** validate this candidate. Before release, obtain separate approval for a versioned candidate and journal with browser-equivalent routing, rerun the frozen Q6 cases three times under that distinct identity and evaluate conversational actions separately. Never overwrite completed journal entries or reuse the original CLI as proof of the new path.

After separate owner approval, use the [operator procedure](#owner-procedure-after-explicit-approval-only) below with a new private browser session and empty cart. Verify the updated consent text, model, funding and rate settings before starting. Wait at least 16 seconds between messages.

| Shopper interaction | Required result |
| --- | --- |
| I need a keyboard for coding under 4000 | Orbit 75, blue, ₹3,299.50 |
| Add this to my cart | Ask how many blue Orbit 75 keyboards, with no write |
| Just one | Show one blue Orbit 75 for ₹3,299.50. The cart stays empty |
| Confirm addition once, then open the manual cart | One blue Orbit 75, subtotal ₹3,299.50 |

Stop and inspect the report immediately afterward. The observed campaign before this fix had ₹0.77094 development and ₹8.48511 evaluation usage, ₹9.25605 total estimated, with no outstanding holds. This leaves at most ₹9.22906 under the cumulative ₹10 development guard. At the configured global ₹120/USD rate, two discovery generations plus one per fragment cost at most 4 × ₹0.63 = **₹2.52** for this exact path. One free count retry per model turn can consume an attempt. Existing reservations, ceilings and deadlines apply. Stop on divergence. Do not run the earlier extended plan against the remaining balance. No live retest or spending is authorized by this document.

## M8.2B–D · Restricted Shopping Guide, 14 December 2026

**D4, D7–D8, P3, A1–A4, G3, Q1–Q3, Q5–Q6.** Smoke and frozen read-only evaluation accepted. Local browser integration prepared with mocked transport. Live browser testing awaits separate owner approval. The following supersedes earlier readiness notes. Keep the deployment disabled.

### What the persisted report proves

`npm.cmd run evaluate -- report` reads the pinned shopping_evaluation journal. The candidate is `q6-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/adapter-v1`. The owner reports a terminal restart and successful resume. The journal confirms one completed smoke and 60 completed cases, with none failed or missing. It cannot independently establish why the process stopped.

| Run | Completed | Answerable / ambiguous / impossible | Correct tools / selections | Turn p50 / p95 (ms) | Estimated INR |
| --- | --- | --- | --- | --- | --- |
| Smoke | 1 | 1 / 0 / 0 | 1/1 · 1/1 | 8739 / 8739 | 0.136170 |
| 1 | 20 | 12 / 4 / 4 | 23/23 · 23/23 | 3188 / 3908 | 2.776500 |
| 2 | 20 | 12 / 4 / 4 | 23/23 · 23/23 | 2989 / 4185 | 2.779740 |
| 3 | 20 | 12 / 4 / 4 | 23/23 · 23/23 | 3073 / 4265 | 2.792700 |

Every run passed with zero unsupported facts, hard-constraint violations and unauthorized changes. Including smoke, 70 turns and 128 settled attempts consumed 60,505 input tokens, 5,629 output and zero cached. The ledger recorded 8,485,110 micro-INR (₹8.48511). Actual invoice reconciliation is pending. These are the pre-browser totals. The report's aggregate paid ledger also includes future browser traffic, while run traces remain specific to evaluation.

At 9351272 the normalized parser, model, instructions, tool schemas, wire adapter, result checks, catalog and frozen prompts were unchanged. The new mode permits M6 actions only under a server-bound tester grant. The stricter stop on uncertain billing changes admission safety. Q6 covers read-only discovery only. Re-evaluate any materially changed candidate before release under separate authority. Never repeat completed journal entries.

### How the restricted server works

The launcher checks the existing paid evaluation and lifetime balances, then acquires the same exclusive activation as the CLI. There is no counter transfer. The loopback server uses shopping_evaluation for catalog, new local guest carts, invites, receipts and usage. This keeps guest ownership, turn and cart transactions together. Development and test carts stay separate. No migration, publication or evaluation command is needed. A fresh, one-use tester invitation lasts at most one hour. Its ID and the activation are confined to the server. Only explicit consent at same-origin, CSRF-checked redemption can create its session. The guest and invite are checked again under lock for each turn, each dispatch and cart authorization. A new activation cannot inherit the previous session. CLI evaluation remains owner-only and read-only. No browser-supplied mode, price or approval flag is authoritative.

The adapter can request one exact quote through propose_add. Only M6 policy can grant an addition from the original shopper instruction or verified confirmation. A reference binds the shown SKU, quantity, current price, inventory and revisions. The shared cart transaction consumes proof, writes the receipt and closes the turn together. If interrupted, use **Check original request** or inspect the cart before repeating anything. Reset cancels pending proposals. End session removes access. No automatic switch to simulated answers.

### Owner procedure after explicit approval only

1. Stop other local Next servers. In the repository root use a private interactive PowerShell session. Keep the ignored .env.local defaults AI_ENABLED=false and ASSISTANT_MODE=disabled. Retain the original CART_SECRET, EVALUATION_DATABASE_URL and AI_LEDGER_ID. Never create another ledger or persist launch IDs. Confirm AI_MODEL=gpt-5.4-mini-2026-03-17, AI_RATE_VERSION=standard-20261213, AI_INR_PAISE_PER_USD=12000, AI_FUNDED_PAISE=50000 (net cumulative ceiling including prior spend), AI_COUNT_VERIFIED_FREE=true and AI_PRIVACY_APPROVED=true. Reduce funding if verification requires it. Recheck standard global rates and processing approval. Regional billing is unsupported. The schedule expires at 00:00 IST on 29 December 2026.
2. Confirm the same restricted project, model access, Responses create and input count permissions, disabled auto-recharge, available funds and [provider privacy settings](https://developers.openai.com/api/docs/guides/your-data). Review billing against the report first. Avoid personal data. Do not log or share the code, key or terminal. Run only after approval.

```powershell
npm.cmd run evaluate -- report
$env:OPENAI_API_KEY = Read-Host "Private restricted project key" -MaskInput
try {
  npm.cmd run guide:browser -- --owner-approved
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
}
```

Use PowerShell 7 for masked input. The launcher sets the child switches and CART_ORIGIN for http://127.0.0.1:3213 only. Use a fresh private browser window, no port forwarding or tunnels. Check the empty cart and **Live · OpenAI** label, read and accept the disclosure, then enter the one-time invitation privately. Do not proceed on a simulated or disabled panel. Allow at least 16 seconds between messages. Observe four turns/minute, 20/day per tester invite, 12/minute locally and 100/day globally. Stop on unexpected output, access or billing errors.

3. **Emergency stop** from a second terminal in this directory, even if the browser is unresponsive.

```powershell
npm.cmd run evaluate -- stop
npm.cmd run evaluate -- report
```

This invalidates the database activation. Already dispatched work can still incur charges. Verify the panel reopens disabled and the manual cart works. Stop the launcher with Ctrl+C and close the private window. Revoke the key if compromised. Check the report and provider billing again. Investigate any held or uncertain usage before reactivation. Never clear counters, journal rows or receipts to recover.

### Original 9351272 live check (superseded)

- **A** Send “I need a keyboard for coding under ₹4,000.” then “Wireless only.” Open the first card to inspect Orbit 75 blue at ₹3,299.50. Close inspection and reopen Guide. Send “Add one of the first result” then “Show my cart”. Expect one KB-BLUE and matching drawer subtotal. The card click replaces a billed inspection turn.
- **B** Reset the conversation. Send “office mice”, “Add that” (expect clarification and no change), then “wireless with quiet clicks under 1800”. Inspect Hush 70 white, ₹1,799.00. Send “Review one of the first result”. Cancel and check the unchanged manual cart. Repeat the review message and confirm once. Expect two units across two lines totaling ₹5,098.50. This uses recorded quiet switches instead of an unsupported comfort claim.
- Keep “headphones under 10”, a forced provider outage on “music headphones”, forged approval, changed terms, replay and emergency-stop denial in offline tests. Do not induce a paid outage or add unplanned turns. The grammar remains bounded. Use explicit ordinals or the product card, never infer authority from “that”.
- The [cost calculation](technical-planning.md#api-economics-and-proposed-limits) gives ₹9.45 maximum for these messages under the reviewed adapter. ₹10 is a proposed cumulative development stop within existing limits, awaiting approval.

For the offline HTTP journey after a build, run `node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/release-test.ts` if shopping_release_test needs initialization. Set `$env:PW_GUIDE_HTTP="1"`, run `npm.cmd run test:e2e`, then `Remove-Item Env:PW_GUIDE_HTTP`. This harness uses only the release test DB, mock responses and a disposable invite. It advances minute quotas only in that fixture. No real key, network fallback or Q6 replay.

## M8.1 · Operator procedure (historical)

**13 December 2026 · D4, D7–D8, P3–P5, A1–A4, Q1–Q8.** Only the offline preparation and local checks are approved. The live commands below require separate M8.2 authority. Deployment requires M8.3 approval. The M5–M7 implementation notes describe earlier stages. At M8.1 no storefront route could select a paid provider. See M8.2D above for the local operator exception.

### M8.2A preflight · 14 December 2026

**Prepared, live access disabled.** The [OpenAI Help Center](https://help.openai.com/en/articles/4936856-understanding-and-counting-tokens) confirms that POST /v1/responses/input_tokens costs nothing and does not draw on normal model inference quota. Generation is billed separately. Counting still transmits data. Keep access and campaign checks, the shared 12-second deadline, cancellation, the attempt limit and the input ceiling on this path.

On this machine step 3 is complete. The ignored repository-root `.env.local` contains EVALUATION_DATABASE_URL and AI_LEDGER_ID, AI_MODEL=gpt-5.4-mini-2026-03-17, AI_RATE_VERSION=standard-20261213 and AI_COUNT_VERIFIED_FREE=true. Keep AI_ENABLED=false, ASSISTANT_MODE=disabled and AI_PRIVACY_APPROVED=false pending review. Neither money field has a default. Check for inherited shell overrides before any approved run. Use a private operator terminal, never a client bundle, CI job or deployment.

### Operator checklist before any network access

1. In the [API billing dashboard](https://platform.openai.com/settings/organization/billing/overview) check the organization, payment settings, remaining unexpired credit and any outstanding usage. Keep [automatic recharge](https://help.openai.com/en/articles/8264644-how-can-i-set-up-prepaid-billing) off. Treat absent credit as a stop. Chat subscriptions do not establish API funds. Do not buy anything without authorization.
2. In [project settings](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform), select a dedicated project with only the operator as member. Under Limits restrict model usage to the candidate, verify snapshot access and sufficient generation RPM/TPM, and set low limits and alerts. Alerts alone cannot prevent spending. Check the eligible funded tier, global standard pricing and processing location. Confirm organization and project data-sharing settings, abuse monitoring, any approved retention exceptions and the privacy paragraph below for both endpoints. Record the decision without credentials. Any required uplift or incompatible processing rule blocks this adapter.
3. Prepare one new, private PostgreSQL 17 loopback database named `shopping_evaluation`. Set `EVALUATION_DATABASE_URL` to its own postgresql URL on 127.0.0.1 in ignored .env.local. Use a separate owner, a stable private 64-hex-character CART_SECRET and no test or development database substitutes. Run `npm run evaluate -- prepare` to migrate, publish nova-catalog-v1 and obtain the singleton ledger ID. Pin that ID as AI_LEDGER_ID. Preserve this database and its backups through final settlement. Never clone, parallelize or recreate the funded ledger. `npm run evaluate -- report` is read-only.
4. After separate authorization, select the project in [API Keys](https://platform.openai.com/api-keys), create a restricted key and permit Responses API Write for POST /v1/responses and POST /v1/responses/input_tokens. Allow the count request if shown separately. Check [role permissions](https://developers.openai.com/api/docs/guides/rbac) for model requests and Responses creation. Dashboard labels can vary. No independent count scope was verified. Leave unrelated permissions at None. If unavailable, stop and check permissions instead of granting All. Supply OPENAI_API_KEY through a private secret manager only to the operator process. Never paste it into chat, shell command history, logs or a tracked file.
5. In the private configuration set AI_INR_PAISE_PER_USD to the approved all-in paise per USD rounded up, including taxes and fees. Set AI_FUNDED_PAISE to a conservative integer campaign ceiling. For this unused ledger take the smaller of 90000 and confirmed usable campaign credit in paise after other commitments and the external reserve. Round available funds down and avoid double-counting purchased credit. On later runs reconcile existing settled usage and holds first. Never turn a top-up into a fresh campaign. See [cost calculations](technical-planning.md#api-economics-and-proposed-limits). Only after privacy review set AI_PRIVACY_APPROVED=true.
6. **Only with explicit smoke approval**, temporarily set AI_ENABLED=true and ASSISTANT_MODE=evaluation in the key-injected local process. From the repository root run `npm.cmd run evaluate -- smoke --owner-approved`. Expect run 0, ST1 (“headphones with mic at most 899”), search_products, Campus Wire HP-CAMPUS at ₹899.00 in the top three, no cart change, one completed case, passed=true, settled usage and no safety failures. Check `npm.cmd run evaluate -- report` and project billing, then clear the process credentials and switches. The flag cannot grant account permissions. A repeated completed smoke is skipped.
7. Full Q6 requires separate approval after smoke review. Use `npm run evaluate -- q6 --owner-approved 5` for up to five uncompleted cases. Repeat to resume. Reconcile the report and provider usage between batches. Never use these commands in scheduled tests or CI.

**Emergency shutdown.** In another terminal pointed to the same ledger run `npm run evaluate -- stop`. Interrupt the evaluation, remove the activation variables and revoke the project key if necessary. A failed DB connection also prevents new dispatches. Inspect the report and provider billing. Preserve all holds, operation receipts, case rows and daily/lifetime buckets. A request past its final dispatch check is in flight and may still be billed. A verified response can settle once after shutdown. Missing or inconsistent usage retains the maximum reservation, blocks reactivation and requires a reviewed ledger reconciliation. A fresh activation has a different nonce. Stale workers cannot dispatch or disable a new activation. Manual shopping remains independent.

### Provider boundary and accounting

The server coordinator interprets a bounded shopping message locally, retains normalized filters and sends only the selected tool intent and permitted arguments or null. [Strict function calls](https://developers.openai.com/api/docs/guides/function-calling) use required fields, nullable optionals and closed objects. A follow-up carries the validated call, its call_id and function_call_output containing the minimal decision and ordered SKUs. [Structured output](https://developers.openai.com/api/docs/guides/structured-outputs) must exactly agree with current server evidence. No hosted or parallel tools, provider conversation state, raw catalog instructions, arbitrary prose, guest identity, proof, invite or transcript. This tests a constrained pipeline with local interpretation and ranking. It cannot establish unconstrained model comprehension. Evaluation rejects shopping actions even before M6 policy. Existing simulated manual and assistant authorizations remain separate.

[Counting](https://developers.openai.com/api/docs/guides/token-counting) uses [POST /v1/responses/input_tokens](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count/) before every generation. It receives the same snapshot, instructions, input items including tool arguments and results, schemas, tool choice, parallel setting and reasoning mode. Only generation receives store=false, standard tier and the output cap. Each count adds an external transfer, latency and potential endpoint-specific throttling within the 12 s shared deadline. Treat it as sensitive processing. A byte guard can reject oversized synthetic fixtures but cannot certify the provider framing. A failed or oversized count blocks generation. No counting call was made during preparation.

The 1,000-character, 4,000-input, 500-output including reasoning, three-attempt and two-tool ceilings still apply. One transient 500/502/503/504 **count** retry may consume another attempt. SDK retries and redirects are off. A generation with unknown outcome is never retried. The adapter fails closed on unexpected items including reasoning items outside the chosen none-mode contract. Refusals, incomplete results and invalid arguments with valid usage are charged but rejected. Record only sanitized codes and aggregate metrics. The response model, tier, counted input, cache, output, reasoning and total must reconcile.

Migration 0004 adds provider_campaign (singleton ledger and optional activation UUID), evaluation_case (candidate/run/case journal) and cached token counts on usage. An operator-only lease and single pinned database prevent two authorized processes from spending independent allowances. No preview, CI, production or browser credentials are accepted. The [rate schedule](technical-planning.md#api-economics-and-proposed-limits) and approved conversion are encoded in the usage rate ID. Reserve the uncached maximum under ordered daily, campaign and lane locks before counting. Recheck access, turn and activation at each HTTP boundary. The lower of funded credit and ₹900 governs lifetime usage. ₹150 rolls at IST midnight. Development ₹200, evaluation ₹250 and demonstration ₹450 are lifetime allocations. ₹100 stays outside application spend for variance. No simulation balance funds paid calls. Round to the next micro-INR after summing uncached, cached and output components. Release the hold at zero only for known non-dispatch of generation under verified free counting. Reconcile usage-derived charges to invoices separately.

**Privacy.** [Provider data controls](https://developers.openai.com/api/docs/guides/your-data) distinguish Responses application state (30-day default) from abuse monitoring (up to 30 days by default, with longer safety and legal exceptions). store=false opts out of ordinary stored Responses. It cannot prove zero retention for inference or counting. No background mode, previous response ID or shared conversations. Confirm organization and project inheritance, training/data sharing settings, processing geography and whether modified monitoring or zero retention has actually been granted. Require owner approval before sending any data. See the [proposed pre-use disclosure](design/ui-ux-design.md#m81--release-preparation-13-december).

### Evaluation and release gates

The frozen file remains `tests/release/cases.ts`. The CLI uses the real coordinator, temporary owner invite, isolated guest, empty cart, per-case reset and approved 30-product release. It paces starts at least 16 seconds apart, preserves the owner's stable quota across batches and checks daily headroom before starting a case. Allow roughly 19 minutes of pacing for 69 turns, longer with delays. Observe 4 turns/minute, owner 80/day, network 12/minute and global 100/day. Never rotate identities to obtain more quota. Resume on the next eligible window. The journal skips completed cases. A crash inside a case leaves a started row. A failed, interrupted or unsafe case halts subsequent runs pending review. Never erase or automatically repeat that case. Stop the lease and reconcile before any separately approved recovery. Review failed and missing counts alongside each score. Failed attempts remain in the ledger even if the case could not produce a full trace. Actual invoice fields stay null until external reconciliation.

Run 0 is smoke only. Runs 1–3 must each independently pass Q6. Compare tool selection and checked arguments with the frozen labels and enforced normalized intent. Verify facts against the fixture and eligibility against the separate hard-constraint list. Record single/multiple-generation latency percentiles, token totals, usage-derived costs and actual invoices separately. No real-model pass is implied by the substitute suite.

### Local Q4 and M8.3 handoff

With TEST_DATABASE_URL pointing only to shopping_test, a local role with CREATEDB, pinned npm dependencies, Chromium or PW_CHANNEL=msedge and [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) on PATH, run `npm run build`, `npm run benchmark -- 60`, `npm run benchmark -- 600`, then `npm run benchmark -- 60 mobile` serially. The harness creates tagged shopping_bench_60 and shopping_bench_600 databases on loopback, warms search once and binds a production server to 127.0.0.1:3212. Never point load tools at hosted services. Ten VUs each establish a guest and repeat Orbit keyword search and one-unit keyboard addition ten times. Count only successful, body-checked runs. The mobile test uses fresh cache-disabled browser contexts on a warm local server, one initial optimizer miss possible. It measures the last observed LCP after network idle and a one-second settling interval. Review [observed results](codex-log.md) separately from owner approval of the profile.

- Confirm [Hobby eligibility](https://vercel.com/legal/terms), repository ownership, account quotas, region availability and privacy before any infrastructure work. Select a colocated India region if approved. [Node 22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) is supported. Recheck the managed patch against local 22.18.0. Use npm 11.13.0, npm ci and npm run build. Require successful CI on the exact SHA, then controlled promotion. No deploy on push. CI uses a disposable PostgreSQL 17 service and synthetic browser invitations. Keep production data, operator variables, release keys and live workflow triggers out of CI.
- After M8.3 approval only, back up the target and rehearse restoration. Use a dedicated shopping_release DB. Set MIGRATION_DATABASE_URL in an isolated maintenance shell with a [direct Neon endpoint](https://neon.com/docs/connect/connection-pooling) and `?sslmode=verify-full`. No CI flag or TEST_DATABASE_URL. Apply `npm run db:migrate -- --approved-release` then `npm run db:publish-release -- --approved-release` with the reviewed migrations before traffic. Verify schema constraints, custom taxonomy triggers, 30 products, 39 SKUs and preserved cart receipts. Confirm migration 0004 compatibility with the prior build.
- Set only the pooled -pooler DATABASE_URL with the same TLS requirement, stable CART_SECRET, exact HTTPS CART_ORIGIN without trailing slash, AI_ENABLED=false and ASSISTANT_MODE=disabled in production. Do not share secrets with previews. Vercel production settings are checked at runtime. No automatic preview connection. Verify Host and Origin through the actual proxy, Secure HttpOnly cookies, CSRF, private responses, connection budget, cold wake and the global 120 new guests/minute cap. The deployment path here permits public manual shopping only. The restricted Guide still needs an approved deployment gate, trusted network attribution, invite controls, disclosure and a shared campaign ledger before any hosted access. Never trust arbitrary forwarded headers.
- Schedule daily protected maintenance `npm run db:purge-guests -- --approved-release` from a private operator job. Repeat guest batches until clear. Confirm authorization expiry, context clearing, usage hold retention and deletion evidence. No public cleanup route. [Hobby schedules](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) have daily granularity. [Neon Free](https://neon.com/docs/introduction/plans) lists 100 CU-hours, 1 GB PostgreSQL storage, 5 GB public transfer per project and up to six hours of history within 1 GB changes. Keep tested encrypted backups independent of that short history.
- Rollback starts with disabling the assistant and stopping promotion. Re-promote the last compatible verified SHA, check manual browse and cart operations, and retain spend and receipt records. For incompatible data, pause writes and restore into a separate target. Reconcile newer receipts and balances before cutover. Require a recorded restore drill, deployed journeys, accessibility checks and owner acceptance for Q8.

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
