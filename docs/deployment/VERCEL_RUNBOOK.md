# Terravyr Vercel deployment runbook

**Last checked:** 4 December 2026. This is an operational snapshot, not a claim that production is live.

## Vercel project

- Project: `terravyr`; framework: Next.js; Node.js: 24.x; serverless function region: Mumbai (`bom1`).
- Public alias `terravyr.vercel.app` is assigned and verified; no deployment exists yet.
- Vercel Authentication/SSO protection is disabled so a future public portfolio deployment can be viewed without a Vercel account.
- The local ignored `.vercel/project.json` links this workspace to the project.
- The Vercel/GitHub integration cannot see the configured remote `marketvault01-prog/Terravyr`. No source deployment or automatic Git deploy is configured.

## Environment already configured

Encrypted Vercel Production variables are present for the app URL, fresh independent `AUTH_SECRET`, `SECRET_VAULT_KEY`, and `CRON_SECRET`, Groq/model selection, S3-compatible evidence storage, Sentry, and PostHog. The three generated secrets are also in the ignored local `.env.production`; do not copy them into source control or paste them into chat.

The integration probe accepted the configured Groq models, S3 bucket, Sentry event, and PostHog event. These probes do not prove the complete app is healthy.

## Do not deploy against the current database yet

The local production database connection is reachable and has the seven core tables, but Prisma reports **all 15 repository migrations as unapplied**. The initial migration creates types and tables without `IF NOT EXISTS`; running `prisma migrate deploy` against this database could fail part-way or leave schema history inconsistent. It is not configured on Vercel. Provision a dedicated database or carefully reconcile and baseline this one after a schema/data backup and review.

Supabase could not create a new free project because the organization already has its two-project limit. The existing Supabase projects belong to other apps and must not be reused. Render’s visible free database and Redis also belong to another app and are temporary; do not attach Terravyr to them.

## Remaining release blockers

1. **Database and migration history:** choose a dedicated Postgres service, verify region/connection pooling, create a backup plan, then migrate and confirm schema before adding `DATABASE_URL` to Vercel.
2. **Redis and worker:** the current Redis endpoint fails its read/write probe. Provision a dedicated Redis-compatible service and run `npm run worker:ai` on a persistent host. A Vercel function deployment does not host the BullMQ worker.
3. **Cron:** configure a scheduled caller for protected `/api/cron/*` routes and the operational jobs in `render.yaml`.
4. **Payments:** the configured Stripe key was rejected; Razorpay’s starter plan returned 404; PayPal plan validation returned 400. Do not enable checkout until one selected provider’s live credentials, plans, and webhook verification pass.
5. **Email/domain:** SendGrid account access works, but `terravyr.com` has SPF without DMARC and no authenticated sending domain was verified. The domain currently resolves to a parking address; configure DNS access before using it as the app or sender domain.
6. **Application URL:** `terravyr.com/api/health` returned HTTP 436. Vercel Production now points at `https://terravyr.vercel.app`, but it cannot be health-checked until a deployment exists.
7. **Git source:** connect a repository that includes the intended current code, or use a reviewed local Vercel CLI deployment after the backend gates pass. The workspace currently contains uncommitted changes and the GitHub integration cannot access its configured remote.
8. **Final verification:** run the isolated authenticated E2E suite against dedicated Postgres/Redis, verify signup/email/reset, supplier onboarding, uploads, exports, billing/webhooks, background retries, access isolation, and backup restore. Docker/loopback services were unavailable for the previous E2E attempt.

## Portfolio showcase scope

Public pages now label the product as a prototype, use illustrative screens and scenarios, and do not collect demo/contact/signup information. The local build and public-page browser checks pass. This does **not** mean a Vercel deployment exists: the Git integration still cannot access the repository, the domain is parked, and the production backend is not configured. Do not point real users at authenticated product/API workflows until the release blockers above are resolved. Paid service provisioning remains paused until the owner sets a monthly spend limit.

## Build and migration sequence

1. Provision isolated Postgres, Redis, object storage, email, payment, monitoring, worker, and cron services; add only verified credentials to the hosting secret store.
2. Validate production configuration with `npm run env:validate:production` and test connections with `npm run infra:check:production`.
3. On the new, empty application database, run `npm run prisma:deploy` once before the web release. Never run it against the existing database described above without a reviewed baseline plan and backup.
4. Connect the repository to Vercel and deploy a Preview build. Run E2E checks against isolated services.
5. Deploy to Production only after those checks pass; verify `/api/health`, authentication, uploads, provider webhooks, queues, cron jobs, and restore procedure.

For a commercial service, Vercel lists Hobby as personal/non-commercial and Pro at $20/month before usage/tax. [Vercel pricing](https://vercel.com/pricing). Supabase Pro starts at $25/month, while this organization is at its free-project cap; a new project may add compute charges. [Supabase pricing](https://supabase.com/pricing). Set a spend cap before provisioning paid services.
