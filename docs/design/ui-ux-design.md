# Owner direction · 10 December 2026

## M10A.2 · Restricted Guide handoff · 28 December 2026

**P4, A1–A4, G3, Q1–Q3, Q5.** Keep Guide discoverable. While checking access, announce progress. For a closed Guide, show the server's disabled or temporarily unavailable state, no invitation or chat input, and a way back to Explore and the manual cart. Escape and Close return to the original page. No storefront redesign.

`GET /api/assistant/session` retains `enabled` and the optional mode, expiry, prior turn, context expiry and summary fields. New optional `state` uses `GuideAccessState` from `src/domain/assistant.ts`. Hosted status currently returns only `enabled: false` with `disabled` or `temporarily-unavailable`. Missing state on a local response retains existing behavior. Never infer access from the mode, text, local storage or an invitation alone.

Coordinate `src/features/guide.tsx`, `src/features/store.tsx`, the shared type and `src/server/assistant-http.ts` at integration. Future `invitation-required` means a labeled, pasteable private one-use code. `consent-required` needs current, unchecked shopping consent and independent optional education consent. Only a verified `active` session may send. `expired` must return to access instructions. These four hosted states are reserved. No live invitation or consent UI is enabled here.

Keep existing plain text, products, SKU-linked advice, review, cancellation, cart updates and operation recovery. During unavailability preserve the pending tab key and direct the shopper to inspect the manual cart. Never report success or resubmit from a lost response. Future withdrawal and recovery need server-verified ownership even during shutdown.

## M8.2D · Local Guide access, 14 December

Q1–Q3, A1–A4. The existing panel labels live OpenAI, local simulation, offline HTTP preview and disabled access separately. The restricted path presents an unchecked consent control before invitation redemption. Explain counting and generation, limited shopping data sent, retention, context reset and the option to shop manually. An offline preview simulates this choice without transmitting data. Keep the existing product inspection, confirmation, recovery and manual drawer interactions. Hosted disclosure and access remain pending.

## M8.1 · Release preparation, 13 December

Q4 keeps the original artwork and layout. Next serves a mobile-sized derivative of the same planetary background and streams the listing under its existing heading and filter controls. Assistive technology receives a loading status until results arrive.

Q2 retains the local simulation notice. Before any shopper-facing live use, show the following notice before the first message and confirm it against the approved project settings.

> Shopping Guide uses OpenAI to process your shopping filters, product codes and limited tool results. Avoid personal, payment or contact details. We keep a short shopping summary for up to 30 minutes. Reset clears this context. OpenAI may retain content for abuse monitoring for up to 30 days by default, or longer for safety or legal reasons. You can browse and edit your cart without using the Guide.

This copy is prepared for review. Add approved processing locations and applicable retention information before enabling any hosted Guide.

## M7 · Release catalog media inventory, 13 December

The existing navy glass storefront and category illustrations carry the release. The Featured Products rail includes two products from each family. Product detail gives variant media priority, identifies shared imagery and falls back to the corresponding category illustration on load failure. Guide results include their positions and an expandable summary of the active search.

| Family | Future primary renders and variant differences |
| --- | --- |
| Keyboards | Orbit 75 (blue, black, red), Ledger Full, Base Deck, Signal 75 (blue, white), Paper 75, Coda Full, Keyline Full, Vector 75, Margin 75 and Studio Deck (white, black). Show the key layout, dedicated arrows, number pad where present, and port or receiver evidence. Use a separate frame for lit legends only where supported. |
| Mice | Swift 60 (black, white), Desk Glide, Note Point, Left Arc, Aim 54 (white, red), Hush 70, Cut 96, Float 82, Sprint 48 and Frame 88 (black, white). Show handedness, side-button arrangement and cable or receiver on appropriate SKUs. Avoid trying to depict noise level or DPI. |
| Headphones | Classroom Talk, Transit 40, Campus Wire, Focus 32 (blue, white), Edit Monitor, Commuter Lite, Team USB, Quiet 55 (black, white), Talk Desk and Arena Air. Show on-ear or over-ear fit, the actual microphone arrangement and supported plug or receiver. |

**Placements.** Produce one master product view for every product and one for each additional visible colour before replacing default card, cart and Guide illustrations. Prepare ordered detail images for distinctive controls and included connectors. Caption shared views when a selected variant has no unique image.

**Rights.** All 30 records reference the repository-owned placeholder under `public/products/placeholder.svg` (rights reference `project-original-placeholder`). The category vectors are rendered from the existing Lucide icon dependency under its bundled license. They represent product families. Record approval, author, source, license and factual accuracy for every future render before adding its path to the publication allowlist. Individual renders and approved reference art are separate from this checkpoint.

## M6 · Reviewed additions, 13 December

Within the existing Guide dialog, show one glass review surface with the product and variant first. Show exact SKU, current stock, added units, unit price, resulting line quantity and total, and local expiry before Confirm addition and Cancel. The total includes matching units already in the cart. Keep controls keyboard accessible and announce status. Use the shared glow token, a restrained pointer press and the existing reduced-motion rules. While a decision is pending, prevent resubmission. An uncertain outcome offers Check original request with the same operation key. Only committed state updates the navbar. Leave the drawer closed until the shopper opens it. Direct commands skip the card. Support a fresh review after cancellation, changed terms or expiry. No change to dock composition, inspection or manual cart layout.

## M5 · Local Guide interaction, 13 December

Guide opens a native glass dialog from the existing dock. Explore stays available after dismissal. Show an invitation state before access, label local simulation throughout and keep the latest six exchanges only while the panel is mounted. Announce pending, result and failure states, allow Escape and restore focus. Reset clears search context. End session also terminates access. Product cards show the exact matching SKU, recorded facts, current price and any unmet preferences. Selecting a card dismisses Guide before inspection so the dialogs never compete. A reopened Guide can refine active filters without replaying chat text. The visual reference, dock layout, cart and manual product discovery remain unchanged. More elaborate chat visuals, figurine, voice and 3D stay deferred.

## Reference and approved direction

Use [the supplied reference](homepage-reference.webp) as the visual baseline. Preserve the dark futuristic palette, purple, blue and cyan neon edges, translucent layered glass, planetary lighting, gradients and realistic 3D product staging. Keep the original horizontal navbar, left hero copy and right showcase composition, the silver-haired humanoid guide with illuminated headset, and floating bottom search bar.

Allow manual hero switching and direct category navigation from tiles. Replace the Build Your Setup banner with Shop by Purpose. Move the permanent sidebar into an independent animated overlay while keeping bottom AI search persistent. Exclude the decorative glow toggle from production builds. Preserve reduced-motion and accessible controls.

A separate virtual PC building workspace belongs to a later release, entered by explicit AI request or an accepted suggestion. Reference content does not add V0.1 features. M2 leaves the homepage untouched.

## M3.1 · direction approved, refinements awaiting owner review

11 December 2026. Preserve the approved hero, palette, typography, strong glow and floating bar from eb8b8c2. Keep the asymmetric purpose grid. The owner requires five distinct images in a future asset pass, one each for Gaming, Coding, Studying, Productivity and Content creation. No asset replacement in this refinement. New review captures go under review/m3.1/refined.

The provisional NovaTech identity uses system typography with a skewed gradient display face. In src/app/globals.css the root tokens control navy, glass, neon rim and shadow, spacing, easing, header and dock. The environment, product illustrations and React controls are separate layers. The hero stacks on phones, categories scroll horizontally and the bottom entry uses two rows. CSS perspective and brief motion simulate depth. Reduced motion removes transforms and transitions. The development glow switch suppresses decorative CSS light, leaving focus, selected states and light embedded in artwork intact.

Header and dock persist across routes. Shared inputs support product-name substring and exact category navigation only. AI, Guide and microphone are disabled. The overlay mount is empty. Purpose links use the catalog's gaming, programming, study, office and content creation use cases. Content creation currently has no matches. Cards on the minimal results page are synthetic products. The hero and purpose illustrations are editorial scenes, not representations of available SKUs.

### Asset register and replacement brief

The owner WebP remains an untracked benchmark. No pixels from the page were embedded as controls. Built-in ImageGen created a new orbital environment and four-scene studio sheet using that reference. Local WebP exports are provisional project illustrations, pending owner review and rights clearance for publication. No downloaded third-party renders. Lucide icons use the installed package license. The M2 placeholder remains unchanged.

| File or missing asset | Placement and desired replacement |
| --- | --- |
| orbit.webp | Hero and gaming backdrop. Approve or replace with 2880×960 WebP, dark left field, crystalline edges and right-aligned cyan horizon. |
| show-0.webp | Gaming hero and purpose. 1600×1060 transparent WebP PC, screen, RGB peripherals and luminous podium. |
| show-1.webp | Productivity hero and purpose. Same size and format, laptop in three-quarter view with purple light. |
| show-2.webp | Audio hero, study and headphones. Same size and format, dark headset with cyan rim and isolated shadow. |
| show-3.webp | Accessories hero and creation. Same size and format, keyboard and mouse with separate neon reflections. |
| show-4.webp and show-5.webp | Temporary crops. Supply separate 800×540 transparent WebPs for mouse and keyboard without neighboring products. Supply a matching headset thumbnail. |
| Purpose photography | Five distinct 1200×720 WebPs for gaming desk, coding keyboard, study headset, office laptop and creator studio. Keep left text area clear. Existing scenes repeat until approved. |
| Logo and character | Final scalable SVG brand mark. Reserve the selected silver-haired figurine for a later approved overlay asset (transparent 1200×1600 WebP or source model). No substitute character. |

Review PNGs are local under review/m3.1. Use PW_VISUAL=1 and PW_CHANNEL=msedge with npm run test:e2e to refresh them against the development server. Unset PW_VISUAL for production tests. Full-page screenshots retain the fixed dock at its initial viewport position. Inspect scrolled.png for the lower composition.

## M3.2 · Discovery and inspection · 11 December 2026

The accepted M3.1 hero, purpose artwork and search controls anchor the storefront. Below the purpose grid, Featured Products uses a horizontally scrollable rail of six database-backed products. The footer links to Home, All products and Shop by Purpose. The rail and listing share one product card with a whole-card link, technical summary, stock status and exact INR formatting. Multiple qualifying options carry a “From” price. Until product photography is approved, each seeded placeholder uses a labeled Lucide category illustration. The artwork describes the category and stays neutral when a shopper changes colour.

The listing combines contextual titles, category shortcuts, removable filters and result counts. Desktop filters can collapse to give the grid more room. Mobile filters open in a native modal drawer. Keyword and deterministic purpose searches share this destination. An empty purpose such as Content creation has an explicit recovery link. The URL carries the current constraints, and switching category removes incompatible facet selections.

Inspecting a card opens a glass dialog over the browsing surface. A close control stays visible while the detail content scrolls. Overview and Specifications are always readable sections. Changing a variant updates the SKU, price, stock, applicable media, specifications and share URL. A direct visit uses the same detail content in the normal page layout. Browser history restores the browsing context. Native modal layering keeps the dock and future assistant mount behind inspection. Reduced-motion preferences bypass the scale transition.

The local review set lives in `review/m3.2/`. The desktop viewport is 1280 × 800 and the mobile viewport is 360 × 800. The full listing captures include the fixed dock in its viewport position. Product-specific photography, five distinct purpose images, advanced shared-layout motion and the owner-led search-bar refinement remain future asset and design work.

## M4 · Guest cart · 13 December 2026

**S1–S2, G1–G3.** The navbar cart opens a single right-hand glass drawer. On phones it fills the viewport. The list scrolls between the heading and the merchandise subtotal. Each row identifies the product, selected colour, SKU, current unit price, quantity and line total. The count includes retained lines. A changed price shows its earlier value, and warnings explain why an unavailable or excessive line contributes nothing to the subtotal. Stock corrections require an explicit action.

One matching SKU enables a compact add control. Multiple matches lead to inspection for selection. Changing the selected SKU resets quantity to one. Success feedback, the count and the subtotal follow the committed response. The native drawer blocks the underlying page and closes before navigating to product inspection. Escape cancels a clear confirmation first, then closes the drawer and restores focus. Continue shopping returns to the same browsing context. The cart uses the existing glow token, brief slide and count transitions, and reduced-motion settings.

**Q2–Q3.** The drawer explains the cookie, 30-day inactivity window, shared-device clearing and inventory policy. Reloads and ordinary browsing do not extend retention. If cookies are unavailable, browsing continues and the shopper sees a reconnect message. Unconfirmed writes expose a status check. Existing category illustrations serve as thumbnail fallbacks pending owner-approved media.

Local screenshots live in `review/m4/`. Each viewport has empty, populated, inspection, variants, quantity, unavailable, notification and error captures. The mobile viewport uses emulation. Advanced animation, dedicated product photography and immersive cart design remain deferred.
