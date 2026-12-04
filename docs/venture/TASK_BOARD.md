# Validation and launch board

## Gate 0 — deployment foundation

- [x] Build, lint, unit suite, environment schema, and browser layouts checked in the existing audit.
- [x] Create Terravyr Vercel project; set Node 24 and Mumbai runtime region; remove inherited SSO protection.
- [x] Generate separate production auth, vault, and cron secrets; store only in ignored local env and encrypted Vercel Production variables.
- [x] Remove root `.env*` copies from Next standalone output after builds.
- [ ] Connect the actual GitHub repository to Vercel; current GitHub integration cannot see the configured remote owner.
- [x] Verify existing production integrations: Groq, S3, Sentry, and PostHog pass their focused probes.
- [ ] Select and provision dedicated Postgres, Redis, worker, and cron services within an approved monthly budget; never reuse another app’s resources.
- [ ] Reconcile the existing Neon database’s 15 unapplied Prisma migrations or provision an isolated database; validate schema before deploy.
- [ ] Fix the production email domain’s DMARC/DKIM setup and select one working payment provider; validate real webhook flows.
- [ ] Add/verify the public domain and set its URL; validate health and connectivity.
- [ ] Run authenticated E2E flows and backup/restore against isolated production-like infrastructure.

## Portfolio showcase readiness

- [x] Remove fictional customer quotes, customer case-study framing, unsupported GA/uptime claims, and fictitious job listings.
- [x] Label illustrative pricing, workflow scenarios, screenshots, and roadmap items as hypotheses or prototype content.
- [x] Replace demo/contact/support data-collection forms with static prototype guidance; disable visible signup and sign-in forms until operational controls are ready.
- [x] Add a static walkthrough with labeled product screens and synthetic-data warnings.
- [x] Add an interview and pilot playbook with explicit customer-validation gates.
- [x] Re-run lint, production build, and local browser checks for key public pages.
- [ ] Publish a reviewed Vercel deployment after source access and backend/data decisions are resolved.

## Gate 1 — paid problem validation

- [ ] Interview 15–20 EUDR buyers in one commodity corridor.
- [ ] Observe supplier-data collection using real, permissioned sample records after legal, privacy, and security prerequisites are complete.
- [ ] Secure three paid design partners and define success metrics before onboarding.
- [ ] Measure supplier completion, time-to-review, reviewer effort, repeat use, and renewal intent.

## Gate 2 — commercial readiness

- [ ] Prove at least two pilot renewals or equivalent purchase commitments.
- [ ] Measure support, AI, storage, data licensing, payment, and hosting costs per account.
- [ ] Review privacy, DPA, retention/deletion, security incident, and service terms with qualified advisers.
- [ ] Publish a truthful case study only with customer permission and measured outcomes.
