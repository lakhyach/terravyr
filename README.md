# Terravyr

Terravyr is an early-stage supplier evidence workspace for agri-food supply chains. It brings supplier records, plot data, evidence documents, review tasks, AI-assisted extraction, and report workflows into one workspace.

[Open the live app](https://terravyr-showcase.vercel.app) · [GitHub repository](https://github.com/lakhyach/terravyr) · [Contact](mailto:lakhya.support@gmail.com)

The live domain serves the original application. The root opens sign-in; `/demo` is retired and redirects into the app. The production health endpoint is [terravyr-showcase.vercel.app/api/health](https://terravyr-showcase.vercel.app/api/health).

## Screens from the app

These are real captures of the current app, taken at desktop size in an isolated local E2E workspace populated with synthetic records. They are not customer data or claims of customer use.

| Workspace dashboard | Supplier records |
| --- | --- |
| ![Terravyr workspace dashboard](docs/images/screenshots/dashboard.png) | ![Terravyr supplier records](docs/images/screenshots/suppliers.png) |

| Evidence review | AI operations |
| --- | --- |
| ![Terravyr evidence workflow](docs/images/screenshots/evidence.png) | ![Terravyr AI operations](docs/images/screenshots/ai-operations.png) |

| Reports |
| --- |
| ![Terravyr report workflow](docs/images/screenshots/reports.png) |

## What is implemented

- Workspace sign-in, account creation, and tenant-scoped supplier and plot records.
- Evidence uploads, document review, and AI-assisted extraction with human review.
- Risk and readiness views, audit history, report generation, and exports.
- Workspace roles, account security, API tokens, and signed webhook flows.
- PostgreSQL persistence with Prisma migrations and server-side rate limits.

## Production service status

The current Vercel deployment reports the application, PostgreSQL database and migrations, Groq, object storage, SendGrid email, and observability as healthy. Redis is optional; the deployment uses PostgreSQL-backed rate limiting and AI job records. Paid checkout is intentionally disabled until valid payment plans and provider webhooks are configured.

Terravyr is not a certified compliance service. Privacy and terms pages remain drafts. Testers should use synthetic or redacted information; do not upload personal, supplier-confidential, or commercially sensitive data. Validate all records and generated outputs before any regulatory or business use.

## Tech stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- PostgreSQL, Prisma, and managed object storage
- Groq for AI-assisted extraction
- SendGrid for transactional email
- Playwright for browser flows and Vitest for unit tests
- Sentry and PostHog integration for error and product observability

## Run locally

Requirements: Node.js 20.9 or newer and Docker Desktop with Compose.

1. Install dependencies and start local PostgreSQL and Redis:

   ```bash
   npm install
   docker compose up -d postgres redis
   ```

2. Copy `.env.example` to `.env.local`. Use the local database values from the example and replace development secrets with unique values. Never copy production credentials into a local environment.

3. Generate the Prisma client, apply local migrations, and start Next.js:

   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). Use synthetic or redacted data only.

## Verify changes

The browser suite uses its own loopback-only environment and isolated PostgreSQL database. Copy `.env.e2e.example` to `.env.e2e.local`, start the local PostgreSQL service, then run:

```bash
npm run lint
npm run test:unit
npm run build
npm run test:e2e:ci
npm run security:secrets
```

The E2E runner validates that its database and app URLs point to localhost before running, and seeds synthetic workspaces used by authenticated workflow tests. It never targets the hosted site. Do not use `.env.production` for local testing. Production verification was read-only: it did not create test accounts or write sample records to your live database.

## Current limits

- Paid plans and checkout are unavailable.
- Privacy, terms, and DPA content need review before a commercial launch.
- Backup/restore drills, scheduled production jobs, and SendGrid event-webhook signature verification still need operational verification.
- Product workflows and sample records are not evidence of customer adoption or regulatory acceptance.

## Repository and support

The repository is public for project review. All rights are reserved; public visibility does not grant permission to reuse or deploy the source.

Mailing address: Dibrugarh, Assam, India<br>
Support: [lakhya.support@gmail.com](mailto:lakhya.support@gmail.com)
