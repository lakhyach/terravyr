# Terravyr

![Terravyr portfolio prototype dashboard](docs/images/screenshots/dashboard.svg)

**A portfolio-stage prototype exploring supplier traceability and evidence review workflows for agri-food supply chains.**

[Live portfolio preview](https://terravyr-showcase.vercel.app/demo) · [GitHub repository](https://github.com/lakhyach/terravyr) · [Validation plan](docs/venture/PILOT_PLAYBOOK.md) · [Deployment status](docs/deployment/VERCEL_RUNBOOK.md)

> **Prototype only.** The public preview is a read-only walkthrough with illustrative screens and synthetic examples. Terravyr has no production customer deployments or regulatory certifications. It is not a live compliance service and must not be used for compliance filings or sensitive data. Signup and authenticated workflows are not available to real users.

## What it explores

Terravyr brings together product concepts for supplier records, production plots, evidence documents, review workflows, risk/readiness views, and draft exports. It includes a 3D industrial twin and AI-assisted workflow code paths.

The purpose of the project is to show how these workflows could fit together and to support customer discovery. The product hypothesis and willingness to pay remain unvalidated; see the [pilot playbook](docs/venture/PILOT_PLAYBOOK.md). Integrations in the codebase are not evidence that a provider is connected or production-ready.

### Showcase screens

The [public walkthrough](https://terravyr-showcase.vercel.app/demo) and [`public/showcase`](public/showcase) folder contain static demo screens that can be reviewed without signing in. Other images and workflow notes are in [`docs/images`](docs/images).

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- PostgreSQL and Prisma
- Redis and BullMQ for queued work
- Playwright and Vitest
- Integration code paths for AI providers, S3-compatible storage, email, payments, and monitoring

## Run locally

The public pages can be explored without connecting external services. Authenticated workflows require local infrastructure and correctly configured environment values.

1. Install Node.js 20+ and Docker Compose.
2. Install packages and start disposable local services:

   ```bash
   npm install
   docker compose up -d postgres redis
   ```

3. Create `.env.local` from `.env.example`. Set `DATABASE_URL` to `postgresql://terravyr:terravyr@127.0.0.1:5432/terravyr?schema=public`, `REDIS_URL` to `redis://127.0.0.1:6379`, and replace the local secret placeholders with unique random values. Do not use production credentials here.
4. Generate the Prisma client, apply migrations to the local database, then start the app:

   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run dev
   ```

5. Open `http://localhost:3000`. Use synthetic or redacted data only.

The E2E suite has its own loopback-only environment: copy `.env.e2e.example` to `.env.e2e.local`, start the local services, and run `npm run test:e2e`. Never point it at hosted services or a database with user data.

## Checks

```bash
npm run lint
npm run test:unit
npm run build
npm run security:secrets
```

## Deployment status

A public Vercel portfolio preview is live. The production database migration history is unresolved; Redis, background workers, email, billing, and end-to-end production checks also need to be completed before real users can use authenticated workflows. See the [deployment runbook](docs/deployment/VERCEL_RUNBOOK.md) for verified status and release gates.

## License

This repository is proprietary and all rights are reserved. It is provided for portfolio review; cloning the code does not grant permission to reuse or deploy it.
