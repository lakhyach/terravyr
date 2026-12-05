# DNS, Email & Deployment Checklist

Operational runbook for taking Terravyr to a production domain and first
customer onboarding. Every item below maps to a real mechanism already present
in this repository (env validation, health endpoint, cron jobs, webhook
verification). No values are prescribed — fill them in from your own provider
accounts.

> Validate the environment before every deploy:
> `npm run env:validate:production` and `npm run infra:check:production`.

---

## 1. DNS & TLS

- [ ] Point the apex/subdomain (e.g. `app.example.com`) at the host
      (Render / Vercel / your Docker host).
- [ ] Issue and verify TLS. Render and Vercel provision certificates
      automatically; for self-hosted Docker, terminate TLS at your load
      balancer/reverse proxy.
- [ ] Set `APP_URL` and `NEXT_PUBLIC_APP_URL` to the **same HTTPS origin**.
      `scripts/validate-env.mjs` rejects mismatched origins, non-HTTPS, and
      `localhost` in the `production` profile.
- [ ] Confirm `Strict-Transport-Security` is served (set globally in
      `next.config.ts`).

## 2. Email (SendGrid)

**Current deployment:** the SendGrid API is configured and the single sender
`lakhya.support@gmail.com` has been verified. The live health endpoint reports
email as healthy. This verifies configuration, not inbox placement or delivery
to every recipient. Terravyr does not currently send from an authenticated
custom domain.

For a future custom-domain sender:

- [ ] Authenticate the sending domain in SendGrid (SPF + DKIM records; publish
      DMARC policy after validating the sending setup).
- [ ] Set `SMTP_FROM` to the verified custom-domain address.
- [ ] Set `SENDGRID_API_KEY` in Vercel (format `SG.<...>.<...>`; never commit it).
- [ ] Optional: `SMTP_REPLY_TO`, `SENDGRID_DOMAIN_ID`.
- [ ] Configure the SendGrid Event Webhook to
      `https://<APP_URL>/api/webhooks/sendgrid` and set
      `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY` for signature verification
      (`SENDGRID_EVENT_WEBHOOK_TOLERANCE_SECONDS` defaults to 300).
- [ ] The current project has no SendGrid event-webhook public key configured;
      signature validation is a remaining operational task if event callbacks
      are enabled.
- [ ] Send a test of each customer email (welcome, verification, password
      reset, invitation, billing status) and confirm links resolve to the
      production origin.

## 3. Environment & secrets

- [ ] Populate all keys from `.env.production.example`. Required production keys
      are enumerated in `scripts/validate-env.mjs`.
- [ ] `AUTH_SECRET` and `SECRET_VAULT_KEY` must be distinct, ≥32 chars, high
      entropy (the validator enforces this).
- [ ] Provide live-mode keys: Stripe (`sk_live_…`, `pk_live_…`),
      Razorpay (`rzp_live_…`), PayPal (`PAYPAL_ENV=live`).
- [ ] Store all secrets in the platform secret manager (`sync: false` in
      `render.yaml`) — never commit them.

## 4. Database & migrations

- [ ] Provision managed PostgreSQL with TLS (`sslmode=require`) and connection
      pooling.
- [ ] Run migrations on deploy: `npm run prisma:deploy` (already wired into the
      Render start command).
- [ ] `/api/health` verifies connectivity and that the 7 core tables exist.

## 5. Backups & recovery

- [ ] Daily backup cron runs `npm run backup:postgres`
      (`scripts/tasks/postgres-backup.ts`): `pg_dump` (custom format) →
      SHA-256 checksum → S3/R2 upload with retention metadata
      (`BACKUP_RETENTION_DAYS`, default 30).
- [ ] Periodically run the restore drill `npm run restore:postgres:check`
      (`scripts/tasks/postgres-restore-check.ts`): restores the latest backup
      into an **isolated** `RESTORE_DATABASE_URL` and verifies the 7 core
      tables. The drill refuses to target the live database.
- [ ] Confirm object storage (S3/R2) has its own provider-side durability /
      lifecycle policy for evidence files.

## 6. Monitoring & alerting

- [ ] `SENTRY_DSN` set — error tracking initialises in `instrumentation.ts`.
- [ ] Health monitor cron runs `npm run monitor:production` every 5 minutes;
      it polls `/api/health` and emails `ALERT_EMAIL` on failure.
- [ ] `POSTHOG_API_KEY` / `POSTHOG_HOST` set for product analytics.
- [ ] Configure the host's own uptime check against `/api/health`
      (`healthCheckPath` is already set in `render.yaml`).

## 7. Payments

- [ ] Register each provider webhook against the production origin:
  - Stripe → `/api/webhooks/stripe` (`STRIPE_WEBHOOK_SECRET`)
  - Razorpay → `/api/webhooks/razorpay` (`RAZORPAY_WEBHOOK_SECRET`)
  - PayPal → `/api/webhooks/paypal` (`PAYPAL_WEBHOOK_ID`)
- [ ] Webhook handlers verify signatures and de-duplicate by event id.
- [ ] Failed deliveries are retried by the cron `npm run cron:webhook-retry`
      (every 10 minutes).
- [ ] Create live Stripe prices / Razorpay plans / PayPal plans and set the
      corresponding `*_PRICE_*` / `*_PLAN_*` env vars.

## 8. Background workers & cron

- [ ] AI worker process running (`npm run worker:ai`) with `REDIS_URL`.
- [ ] Cron jobs scheduled (see `render.yaml`): webhook retry, production
      monitor, postgres backup, dunning sweep.

## 9. Legal, support & status

- [ ] Privacy, Terms, and DPA pages are present (`/privacy`, `/terms`, `/dpa`)
      — confirm legal content has been reviewed by counsel before launch.
- [ ] Support routing is live (`/help` and `/contact` create tracked requests).
- [ ] Publish an external status page and incident contact channel.

## 10. Pre-launch smoke test

- [ ] `npm run build` succeeds; `npm run env:validate:production` passes.
- [ ] `/api/health` returns `200 {"ok":true}` against production.
- [ ] Sign-up → onboarding → dashboard completes on the live domain.
- [ ] A test checkout produces a webhook event and a subscription record.
- [ ] A test customer email is received with correct branding and links.
