# Terravyr Vercel deployment runbook

**Last checked:** 4 December 2026. This records the public showcase state and the remaining gates for an operational service.

## Portfolio showcase

- GitHub source: [lakhyach/terravyr](https://github.com/lakhyach/terravyr), connected to Vercel production branch `main`.
- Vercel project: `terravyr-showcase` (`prj_Tf7i45opTkvqjgFzyVmCsoeb9kWJ`), public alias: [terravyr-showcase.vercel.app](https://terravyr-showcase.vercel.app).
- The project builds with Prisma client generation enabled. Commit `4462cd6` completed with status `READY`; `/`, `/demo`, and `/cookies` returned HTTP 200, with the root resolving to the walkthrough. The shared page metadata uses the Vercel preview domain.
- The portfolio scope is a read-only prototype walkthrough. Screens and records are illustrative; no signup, live customer data, regulatory filing, or operational workflow is offered.
- `NEXT_PUBLIC_SITE_URL` sets canonical and social metadata. It defaults to `https://terravyr-showcase.vercel.app`; local development can set it to `http://localhost:3000`.
- Optional analytics are disabled by default. Keep `NEXT_PUBLIC_ANALYTICS_ENABLED=false` on the portfolio deployment; enabling it requires a configured analytics/data destination and corresponding notice.

## Real-user service readiness

The public showcase does not have production backend services configured. Do not enable authenticated workflows until the following are completed:

1. **Database and migration history:** Provision a dedicated Postgres database, backup it, resolve the migration baseline, apply migrations, and verify the final schema. Do not run migrations against the existing database with unresolved migration history.
2. **Redis and worker:** Provision a dedicated Redis-compatible service, pass read/write checks, and run the persistent BullMQ worker outside Vercel functions.
3. **Cron:** Configure a scheduled caller for protected `/api/cron/*` routes and verify job retries and authorization.
4. **Payments:** Choose one provider and configure verified live credentials, plans, and signed webhook handling. Existing provider probes failed; checkout must stay disabled.
5. **Email and domain:** Verify the sending domain, SPF, DKIM and DMARC. The `terravyr.com` domain is parked and must not be used as the production app or sender domain.
6. **Security and user flows:** Run the isolated end-to-end suite against dedicated services and verify signup, email verification/reset, tenant isolation, uploads, exports, webhooks, queues, backups, and restore.
7. **Release checks:** Add only verified secrets to the hosting secret store, then repeat environment validation, integration probes, smoke checks, and deployment review.

The current Vercel showcase intentionally has no database, Redis, payment, or email secrets. The organization’s free Supabase project limit was reached; other apps’ existing resources must not be reused. Paid service provisioning remains paused until a monthly spend limit is set.

## Build behavior

`npm run build` runs `prisma generate` before the production Next.js build. `package.json` pins install-script approvals to the reviewed Prisma engine and CLI versions; optional dependency install scripts remain blocked. Keep approvals version-pinned and review them when Prisma is upgraded.

## Commercial readiness

Vercel Hobby is being used for this personal portfolio preview. Review current provider plan terms and costs before commercial launch or any paid infrastructure provisioning.
