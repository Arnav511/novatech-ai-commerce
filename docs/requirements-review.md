# Requirements review and decision log

**Stage** — Understand complete · **Decision owner** — Project owner · **Status** — D1–D8 approved on 7 December 2026

## Pending D7 review

**15 December 2026 · M8.2E.3B · Proposed only.** D4, D7, D8, A1–A4, Q1–Q2, Q5–Q6. The existing minimized external-processing approval does not establish permission to transmit free-form current-message text. The token-only boundary lost ordinary shopping meaning. The [candidate and operator plan](system-design.md#m82e3b--15-december-2026--offline-candidate-only) prepares a distinct screened-message-v1 policy, disabled for live use. No D1–D8 approval is changed.

- The owner must approve sending a screened current message and the listed bounded shopping fields for **both** token counting and generation, the processing location, data controls and residual personal-data risk. Require renewed shopper disclosure and affirmative consent for each new restricted session. No raw transcript retention by the application. Automated screening is fallible.
- Separately approve the exact code fingerprint, review the synthetic labels and authorize each proposed restricted run after fresh financial reconciliation. N01 needs a dedicated ₹7.56 ceiling inside existing caps. Neither a model interpretation nor consent to processing grants cart authority. No approval for public access or an increased allowance is requested.
- Preserve the independent first attempt at 0/20. New offline measures cannot establish independent generalization or replace the live Q6 release gate.

## Assessment

**Ready for Planning.** The minimum deliverable is a deployed, functional cart-only website. A shopper can find a known model directly or describe a need, inspect the evidence and authorize an exact addition. Both journeys end in the same independently validated cart. Neither journey has been tested yet.

The scope is technically feasible for one developer. Delivery by the deadline remains a schedule risk until available hours, media sourcing effort and operating costs are estimated. The highest risks are incomplete evidence for shopper needs, incorrect variant matching and unauthorized or duplicate cart changes. Validate these before optional visual enhancements.

## Competition constraints

The solo submission is due **29 December 2026**. Demonstrate all eight software development lifecycle stages from Understand through Automate using Codex. V0.1 is the minimum working release. Subsequent releases may be included if progress permits. Keep one codebase and protect time for validation, deployment and lifecycle evidence.

| Owner-supplied grading criterion | Points | Suggested evidence to plan |
| --- | ---: | --- |
| Lifecycle Coverage and Depth | 30 | Trace decisions through all eight stages, including verification and automation outcomes |
| Codex Capability Use and Fit | 25 | Show where Codex capabilities helped and how results were checked |
| Model and Reasoning-Effort Discipline | 20 | Record task-specific model and effort choices with reasons |
| Working Result and Engineering Craft | 15 | Demonstrate deployed journeys, failure handling and repeatable tests |
| Problem Worth Solving and Originality | 10 | Show how a shopper translates an everyday need into a justified SKU choice |
| **Total** | **100** | |

## How the scope was reconciled

| Evidence | Interpretation and remaining gap |
| --- | --- |
| [V0.1 checklist](../AI%20E-Commerce%20Website/Version%200.1.md) | Includes responsive design, a basic design system, price and stock validation, seed data, environment configuration, automated checks, CI and initial deployment. Preserve these outcomes. The seed script reference does not settle the storage choice. |
| [Master feature list](../AI%20E-Commerce%20Website/AI%20E-Commerce%20Website.md) | Describes the longer vision, including payment, sellers, voice and 3D. No dependency on these capabilities has been established for a cart-only website. |
| [Additional feature ideas](../AI%20E-Commerce%20Website/Features.md) | Adopt constraint handling, uncertainty disclosure, relevance evaluation and outage recovery as safeguards. Saved sessions, full action history, adaptive layouts and automatic substitutions remain candidates. These notes do not establish competitor performance or user demand. |
| Owner approvals, 7 December 2026 | Supersede the initial range, universal confirmation proposal and short guest lifetime. The [product requirements](product-requirements.md) contain the acceptance checks. |

## Approved decision log

All entries were approved by the project owner. The IDs point to affected requirements in the [release baseline](product-requirements.md). The rationale explains the trade-offs behind each choice.

| ID | Decision date | Status | Decision and rationale | Affected IDs |
| --- | --- | --- | --- | --- |
| D1 | 7 December 2026 | Approved | Deploy a cart-only catalog, storefront, search, filters, guest cart and text assistant. Defer payments, checkout, orders, advanced semantic search, voice and 3D to later increments in the same codebase. This keeps a complete shopping journey feasible alongside lifecycle work. | C1–C6, S1–S5, G1–G3, A1–A4, Q7–Q8 |
| D2 | 7 December 2026 | Approved | Develop with six products, two per family. Release with 30, approximately ten each for keyboards, mice and headphones. Use realistic labeled synthetic records and owned or appropriately licensed media. Cover variants, varied prices and stock states. Repeatable import, update and validation provide editorial control without a visual admin dashboard. | C1–C6, S2, Q7 |
| D3 | 7 December 2026 | Approved | Start in India, in English, with INR to two decimal places and a merchandise subtotal. Omit tax and shipping calculations. Preserve future market, language and currency support. One market limits ambiguity in price matching and cart arithmetic. | C5, S1–S5, G1–G3, A1–A4 |
| D4 | 7 December 2026 | Approved | Allow discovery, explanations, refinement and own-cart reads freely. An explicit instruction for one clear SKU and quantity authorizes addition immediately. Clarify ambiguity and require explicit confirmation if authorization is missing. Independently validate intent, ownership, identity, price, quantity, stock and state. Idempotency and replay protection prevent duplicate writes. Keep other edits manual and defer AI removals, quantity edits, batches and purchases. This avoids redundant prompts while retaining shopper control. | A1–A4, G1, G3, Q1, Q5–Q6 |
| D5 | 7 December 2026 | Approved | Adopt hierarchical categories, extensible typed facts, independent SKU pricing and stock, same-SKU matching, visible sold-out items and lowest matching available price. Distinguish false, unknown and inapplicable. This prevents misleading matches and supports adding categories without major restructuring. | C1–C6, S2–S5, A2 |
| D6 | 7 December 2026 | Approved | Store guest carts in the backend database, linked by a secure opaque cookie identifier. Restore on refresh or restart, expire after 30 days of inactivity, support clearing, revalidate and never reserve stock. This balances continuity and bounded retention. Preserve future account carts with cross-device access, login merging and no routine expiry, subject to deletion and retention rules. Only guests are in scope. | G1–G3, A3–A4, Q1–Q2 |
| D7 | 7 December 2026 | Approved | Minimize AI data, avoid permanent raw conversation or prompt storage by default, protect credentials and sanitize diagnostics. Configurable request, token and spending limits contain exposure. Graceful fallback keeps ordinary shopping usable during failures. | A1–A4, Q1–Q2, Q5–Q8 |
| D8 | 7 December 2026 | Approved | Retain Q1–Q8 and their measurable thresholds, including the 60-product load benchmark and three runs of 20 labeled prompts. Repeatable evidence makes failures visible even when average scores look good. | Q1–Q8 |

## Feasibility and validation order

| Uncertainty | Smallest useful validation | Decision if it fails |
| --- | --- | --- |
| Catalog effort and factual coverage | Review two representative products per family, including a multi-variant example in each. Time sourcing, rights review, normalization and verification. Check the five shopper tasks against those facts. | Estimate remaining effort from measured time per product plus variant and image work. Replace unsupported claims or revise the dictionary before expanding. |
| Search and selection correctness | Construct expected results for the cross-variant fixture, equal prices, missing data and no matches. Walk through the same queries manually and in chat. | Fix the matching rules before tuning assistant phrasing. A cheap unrelated variant must never satisfy a price limit. |
| AI usefulness and safety | Freeze expected acceptable SKUs, disallowed facts and clarification outcomes for Q6. Include paraphrases and a follow-up. Independently test stale approval, injection, replay and timeout after success. | Separate missing catalog facts from retrieval and reasoning errors. Block unsafe writes. Reducing AI to read-only requires D4 approval. |
| Solo release capacity | Prove a thin end-to-end journey with the small sample, automated checks and a recoverable deployment. Then expand to the full catalog and run the release gates. | Drop optional polish first and hold at 30 products. Below 30, missing assistant additions or no deployment requires explicit scope revision. |

The six-product development set grows to 30 published products. The 60- and 600-product catalogs in Q4 are separate load-test fixtures. Capture owner decisions, rejected alternatives, later design records, test failures and fixes, evaluation outcomes and deployment evidence in the same repository. This gives a reviewer a traceable development history against the supplied rubric.

## Risks and checks that are easy to miss

| Area | Failure to guard against | Required response and evidence |
| --- | --- | --- |
| Catalog integrity | Renamed options break carts, two records reuse a SKU, or unknown becomes “no” | Keep identities stable and retire old options. Reject duplicate normalized combinations. Test an existing cart after retirement and an unknown microphone value against “without mic”. C1–C5, G3 |
| Price and availability | Rounding drift, stale listing prices, concurrent changes or last-unit contention | Test three units priced at 0.10 totaling 0.30 in an INR fixture. Two guests may hold the last item because carts do not reserve it. When stock becomes zero both must see the conflict on revalidation. C5, G1–G3 |
| Media and content | Misleading variant images, unsafe content or unlicensed assets | Verify asset provenance, validate media type and size, restrict sources and treat descriptions as inert text. Test a broken image and an instruction hidden in catalog copy. C6, Q1 |
| AI authority | A model invents a SKU, accepts a forged price or repeats an addition after a network retry | Recheck permissions and facts independently. Bind either form of authorization to the guest, exact addition and current terms. Reject cross-guest reuse. Verify the resulting cart and record a sanitized outcome. A2–A4, Q1 |
| Privacy and abuse | A shared browser exposes a prior cart, a pasted address enters logs, or automated traffic runs up costs | Explain persistence and clearing. Minimize provider context, exclude secrets and guest identifiers, test the 30-day inactivity boundary, clearing, quotas and fallback. Avoid recording full conversations for evaluation. G2, Q2, Q5 |
| Accessibility | Chat steals focus, a color swatch has no name, or animations obscure changes | Test keyboard return from confirmation, text option labels, announced cart totals, accessible errors and reduced motion. Keep manual shopping independently usable. S1, Q3 |
| Growth and reliability | Many variants multiply results, oversized images delay browsing or AI latency blocks cart access | Measure products and SKUs separately. Include one product with many combinations in the growth test. Track latency, errors and cost per assisted journey without raw prompts. Q4–Q5 |

## Alternatives to evaluate during design

D6 fixes backend database persistence and browser cookie identity. No database product, application stack, AI provider, detailed schema or deployment topology is selected. Keep one codebase. Evaluate choices against observable requirements.

| Question | Alternatives and trade-offs | Evidence to decide |
| --- | --- | --- |
| How should category facts be represented? | Fixed fields per family make validation direct but add change work. Typed configurable attributes support new categories but require stronger validation. A combination can keep common fields stable while varying specifications. | Try adding one new facet and filtering a multi-mode device. Check C4 and S4. |
| Where should discovery run? | In-browser filtering is simple for a small public catalog but transfers data and can go stale. Server-side queries centralize freshness and add network dependence. A dedicated hybrid index adds relevance options, synchronization and operating cost. | Compare correctness, payload and Q4/Q6 results before adding indexing complexity. |
| How should backend guest carts handle concurrent changes? | Version checks can reject stale edits but need refresh handling. Serializing changes per cart simplifies ordering but may increase contention. Both need operation-level deduplication, a secure opaque cookie and backend expiry. | Test G2–G3 and A3–A4 with concurrent edits, lost responses and shared devices. Check that future account ownership and merging remain possible. |
| How should language map to products? | Extracting constraints then filtering is easy to inspect but may miss nuanced intent. Model ranking over a bounded candidate set handles softer needs with added latency and uncertainty. Semantic retrieval adds data preparation and evaluation work. | Compare hard-constraint accuracy, top-three success, response time and cost on the same prompts. Permission checks remain independent of language interpretation. |

## Remaining constraints and assumptions

The project owner is responsible for the following choices. They affect execution and release readiness. None prevents starting Planning.

| When | Open question or constraint | How to close it |
| --- | --- | --- |
| Planning | How many solo hours and what hosting budget are available before 29 December? Which competition artifacts and access arrangements are needed? | Estimate the six-product journey and catalog expansion, reserve time for all eight stages and select the deployment audience. Cut optional work first. |
| Planning | Which devices, browsers, assistive technologies, network and load conditions will be used? | Record the test environment and browser coverage for Q3–Q4. Prepare the Q6 labels and expected outcomes before evaluation. |
| Planning and design | What are the AI cost ceiling, per-guest limits, token allowances, provider, processing locations and retention settings? | Set spending limits in Planning. Finalize request and token policies, data flows, diagnostic retention and provider settings before paid evaluation or public exposure, whichever comes first. Verify Q1–Q2 and Q5. |
| Design | Which actions reset the inactivity timer? How will expiry cleanup, cookie loss and conflicting edits work? | Specify the activity events and boundary tests. Restoration assumes the valid guest cookie survives. A lost cookie gives no identity recovery in V0.1. Preserve future account compatibility without implementing login. |
| Design and release | Which assets and catalog claims are ready for publication? | Track ownership or license rights and verify synthetic labeling, supported claims and applicable disclosures before exposure. |

## Exit from Understand

**Satisfied on 7 December 2026.** The product need, users, minimum release, future scope, competition constraints and measurable acceptance checks are documented. D1–D8 are approved and outstanding risks have owners and closure checks. No unresolved product decision blocks Planning.

The owner’s approved minimum scope and deadline allow estimation to proceed in Planning. Available hours have not been supplied, so schedule fit is unverified. This assessment authorizes no stack or detailed architecture choice and makes no claim that implementation, tests, deployment or competition submission are complete.
