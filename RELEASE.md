# NovaTech — Competition Release

## Requirements

- Windows with PowerShell 7
- Git
- Node.js 22.18.0
- npm 11.13.0
- Docker Desktop running
- Internet access for initial dependency installation

No OpenAI API key, paid AI usage, Neon account or Vercel
account is required.

## Installation

Extract the release source or clone the repository.
Open PowerShell in the project root.

Use a fresh checkout and ensure ports 55481, 3410 and
3210 are available.

Run:

    pwsh -NoProfile -File release/setup.ps1

The setup creates an isolated PostgreSQL 17 container,
generates local credentials, installs locked dependencies,
applies migrations, publishes the 30-product catalog
and builds the application.

Do not run setup over an existing installation.

## Launch the storefront

    pwsh -NoProfile -File release/start.ps1

Open http://127.0.0.1:3410

## Offline Nova demonstration

With the database container running, open a second
PowerShell terminal in the project root:

    pwsh -NoProfile -File release/demo.ps1

Use the browser opened by Playwright.

This is an experimental deterministic simulator,
not live OpenAI inference.

The final manual review identified a Nova input-access
defect. The simulator may open without allowing normal
conversation interaction. This remains unresolved.

## Stop the application

Press Ctrl+C in the running application terminals.

To stop the dedicated database without deleting its data:

    docker stop novatech-release

## Verification and limitations

A separate clean checkout of integration commit cfe8bda
successfully completed dependency installation, isolated
PostgreSQL initialization, database migrations, catalog
publication and production build on 29 December 2026.

The production dependency audit reported zero vulnerabilities.
The full dependency audit reported four moderate findings.

The automated release wrappers consolidate the manually
verified commands but require separate end-to-end verification.

Live AI remains disabled. Visual integration defects and
the Nova interaction issue are deferred.

The catalog is synthetic. Payments and commercial order
fulfillment are outside the project scope.

See docs/frontend-backend-integration.md for the detailed
integration runbook and historical verification results.
