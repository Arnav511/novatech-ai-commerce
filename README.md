# NovaTech — AI-First Electronics Shopping Platform

NovaTech is a conversational electronics shopping platform
that combines traditional e-commerce with an intelligent
shopping guide named Nova.

Built as a solo project for the Build with Codex Challenge.

## The Problem

Traditional e-commerce requires customers to understand
technical specifications, navigate filters and manually
compare products before making a purchase.

NovaTech explores a more natural shopping experience where
customers describe their needs, preferences and budget.

## Features

- Conversational product discovery
- Context-aware recommendations and comparisons
- Budget and preference refinement
- Technical explanations and product trade-offs
- Server-authorized cart operations
- Persistent guest shopping cart
- Variant-level pricing and inventory
- Search, autocomplete, filtering and sorting
- Wishlist and recently viewed products
- Responsive cinematic storefront
- Interactive offline Nova demonstration

## Technology Stack

- Next.js App Router
- React and TypeScript
- Tailwind CSS
- PostgreSQL 17
- Drizzle ORM
- Zod
- OpenAI Responses API integration
- Vitest, Playwright and axe
- GitHub Actions

## Catalog

The release contains 30 synthetic electronics products
and 39 independently identified product variants.

Categories include keyboards, mice and headphones.
Prices are expressed in Indian rupees (INR).

## Architecture

NovaTech uses a modular full-stack architecture.

The server owns catalog facts, prices, inventory,
recommendation eligibility and cart authorization.

The assistant cannot independently override purchase
authorization, pricing or inventory constraints.

Traditional shopping remains available when AI is disabled.

## Running the Project

Prerequisites:

- Node.js 22.18.0
- npm 11.13.0
- PostgreSQL 17
- PowerShell 7
- Git

See the following documents for installation, isolated
database preparation and startup instructions:

- [Integration and setup runbook](docs/frontend-backend-integration.md)
- [Repository instructions](AGENTS.md)

The local offline demonstration does not require an
OpenAI API key or paid inference.

## Demonstrating Nova

Launch the offline simulator using the instructions
in the integration runbook.

Suggested conversation:

1. Gaming mice up to 6000
2. I prefer lighter mice.
3. Is the expensive one worth it?
4. Show me something cheaper.

The simulator uses deterministic interpretation and
curated responses. It is not live model inference.

## Verification

The M10B.1 integration candidate recorded:

| Check | Result |
| --- | --- |
| Unit tests | 242/242 |
| PostgreSQL integration | 101/101 |
| Release tests | 7/7 |
| Conversation gate | 158/158 |
| Desktop and mobile browser tests | 60/60 |
| ESLint | Passed |
| TypeScript | Passed |
| Production build | Passed |

These are recorded integration results, not claims of
fresh-machine verification or live AI quality.

## Development Evidence

- [Product requirements](docs/product-requirements.md)
- [Requirements review](docs/requirements-review.md)
- [Technical planning](docs/technical-planning.md)
- [System design](docs/system-design.md)
- [Codex development log](docs/codex-log.md)
- [Integration report](docs/frontend-backend-integration.md)

The project preserves frontend and backend development
history, architectural decisions, debugging, testing
and integration evidence.

## Known Limitations

- This is a competition prototype.
- The product catalog is synthetic.
- Live AI and hosted Guide activation remain disabled.
- The offline simulator does not perform live inference.
- Visual integration refinements remain outstanding.
- Payments and commercial order fulfillment are outside scope.
- Full accessibility conformance has not been established.
- Fresh-machine release verification remains outstanding.

## Build with Codex

Codex assisted requirements analysis, technical planning,
architecture, implementation, debugging, testing,
frontend development and integration.

Manual release preparation and submission work are
performed separately by the project owner with ChatGPT
assistance.

## Competition Release

See [RELEASE.md](RELEASE.md) for the Docker-assisted
installation and launch procedure.

A separate clean-checkout installation, database setup,
catalog publication and production build passed on
29 December 2026.

The latest manual review identified an unresolved Nova
input-access defect. Earlier automated test results do
not establish that this manual interaction works.

Production dependency audit: zero reported vulnerabilities.
Full dependency audit: four moderate findings.
