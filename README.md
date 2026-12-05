# Terravyr

**Terravyr is a supplier evidence workspace for agri-food supply chains.**

[Open the app](https://terravyr-showcase.vercel.app) · [GitHub repository](https://github.com/lakhyach/terravyr) · [Deployment status](docs/deployment/VERCEL_RUNBOOK.md)

> **Deployment readiness:** the live domain now opens the application sign-in. Production account creation still depends on a reachable rate-limit store and a verified email sender. Terravyr is not a certified compliance service; customers must validate records and outputs before regulatory use.

## Portfolio preview

![Terravyr evidence review demo preview](docs/images/portfolio-preview.png)

*Preview from the portfolio demo using synthetic data; this is a prototype interface, not a certified compliance service.*

## What it explores

Terravyr includes supplier records, production plots, evidence documents, review workflows, risk/readiness views, reporting, and AI-assisted extraction.

The deployment uses the full application routes. Service health and configuration are tracked in the [deployment runbook](docs/deployment/VERCEL_RUNBOOK.md); code for a provider integration does not by itself mean that the provider is configured.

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

The Vercel domain now opens the application. Authenticated workflows still require a reachable Redis service and a verified email sender; the configured database currently has no user or workspace records. See the [deployment runbook](docs/deployment/VERCEL_RUNBOOK.md) for verified status and release gates.

## License

This repository is proprietary and all rights are reserved. Cloning the code does not grant permission to reuse or deploy it.
