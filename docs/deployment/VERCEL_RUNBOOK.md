# Terravyr deployment runbook

**Last verified:** 5 December 2026<br>
**Production URL:** [https://terravyr-showcase.vercel.app](https://terravyr-showcase.vercel.app)<br>
**GitHub source:** [lakhyach/terravyr](https://github.com/lakhyach/terravyr), production branch `main`<br>
**Vercel project:** `terravyr-showcase`

## Live deployment

- The production Vercel project is connected to the GitHub repository and deploys from `main`.
- The root opens the original application sign-in page. `/demo` is retired and redirects into the app; it no longer serves the portfolio demo.
- A production build from the current app commit completed with Vercel state `READY`.
- A read-only browser crawl checked 30 public routes and 26 protected routes. Public routes loaded; protected routes redirected anonymous visitors to sign-in; no uncaught browser page errors were found.
- The maintained local E2E suite passed 84 desktop/mobile checks against isolated PostgreSQL with synthetic accounts. It covers signup/sign-in, navigation, health, SEO, and plan entitlements; it does not write to production.
- A two-session desktop/mobile customer workflow confirms a created supplier reaches the second session over SSE and its dashboard KPI updates in place without a page reload.
- `/api/health` returned HTTP 200. The application, PostgreSQL, migrations, Groq, object storage, SendGrid email, and observability checks were healthy.

## Configured services and limits

| Area | Current production state |
| --- | --- |
| Database | Managed PostgreSQL is connected and migration tables are present. |
| Rate limits and AI jobs | Redis is optional and disabled. PostgreSQL-backed fallbacks are active. |
| AI | Groq is configured and health-checked. |
| Evidence storage | S3-compatible object storage is configured and health-checked. |
| Email | SendGrid API is configured; the single sender `lakhya.support@gmail.com` is verified. |
| Monitoring | Sentry and PostHog configuration is present and health-checked. |
| Billing | Checkout is intentionally disabled until live plans, credentials, and provider webhooks are verified. |
| Email event callbacks | SendGrid event-webhook signature verification is not enabled until `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY` is configured. |

Health checks do not prove successful delivery to every recipient, restore from backup, or scheduled job execution. Verify those operational paths before a commercial launch.

The production browser crawl is anonymous and read-only. Authenticated cross-session workflows run only against disposable local E2E databases with synthetic records.

## Tester guidance

- Create an account through the live sign-up flow and test with synthetic or redacted information only.
- Account and workspace routes require sign-in. Anonymous requests should redirect to `/signin`.
- Do not use sample records, readiness scores, or generated reports as customer evidence or regulatory submissions.
- The product is an early-stage workspace, not a certified compliance service. Privacy and terms pages are drafts and need review before processing real personal or supplier-confidential data.

## Deployment workflow

1. Keep `.env*` production files, credentials, and user data out of Git. Store production values in Vercel environment variables.
2. Run lint, unit tests, build, isolated browser tests, and the secret scanner locally or in CI.
3. Push a reviewed commit to `main`; Vercel builds the Git revision and aliases a successful production deployment to `terravyr-showcase.vercel.app`.
4. Confirm the deployment state is `READY`, check the root and `/api/health`, and inspect the public and protected route entry behavior.
5. Review Vercel logs and the service-specific health results after changes to configuration or providers.

## Local checks

```bash
npm run lint
npm run test:unit
npm run build
npm run test:e2e:ci
npm run env:validate:production
npm run security:secrets
```

The E2E runner only permits loopback service URLs and uses an isolated local database. Never point it at production.

## Remaining launch gates

- Configure and verify live plans, pricing, and signed webhooks before enabling checkout.
- Configure the SendGrid event-webhook public key if delivery/bounce event processing is enabled.
- Verify scheduled jobs and backup/restore drills with an operational runbook and alert ownership.
- Complete privacy, terms, DPA, retention, and deletion review before using live personal or commercially sensitive records.
- Validate the product with design partners; there is no verified customer adoption or regulatory acceptance represented here.
