# V0.1 technical planning

**8 December 2026 · Planning complete · P1–P6 approved by the project owner**

## Decision record

| ID | Approved scope | Rationale |
| --- | --- | --- |
| P1 | One Next.js App Router modular monolith on Node.js. React, TypeScript, Tailwind, local state, Context, URL parameters, native fetching and Route Handlers. Select shadcn/ui and Radix where useful. | Separate UI, application, domain and persistence concerns without operating Express separately. |
| P2 | PostgreSQL, Drizzle ORM, node-postgres, version-controlled migrations, Zod, SQL keywords and same-SKU attribute filtering and sorting. Six-product checkpoint. | Protect variant and cart invariants while leaving room for pgvector and hybrid retrieval. No extra engine or Redis unless a requirement proves impossible otherwise and the change is reviewed. |
| P3 | OpenAI Responses API through the official SDK and a server-side adapter with structured tools and independent validation and authorization. No LangGraph. ₹1,000 total API ceiling through submission. | Keep tool execution auditable and bound cost. Spending requires separate permission. |
| P4 | GitHub source control and Actions. First hosting candidates are Vercel and Neon, at ₹0. Public storefront with assistant access restricted to owner, invited testers and judges. | Allow public manual shopping and limit AI exposure. Candidate approval grants no permission to provision or spend. |
| P5 | Vitest, Playwright, axe, manual accessibility checks, k6, ESLint, TypeScript and GitHub Actions with controlled promotion. | Deterministic AI substitutes in routine automation. Preserve every Q1–Q8 gate, including separate real-model evaluation. |
| P6 | Solo work up to 12 h/day, development 8–25 December, verification and submission 26–29 December. Only V0.1 mandatory. | Protect a complete working release and evidence across all eight lifecycle stages. |

The implementation details in [system design](system-design.md), estimates, model, region, quota defaults and test profiles are proposals. The owner retains visual design decisions.

**Approved direction.** Build one TypeScript application with Next.js App Router on Node.js, a modular server layer and PostgreSQL. Use one discovery implementation for browsing and chat, and one transactional cart service for all writes. Keep AI optional at runtime so an outage leaves manual shopping intact.

The [product requirements](product-requirements.md) and [approved decisions D1–D8](requirements-review.md#approved-decision-log) govern scope. The comparison retains alternatives for traceability. The decision record takes precedence. The deadline is **29 December 2026**. One developer must demonstrate all eight lifecycle stages using Codex. The best use of the remaining time is to prove the riskiest shopping journey early and leave time for testing, deployment, recovery and evidence. P6 sets a 12-hour daily ceiling with 204 hours at most from 9–25 December before deducting work already performed.

**9 December 2026 approval.** The owner approved the testing matrix, milestone sequence, GPT-5.4 mini evaluation with nano as challenger, ₹900 application ceiling plus ₹100 billing contingency, configurable ₹150 daily limit, expiring invitations and Singapore as a candidate pending verification. Earlier proposal labels for these items are superseded. Target a restricted preview after M3 once hosting and preview access are explicitly approved. No paid usage, purchase, provisioning or public deployment is authorized.

## 1. Technology choices

The comparison favors correctness of SKU selection and cart writes, then delivery speed and operating simplicity. Familiarity reduces ramp-up time for Next.js and MongoDB. PostgreSQL is the main proposed learning investment because it can enforce several commerce rules across writers.

| Area | Initial choice | Alternative and deciding trade-off |
| --- | --- | --- |
| Frontend | [Next.js App Router with React](https://nextjs.org/docs/app/getting-started/server-and-client-components) and TypeScript. Render catalog reads on the server and keep interactive filters, cart controls and chat in focused client components. | React with Vite is a good fit for a client-only storefront backed by an existing API. Here it leaves routing, server rendering if needed and a separate backend to assemble. |
| Backend | [Next.js Route Handlers](https://nextjs.org/docs/app/guides/backend-for-frontend) on Node.js for browser requests. Keep business logic independent of the framework. | [Express](https://expressjs.com/en/guide/routing.html) offers explicit control of routing and middleware and an independent runtime. A second deployment adds little for one web client. See §2. |
| Database | PostgreSQL for products, SKUs, carts and operation outcomes. Keep structured facts where constraints matter and flexible facts where categories vary. | MongoDB is a credible faster start for this developer. The deciding cost is enforcing invariants across embedded variants and separate records. See §3. |
| ORM or ODM | [Drizzle ORM with node-postgres](https://orm.drizzle.team/docs/get-started-postgresql) and [reviewed migrations](https://orm.drizzle.team/docs/migrations). Its [transactions](https://orm.drizzle.team/docs/transactions) and [parameterized SQL](https://orm.drizzle.team/docs/sql) keep complex matching and concurrency visible. | [Prisma](https://www.prisma.io/docs/orm/prisma-client/queries/transactions) is attractive for generated CRUD operations and also supports transactions. Direct [node-postgres](https://node-postgres.com/features/transactions) reduces abstraction but leaves more mapping and migration work. [Mongoose](https://mongoosejs.com/docs/validation.html) is the ODM candidate only if MongoDB wins. |
| State | URL parameters for filters and sort, local React state for selection and chat, [reducer/context](https://react.dev/learn/scaling-up-with-reducer-and-context) only for shared interactions. The backend owns cart truth. | [Redux Toolkit](https://redux-toolkit.js.org/introduction/getting-started) becomes useful with complex cross-page workflows. Duplicating catalog and cart state in a global store creates reconciliation work today. |
| Data fetching | [Server-side reads](https://nextjs.org/docs/app/getting-started/fetching-data) call application services directly. Use browser fetch for interactive commands, refresh affected views from authoritative responses and keep guest data out of shared caches. | [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview) helps with repeated browser reads, background refresh and cache invalidation. Add it only if these needs recur. Never enable blind mutation retries. |
| Search | Parameterized PostgreSQL keyword and facet queries shared by the storefront and assistant. Preserve S3–S5 semantics explicitly. | Client filtering sends more data and can diverge from chat. A separate search service adds synchronization. [PostgreSQL full-text search](https://www.postgresql.org/docs/current/textsearch-intro.html) can normalize or omit words, so it needs equivalence tests before replacing exact matching. |
| AI and tool calling | One server-side provider adapter. Use the OpenAI Responses API with its official SDK and [strict function tools](https://developers.openai.com/api/docs/guides/function-calling). Use [Zod](https://zod.dev/) for runtime validation at trust boundaries. Select a model by Q6 results, latency and cost. | [Vercel AI SDK](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling) is attractive for provider switching or richer streaming UI. Direct integration keeps one tool loop observable. Adopt one path, subject to D7, without a general agent framework. |
| UI components | [Tailwind CSS](https://tailwindcss.com/docs/installation/framework-guides/nextjs), semantic HTML and a small shared control set. Use native controls first. | [Radix primitives](https://www.radix-ui.com/primitives/docs/overview/accessibility) can help with complex focus behavior. [shadcn/ui](https://ui.shadcn.com/docs) offers editable component source at the cost of maintaining it. Add only components the design requires. |
| Motion and 3D | CSS transitions with reduced-motion behavior for V0.1. Product images remain usable without animation. | Consider [Motion](https://motion.dev/docs/react-accessibility) for React transitions or GSAP for intricate timelines later. For 3D, compare direct Three.js control with [React Three Fiber](https://r3f.docs.pmnd.rs/getting-started/introduction) for React composition. Load a viewer only on demand and retain a static fallback. |
| Testing | Vitest for rules and real PostgreSQL integration, Playwright for deployed journeys, [axe integration](https://playwright.dev/docs/accessibility-testing) plus manual accessibility checks. Use [k6](https://grafana.com/docs/k6/latest/using-k6/thresholds/) for Q4. | Jest is viable for unit tests. A second runner adds little. Cover async Server Components through browser tests given [Next.js testing guidance](https://nextjs.org/docs/app/guides/testing/vitest). Database mocks alone cannot exercise constraints or races. |
| Development | A mutually supported [Node.js LTS](https://nodejs.org/en/about/previous-releases), npm lockfile, [npm ci](https://docs.npmjs.com/cli/commands/npm-ci/), strict TypeScript, ESLint and local PostgreSQL. Prefer an existing local install or a disposable database via [Compose](https://docs.docker.com/compose/) if available. | A hosted development database avoids local setup but introduces connectivity and isolation concerns. Do not require containers for the whole app. Keep secrets outside Git. |
| Hosting | Candidate pairing of Vercel and managed Neon PostgreSQL with pooled connections. Serve approved, optimized catalog images with the deployment initially. | A [Render web service](https://render.com/docs/web-services) and [managed PostgreSQL](https://render.com/docs/databases) offer a conventional Node process with different idle costs and runtime control. Compare actual quotes and latency before committing. |
| CI/CD | GitHub Actions with an [isolated PostgreSQL service](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers) on Linux, plus [Git previews](https://vercel.com/docs/git/vercel-for-github) and explicit release promotion if Vercel eligibility is confirmed. | Provider builds alone simplify setup but need separate verification for DB races and browser tests. A single CI-driven deploy is preferable if the host cannot gate automatic production promotion. |

## 2. Architecture comparison

Both candidates can live in one repository. **Modular services** here means server-side application modules called within one process. A separate Express option means an independent HTTP service, even if deployed behind a same-origin proxy. Neither requires microservices.

| Criterion | A · Full-stack Next.js | B · Next.js plus Express |
| --- | --- | --- |
| Development speed | One build and shared TypeScript validation. Faster path to a six-product demo. | Familiar tooling but requires an API boundary, client plumbing and separate startup. |
| Maintainability | One change can update both paths. Enforce module boundaries to keep business logic out of components. | Clear runtime boundary but shared types, errors and compatibility need coordination. |
| Scalability | Scale the application together. Watch DB connections and isolate slow AI work with timeouts. | Scale API and web separately when measurements show different demand. |
| Catalog flexibility | Import and reads reuse typed validation in-process. | Same data flexibility. A dedicated API benefits multiple independent consumers. |
| Variant-aware filtering | Server rendering and chat call the same query directly. | Central API can ensure parity but adds an HTTP hop for server rendering. |
| Persistent guest carts | Same-origin cookie and one transaction owner simplify isolation. | Equivalent correctness with API-owned transactions. Proxy or cross-origin cookie and CSRF policies need testing. |
| AI execution and authorization | Local calls share the cart policy. Public handlers still require independent authorization. | API can centralize policy for multiple clients. Forwarding identity and preventing bypass across services add work. |
| Future voice | Browser [WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc) with trusted server setup is a candidate. Function hosts can constrain persistent connections. | A continuously running Node service can host a relay when needed, subject to host support. Express alone does not provide voice transport. |
| Future hybrid search | Replace candidate retrieval behind the discovery module. | Same retrieval choices, with independent scaling if search becomes heavy. |
| Testing complexity | Test services against PostgreSQL and one browser origin. | Add HTTP compatibility, network failure, identity propagation and multi-process tests. |
| Deployment complexity | One application release, one database migration sequence. | Two runtime configurations, coordinated rollout and separate rollback paths. |
| Operating cost | One compute surface. Usage spikes and database wake-up latency still matter. | Possible extra baseline compute and transfer. May win if workloads need different scaling. |
| Solo suitability | Preferred while one shopper-facing client drives all use cases. | Reconsider for a second independent client or sustained server-managed voice sessions. |

**Meaningful third option.** Run the same [Next.js application as a Node server](https://nextjs.org/docs/app/getting-started/deploying) on a managed host if function limits, connection churn or cold starts threaten Q4–Q5. This changes hosting without introducing a second API. A static-only export cannot independently satisfy G2 or A4. No queue, cache cluster or service fleet is justified by the current workload.

Detailed boundaries, trust checks and data flows are in [system design](system-design.md).

## 3. Database decision

**PostgreSQL selected.** At 30 products, throughput is unlikely to decide this choice. The difficult work is preserving exact SKU identity, consistent matching and atomic cart changes as new writers appear. MongoDB can satisfy V0.1. Its strongest case is rapid iteration with familiar product documents and a cart that fits in a single document.

| Requirement | PostgreSQL | MongoDB |
| --- | --- | --- |
| Hierarchy, C1 | Parent references and [recursive queries](https://www.postgresql.org/docs/current/queries-with.html) support descendants. Validate cycles and occupied leaves during edits. | [Parent references](https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-parent-references/) or ancestor lists work. Ancestor lists speed some reads but moving a branch requires descendant updates. |
| Typed facts, C3–C4 | Combine constrained common values with category definitions and validated [JSONB](https://www.postgresql.org/docs/current/datatype-json.html) or typed fact records. Promote frequently filtered values when measured. | Embedded fields naturally vary by category. [Schema validation](https://www.mongodb.com/docs/manual/core/schema-validation/) helps, but changing category definitions still require coordinated validation. |
| Product and variant identity, C5 | [Unique and foreign-key constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) can protect global SKU and product relationships. Canonicalize option combinations before checking uniqueness. | Product documents read naturally. A [unique multikey index](https://www.mongodb.com/docs/manual/core/index-unique/) permits repeated elements within one document. Validate duplicates within arrays or store variants separately with unique indexes. |
| Matching and sorting, S2–S5 | Filter variant rows first, then compute the matching minimum and chosen SKU per product. More joins, but the predicate is reusable. | [`$elemMatch`](https://www.mongodb.com/docs/manual/reference/operator/query/elemMatch/) binds predicates to one variant. Also [filter the array](https://www.mongodb.com/docs/manual/reference/operator/aggregation/filter/) before computing the displayed minimum or the wrong price can leak through. |
| Price and stock, C5/G3 | Integer paise or [exact numeric](https://www.postgresql.org/docs/current/datatype-numeric.html) with range checks. Reject excessive precision before conversion or rounding. | [Scaled integers or Decimal128](https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/) plus validators and conditional updates are viable. Both approaches must avoid floating-point money and enforce whole-unit stock. |
| Guest persistence, G2 | Durable guest ownership with indexed expiry checks and scheduled cleanup. Renew cookie and backend expiry consistently. | A guest cart document is a natural aggregate. [TTL cleanup](https://www.mongodb.com/docs/manual/core/index-ttl/) is asynchronous, so enforce expiry at read and write time too. |
| Concurrent changes, G3 | Use a cart revision check or brief [row locks](https://www.postgresql.org/docs/current/explicit-locking.html) to order competing changes. Recheck relevant catalog state and reject stale submissions. | [Single-document updates are atomic](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/). Include expected state in the update condition. Separate catalog, cart and receipt documents may require multi-document transactions and conflict handling. |
| Idempotency, A4 | Unique operation scope and a transaction protect receipt and write together. [Conflict handling](https://www.postgresql.org/docs/current/sql-insert.html) helps arbitrate retries. Check payload and authority separately. | Conditional embedded receipts can share single-write atomicity but need bounded retention. Separate unique receipts require coordinated writes, normally a transaction on a supported deployment. |
| Future accounts, orders, marketplace | Ownership, order lines, seller offers and historical amounts benefit from references, constraints and multi-record transactions. | Order snapshots fit documents well. Cross-seller relationships and updates require deliberate referencing, duplication or transactions. |
| Future vector and hybrid search | Combine lexical results with [pgvector](https://github.com/pgvector/pgvector) if the selected provider supports it. Test relevance and filtered recall. | [MongoDB hybrid search](https://www.mongodb.com/docs/atlas/atlas-vector-search/hybrid-search/) is a strong option given existing familiarity. Verify deployment support, search index costs and freshness. |

**Guardrails for either choice.** Preserve explicit false, unknown and inapplicable states. Neither a missing field nor a null implies “no”. Normalize units and validate category rules at import. In future hybrid retrieval, combine lexical and semantic candidates, then reapply current hard constraints and SKU availability before presenting results. Never rely on a search index to authorize a write.

The six-product checkpoint validates PostgreSQL. Revisiting the engine would require owner approval.

## 4. Dependency strategy

| Timing | Scope and reason |
| --- | --- |
| Required capabilities for V0.1, runtime | Next.js, React and React DOM, Node.js, Drizzle ORM with node-postgres, Zod and the official OpenAI SDK. Use platform fetch, cookies, CSS and native controls. No separate state or search runtime is needed. |
| Required development and release tooling | TypeScript, Tailwind and its build integration, ESLint, migration tooling, Vitest, Playwright and axe. Provide PostgreSQL for integration tests and a repeatable load test. A load runner can be external to application dependencies. Keep CI and hosting configuration separate from browser bundles. |
| Conditional in V0.1 | Add an accessible primitive only for a concrete interaction that native controls cannot meet. Use Compose only if it simplifies local setup. Add object storage if media size or independent updates justify it. |
| Subsequent releases | Add embeddings and vector retrieval after a measured keyword relevance gap. Introduce voice transport with consent and interruption tests, Motion or GSAP with approved choreography, and Three.js with verified 3D assets. Add account, checkout and seller tooling only with those releases. |
| Omit unless evidence changes | Express alongside Next.js, Redux, TanStack Query, two ORMs, multiple AI SDKs, autonomous agent frameworks, Redis, a separate search cluster, queues, Kubernetes and microservices. Revisit when a measured bottleneck, independent client or durable job requires one. |

No package versions are assumed. During setup verify supported runtime, peer dependencies, driver and migration compatibility against the chosen host. Pin the tested toolchain, commit one lockfile and prove a clean install in CI.

## 5. Deployment and cost envelope

Official documentation reviewed 8 December 2026. These are published allowances, not account entitlements or measured latency. Recheck terms, project quotas and regional capacity at deployment.

| Service | Verified constraint | Proposed response |
| --- | --- | --- |
| Vercel Hobby | [Terms](https://vercel.com/legal/terms) restrict use to personal or non-commercial projects. [Hobby limits](https://vercel.com/docs/plans/hobby) include 4 active CPU hours, 360 GB-hours memory, 1M function invocations, 100 GB fast transfer and 5,000 image transformations per month. Exhaustion can pause features. | Treat this as a synthetic, cart-only demonstration. Confirm competition eligibility, especially any prize or business use. [Git restrictions](https://vercel.com/docs/git) require matching owner authorship for private Hobby deployments and exclude private organization repos. Prefer an owner-controlled personal repo. Never publish the source automatically. |
| Neon Free | [Free plan](https://neon.com/docs/introduction/plans) lists 100 CU-hours, 1 GB Postgres storage and 5 GB public transfer per project, mandatory suspension after 5 idle minutes and a short six-hour restore window subject to change volume. | Use [pooled connections](https://neon.com/docs/connect/connection-pooling) for traffic and a separately tested migration connection. Keep media out of PostgreSQL. Measure cold wake-up, monitor quotas, rehearse restoration and keep protected backups before migrations. |
| GitHub Free | [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) lists free standard hosted runners for public repos and $12 monthly included compute for GitHub Free private usage, 500 MB artifacts and 10 GB cache. [Free environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) have public-repo restrictions. | Verify the account’s billing units before enabling CI. Use standard Linux, short artifact expiry and no paid overages. For a private repo, verify the green SHA manually and promote via owner-only host access. Keep deployment keys out of PR jobs. |
| Region | [Vercel](https://vercel.com/docs/regions) lists Mumbai and Singapore. [Neon](https://neon.com/docs/introduction/regions) lists AWS Singapore. | Start with Singapore for both (sin1 and aws-ap-southeast-1) to avoid repeated cross-region DB trips. Compare Indian client cold and warm latency with Mumbai compute before committing. Confirm cross-border processing, AI and log locations separately. If India-only handling is required, pause this pairing. |
| Free fallback | [Render Free](https://render.com/docs/free) in [Singapore](https://render.com/docs/regions) offers 750 instance hours/workspace/month, sleeps after 15 idle minutes and has slow wake-up. Its free database expires after 30 days. | Keep Neon and run the same Node app on Render for a demo if Vercel is unsuitable. If Neon fails, test [Supabase Free](https://supabase.com/pricing) in [Singapore](https://supabase.com/docs/guides/platform/regions) with its [pooler](https://supabase.com/docs/guides/database/connecting-to-postgres), 500 MB DB, 5 GB egress and pause after a week idle. Recheck cold loads and recovery. If no free configuration passes, escalate to owner and keep the release blocked. |

**Deployment requirements.** Confirm Git identity and project access, pin supported Node and lockfile, configure production and preview settings separately, enforce HTTPS and server-only secrets, run reviewed migrations and seed before traffic. Disable automatic production publication on push. Check deployed revision and restricted access, rehearse [rollback](https://vercel.com/docs/instant-rollback) and DB recovery separately. Vercel [restricts unauthorized load testing](https://vercel.com/docs/limits/fair-use-guidelines). Run k6 against isolated production builds and test PostgreSQL. Use only permitted low-volume deployed smoke checks. Record environment differences.

### API economics and proposed limits

**M8.1 review · 13 December 2026.** The [model catalog](https://developers.openai.com/api/docs/models/gpt-5.4-mini) lists `gpt-5.4-mini-2026-03-17` for Responses, function calling and Structured Outputs. Reasoning options are none (default), low, medium, high and xhigh. Use none for the proposed trial. No mini retirement appeared on the [deprecation list](https://developers.openai.com/api/docs/deprecations). Catalog availability does not establish project access. [GPT-5.4 nano](https://developers.openai.com/api/docs/models/gpt-5.4-nano) is deprecated and excluded.

| Standard text model | Input / cached input / output per million tokens in USD | Eligibility |
| --- | --- | --- |
| [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | $0.75 / $0.075 / $4.50 | Only the dated snapshot above is allowlisted. `standard-20261213` applies to ordinary global processing until 00:00 IST on 29 December. Recheck immediately before an authorized run. |
| [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) | $0.10 / $0.01 / $0.50 | Possible later challenger. Require version review, fresh approval, separate [cache write pricing](https://developers.openai.com/api/docs/guides/prompt-caching) ($0.125 or $0.25 per million for 30m or 12h), new worst-case reservations and all three runs. No automatic fallback. |

The [pricing page](https://developers.openai.com/api/docs/pricing) lists a 10% uplift for regional processing on mini. The adapter excludes regional endpoints, FedRAMP, private inference, fast modes and hosted tools. If any uplift or separate token-count fee applies, stop for a revised price book. Use the [operator procedure](system-design.md#m81--operator-procedure) after separate authorization only.

**Illustrative forecast.** ₹120/USD is an unverified planning factor. At 2,000 uncached input and 300 output tokens, one mini generation costs ₹0.342. A two-call ST1 smoke is ₹0.684. Each frozen run has 23 turns including follow-ups, with 4 single and 19 double calls anticipated. Three runs (126 generations) cost about ₹43.09 or ₹51.71 with 20% headroom. At 4,000 + 500 tokens one call reaches ₹0.63. Three attempts per turn bound smoke at ₹1.89 and the separate 69-turn Q6 at ₹130.41. With 300 two-call restricted demo turns allow ₹205.20 typical or ₹246.24 with 20% overhead. Worst case ₹567 would trip the ₹450 demo cap. All assume a verified zero separate charge for counts. The actual funded ceiling, tax, fees, FX, invoices and account limits are unknown.

| Proposed configuration | Enforcement |
| --- | --- |
| Access and traffic | 4 turns/minute and 20/day per invite, 12/minute per network bucket, 100/day globally. One active turn per invite. Use separate owner evaluation credentials with 80 turns/day within the same global caps. |
| Token and tool ceilings | 1,000 characters per message. Bound the complete serialized input including tools and history to 4,000 tokens per call, output including reasoning to 500. Maximum 3 model requests per turn including one optional retry, 2 tool executions total, 1 authorized addition. No implicit SDK retries. |
| Money | Default paid access off. ₹150/day IST across all uses, ₹900 lifetime application stop through submission, including evaluations and retries. Ring-fence ₹250 evaluation, ₹200 development and ₹450 restricted demo. Reserve ₹100 outside the app for billing variance within the ₹1,000 owner ceiling. Never auto-reset the lifetime balance. |

Serialize reservations across deployments and environments or allow only one paid environment. Reserve worst-case charges before every dispatch. Count timed-out requests until reconciled. Stop on stale rates, missing usage controls, exhausted credit or uncertain balances. [API billing is separate](https://help.openai.com/en/articles/9039756-billing-settings-in-chatgpt-vs-platform) from chat access. Assume no ChatGPT or Codex credits. [Prepaid billing](https://help.openai.com/en/articles/8264644-how-can-i-set-up-prepaid-billing) lists a $5 minimum (about ₹600 at the planning factor). Disable auto-recharge. Count actual cash outlay against ₹1,000, avoid double-counting consumption of purchased credit and cap dispatch at the lower verified funded balance. No purchases or paid requests are authorized.

**Operating estimate.** Development and hosting target ₹0 incremental infrastructure and tooling within allowances, excluding existing equipment, connectivity, subscriptions and unpaid solo labor. Use owned or free licensed media and provider domains. A later 30-day month at ten typical mini turns/day with 20% overhead would cost about ₹246.24 plus any hosting overages. This is a forecast only. Disable paid use at submission pending a new budget.

### Proposed verification matrix

| Coverage | Run |
| --- | --- |
| Every change | Linux Chromium desktop and 360 px mobile emulation, mocked provider, PostgreSQL integration, axe, lint, types and build. |
| Release candidate | Playwright Chromium, Firefox and WebKit desktop at 1280 px, Android Chrome and iOS Safari emulation at 360/390 px. Check 320 px reflow. Record exact versions. |
| Manual | Windows Chrome or Edge with NVDA and keyboard, Android Chrome with TalkBack, iPhone Safari with VoiceOver where available. Secure device access or record missing coverage for owner review. Emulation cannot certify device behavior. |
| Q4 | Proposed fixed production build, fresh Chromium profile, 360 × 800, 4× CPU slowdown, 1.6 Mbps down, 750 kbps up, 150 ms RTT. Record machine, region, cold caches, DB wake state and raw distributions. Keep the approved thresholds below. |

## 6. Technical risks and validation order

| Priority | Risk | Evidence to collect before expanding scope |
| --- | --- | --- |
| 1 | A working demo hides invalid records or cross-variant matches. | Start with six products. Reject invalid reimports, test split-field keywords, unknown values and the black/blue price fixture. Repeat through chat. Expand to 30 with licensed media and synthetic labeling. |
| 2 | Stale tabs, injected instructions or retries mutate a cart. | Race two edits against real PostgreSQL. Test forged guest references, cross-site writes, changed prices, replay under a new key, timeout after commit and both A3 authorization paths. Verify expiry just before and at 30 days. |
| 3 | AI quality, latency, privacy or cost fails. | Use deterministic substitutes in CI. Review [provider data controls](https://developers.openai.com/api/docs/guides/your-data), including abuse logs separately from application storage. No raw prompt logging by default. Test each limit at and above threshold, feedback within 1 s and completion or actionable timeout by 15 s. |
| 4 | Test data or host conditions hide performance regressions. | Q4 gates on 60 products, 10 concurrent guests and 100 requests per operation with p95 at most 1 s for search and cart separately. Repeat at 600 for diagnosis. Check mobile LCP within 2.5 s on at least 8 of 10 cold loads per required page. |
| 5 | Good averages conceal unsafe recommendations. | Freeze Q6’s 20 prompts, four per audience. In each of three runs require a correct top-three result for at least 10 of 12 answerable cases and correct handling of all four ambiguous and four impossible cases. Zero fabricated facts, hard-constraint violations or unauthorized changes. |
| 6 | Release evidence or accessibility is left until submission. | Start CI and a deployed six-product journey early. Run Q3 keyboard, screen-reader, reflow and automated checks. Retain Q7–Q8 revision, evaluation, failure, recovery and sign-off evidence. Record Codex task, capability, model and effort rationale across all eight stages. |

## 7. Capacity, checkpoints and exit

The 8–25 December ceiling is 216 hours less time already consumed. No actual time log was supplied. Charge all of 8 December against availability conservatively, leaving at most 204 hours on 9–25 December. Plan 160 hours of tasks including integration, tests, debugging and documentation, 32 hours for contingency and 12 unallocated. Never exceed 12 hours/day. Reforecast from logged hours daily. Estimates are calendar windows, not a claim of time worked.

| IST dates in December 2026 | Checkpoint and dependency | Planned hours |
| --- | --- | ---: |
| 9–10 | M1 reproducible foundation and CI after design review | 16 |
| 11–12 | M2 validated six-product catalog on M1 | 18 |
| 13–14 | M3 storefront, discovery and details on M2 | 18 |
| 15–16 | M4 isolated guest cart and manual journey on M2–M3 | 20 |
| 17–18 | M5 assistant access, budget and fake orchestration on M4 | 20 |
| 19–20 | M6 authorized assisted journey on M5. Prove six products end to end before expansion | 20 |
| 21–22 | M7 expand to 30, integrate approved visual choices and accessibility on M6 | 20 |
| 23–24 | M8 release candidate, deployment rehearsal and evaluations on M7 | 20 |
| 25 | M9 fix blockers, freeze revision and assemble evidence | 8 |
| 26–29 | M10 verify, recover, sign off and submit. Allocate 10 + 10 + 10 + 6 hours plus 12 hours contingency within 48 | 36 |

**Critical path.** M1 → M2 → M3 → M4 → M5 → M6 → M7 → M8 → M9 → M10. Source media rights and arrange owner UI input early. Resolve hosting and privacy before exposure and approve paid testing before M8. Prove the deterministic six-product journey first. A substitute cannot pass live Q6. On 26 December rerun regression and Q1–Q4, on 27 verify Q5–Q6, on 28 verify Q7–Q8 and recovery, on 29 confirm judge access and submit before the verified competition cutoff. Repeat affected checks after fixes. Protect the submission window over stretch work.

**Stretch order in the same codebase.** V0.2 hybrid and functionality-based discovery plus comparisons depends on reliable facts and relevance labels. V0.3 guided lists and budget optimization needs verified totals. V0.4 voice reuses the assistant with consent and transport work. V0.5 animation and selected 3D require assets, fallbacks and performance headroom. No hours are allocated until V0.1 and lifecycle evidence are secure.

**Planning exit met.** Approved stack, scope, capacity, budget, access rules and release checks support technical design. See [implementation milestones](system-design.md#implementation-milestones). Open items are owner visual review, exact working hours and submission cutoff, account eligibility and region, device access, provider retention and model snapshot, funded cost limits and explicit paid-use approval. No deployment, measured performance or live evaluation is claimed.
