# Owner direction · 10 December 2026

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
