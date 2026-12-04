<div align="center">

<!-- HERO BANNER -->
<a href="#what-is-terravyr">
  <img src="docs/images/terravyr-hero-banner.svg" alt="Terravyr — Evidence Infrastructure for Regenerative Trade" width="100%" />
</a>

<br /><br />

<h1>Terravyr</h1>

<p align="center">
  <strong>Portfolio prototype for supplier traceability and evidence review workflows.</strong>
</p>

<p align="center">
  <a href="#what-is-terravyr">Project overview</a>
  &nbsp;·&nbsp;
  <a href="docs/venture/PILOT_PLAYBOOK.md">Validation plan</a>
  &nbsp;·&nbsp;
  <a href="docs/deployment/VERCEL_RUNBOOK.md">Deployment runbook</a>
</p>

<br />

<!-- BADGES -->
<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-6.x-3178c6?logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/E2E-Playwright-2EAD33?logo=playwright&logoColor=white" alt="Playwright" />
  <br />
  <img src="https://img.shields.io/badge/Stage-Portfolio_Prototype-0f4c25?style=flat" alt="Portfolio prototype" />
  <img src="https://img.shields.io/badge/License-Proprietary-6b7280?style=flat" alt="License" />
</p>

<br />

<!-- DASHBOARD SCREENSHOT -->
  <a href="#showcase-screens">
  <img src="docs/images/screenshots/dashboard.svg" alt="Illustrative Terravyr prototype dashboard screen" width="100%" style="border-radius:12px" />
</a>

<br /><br />

</div>

---

<a id="what-is-terravyr"></a>

## What is Terravyr?

Terravyr is a portfolio-stage prototype exploring supplier traceability and evidence review workflows for agri-food supply chains.

It demonstrates product concepts for supplier records, plot details, evidence documents, AI-assisted extraction, review, and draft exports.

> **Portfolio prototype:** Screenshots and seeded workspace records are illustrative. Terravyr has no customer deployments or regulatory certifications represented here, is not a live production service, and must not be used for live compliance submissions or sensitive data.

---

## Problem Hypothesis

| Workflow area | Common friction to investigate | Product concept |
|---|---|---|
| **Supplier evidence** | Data may arrive in different formats | Prototype record and document workflow |
| **Plot registers** | Plot details can be hard to keep connected | Geolocation fields and review concepts |
| **Due diligence** | Evidence collection and review can involve repeat work | Draft exports and readiness concepts |
| **Buyer reporting** | Requests can differ between buyers | Report layout and export concepts |
| **Team governance** | Review ownership needs to be explicit | Workspace roles and activity history concepts |
| **Billing & scale** | Commercial model remains unvalidated | Pricing hypotheses; checkout unavailable |

---

## Product Concepts in the Codebase

<table>
<tr>
<td width="50%">

### 🌿 Evidence Infrastructure
- Upload and structure supplier evidence documents
- AI-powered field extraction with confidence scoring
- Semantic search across the evidence vault
- Provider failover (OpenAI → Groq)
- Async AI queue with BullMQ
- Evidence versioning and review workflows

</td>
<td width="50%">

### 📍 Geolocation & Risk
- Plot register with GPS coordinates
- Deforestation risk scoring per plot
- Hectare tracking and crop mapping
- Evidence status per plot boundary
- Risk heatmap across supply corridor
- EUDR-aligned assessment framework

</td>
</tr>
<tr>
<td width="50%">

### 📋 Compliance Reporting
- Branded PDF audit packs with cover page
- EUDR due diligence statement generation
- Compliance score with recommendations
- Executive summary for management
- Digital verification hash and document ID
- Supplier summary and evidence index

</td>
<td width="50%">

### 🏢 Enterprise Operations
- Multi-seat workspace with RBAC
- Owner / Admin / Analyst / Viewer roles
- Supplier portal for direct evidence upload
- API tokens and signed webhooks
- SSO configuration panel
- Full activity log and audit trail

</td>
</tr>
<tr>
<td width="50%">

### 💳 Commercial Rails
- Stripe, Razorpay, and PayPal subscriptions
- Usage metering and entitlement enforcement
- Plan limit warnings and upgrade prompts
- Monthly and annual billing
- Invoice access via billing portal
- Dunning and subscription lifecycle management

</td>
<td width="50%">

### 🔧 Developer Platform
- Scoped API tokens
- Webhook endpoint registration
- HMAC-signed event payloads
- Developer console in-app
- API reference documentation
- OpenAPI-compatible route structure

</td>
</tr>
</table>

---

## Architecture

<p align="center">
  <img src="docs/images/terravyr-architecture.svg" alt="Terravyr Platform Architecture" width="100%" />
</p>

---

## Compliance Workflow

<p align="center">
  <img src="docs/images/terravyr-compliance-workflow.svg" alt="Terravyr EUDR Compliance Workflow" width="100%" />
</p>

---

## Tech Stack

| Category | Technology |
|---|---|
| **Framework** | Next.js 16 App Router, React 19, TypeScript 6 |
| **Styling** | Tailwind CSS 4, Framer Motion, Three.js, OGL |
| **Database** | PostgreSQL 16, Prisma 7, connection pooling |
| **Cache / Queue** | Redis 7, BullMQ async job processing |
| **AI** | OpenAI GPT-4o, Groq Llama (failover), Embeddings |
| **Storage** | AWS S3 / Cloudflare R2 (presigned uploads) |
| **Email** | SendGrid, SMTP fallback |
| **Billing** | Stripe, Razorpay, PayPal |
| **Auth** | JWT sessions, bcrypt, rate limiting |
| **Testing** | Playwright E2E, Vitest unit tests |
| **Observability** | Sentry error tracking, PostHog analytics |
| **Deployment** | Vercel, Render, Docker, Netlify |

---

## Product Screenshots

<table>
<tr>
<td width="50%">

### Workspace Dashboard
Supplier readiness scores, plot risk heatmap, AI extraction queue, and one-click audit pack generation.

<a href="docs/images/screenshots/dashboard.svg">
  <img src="docs/images/screenshots/dashboard.svg" alt="Terravyr workspace dashboard" width="100%" />
</a>

</td>
<td width="50%">

### Supplier Management
47-supplier workspace with readiness tracking, at-risk flags, portal link generation, and portfolio overview.

<a href="docs/images/screenshots/supplier-workflow.svg">
  <img src="docs/images/screenshots/supplier-workflow.svg" alt="Terravyr supplier management" width="100%" />
</a>

</td>
</tr>
<tr>
<td width="50%">

### Evidence Vault
AI-extracted document fields, semantic search, expiry tracking, and confidence-scored verification.

<a href="docs/images/screenshots/evidence-workflow.svg">
  <img src="docs/images/screenshots/evidence-workflow.svg" alt="Terravyr evidence vault" width="100%" />
</a>

</td>
<td width="50%">

### Compliance Reports
EUDR readiness scoring, audit pack builder with configurable sections, PDF preview, and export history.

<a href="docs/images/screenshots/compliance-workflow.svg">
  <img src="docs/images/screenshots/compliance-workflow.svg" alt="Terravyr compliance reports" width="100%" />
</a>

</td>
</tr>
<tr>
<td width="50%">

### Billing & Subscription
Plan comparison, usage metering per dimension, invoice history, and multi-provider payment methods.

<a href="docs/images/screenshots/billing.svg">
  <img src="docs/images/screenshots/billing.svg" alt="Terravyr billing" width="100%" />
</a>

</td>
<td width="50%">

### Export & Report Generation
Audit pack builder, PDF preview panel, XLSX/CSV exports, and export history with download links.

<a href="docs/images/screenshots/export-reports.svg">
  <img src="docs/images/screenshots/export-reports.svg" alt="Terravyr export and reports" width="100%" />
</a>

</td>
</tr>
</table>

---

## Intended Users

Terravyr is a portfolio-stage prototype. The groups below are target personas, not customers. Screenshots and seeded records are illustrative and do not demonstrate live deployments, measured outcomes, or regulatory acceptance.

### Export Teams & Processors

- Explore supplier and plot records in one workspace
- Generate prototype evidence exports for review
- Track evidence completeness before the buyer asks
- Send branded compliance reports directly to buyers

### Sustainability & Compliance Teams

- Plot register with GPS coordinates and hectare tracking
- Per-plot deforestation risk scoring (Low / Medium / High)
- EUDR due diligence statement generation
- Full audit trail for internal governance and external audits

### Buyers & Procurement Teams

- Request structured supplier proof via portal links
- Review evidence completeness and provenance fields
- Review evidence completeness before onboarding
- Track readiness scores across your supply base

### Audit & Assurance Reviewers

- Timestamped evidence with upload provenance
- AI-extracted structured fields with confidence scores
- Timestamped activity records for prototype review
- Digital document IDs with verification hashes

---

## Integrations

The names below describe code paths or intended integrations. They do not imply every provider has valid credentials, is currently connected, or has passed production verification.

<p align="center">
  <img src="https://img.shields.io/badge/OpenAI-GPT--4o-412991?logo=openai&logoColor=white&style=for-the-badge" alt="OpenAI" />
  <img src="https://img.shields.io/badge/Stripe-Payments-635BFF?logo=stripe&logoColor=white&style=for-the-badge" alt="Stripe" />
  <img src="https://img.shields.io/badge/Razorpay-Payments-3395FF?logo=razorpay&logoColor=white&style=for-the-badge" alt="Razorpay" />
  <img src="https://img.shields.io/badge/PayPal-Payments-003087?logo=paypal&logoColor=white&style=for-the-badge" alt="PayPal" />
  <br />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white&style=for-the-badge" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Redis-Queue-DC382D?logo=redis&logoColor=white&style=for-the-badge" alt="Redis" />
  <img src="https://img.shields.io/badge/SendGrid-Email-1A82E2?logo=sendgrid&logoColor=white&style=for-the-badge" alt="SendGrid" />
  <img src="https://img.shields.io/badge/Sentry-Monitoring-362D59?logo=sentry&logoColor=white&style=for-the-badge" alt="Sentry" />
  <br />
  <img src="https://img.shields.io/badge/AWS_S3-Storage-FF9900?logo=amazons3&logoColor=white&style=for-the-badge" alt="S3" />
  <img src="https://img.shields.io/badge/Cloudflare_R2-Storage-F38020?logo=cloudflare&logoColor=white&style=for-the-badge" alt="Cloudflare R2" />
  <img src="https://img.shields.io/badge/PostHog-Analytics-FF6C37?logo=posthog&logoColor=white&style=for-the-badge" alt="PostHog" />
  <img src="https://img.shields.io/badge/Vercel-Deploy-000000?logo=vercel&logoColor=white&style=for-the-badge" alt="Vercel" />
</p>

---

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 14+
- Redis 6+

### Installation

```bash
# Clone the repository
git clone https://github.com/marketvault01-prog/Terravyr.git
cd Terravyr

# Install dependencies
npm install

# Set up environment
cp .env.production.example .env.local
# Edit .env.local with your credentials

# Generate Prisma client and run migrations
npx prisma generate
npx prisma migrate dev

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `REDIS_URL` | ✅ | Redis connection string |
| `AUTH_SECRET` | ✅ | JWT signing secret (32+ chars) |
| `SECRET_VAULT_KEY` | ✅ | Encryption key (32+ chars) |
| `OPENAI_API_KEY` | ✅ | OpenAI API key for AI extraction |
| `S3_BUCKET` | ✅ | S3/R2 bucket for evidence uploads |
| `SENDGRID_API_KEY` | ✅ | SendGrid for transactional email |
| `STRIPE_SECRET_KEY` | ⚠️ | Stripe for billing (optional in dev) |

See [`.env.production.example`](.env.production.example) for the full list.

### Validate Environment

```bash
# Validate local configuration
npm run env:validate:local

# Check all provider integrations
npm run infra:check:local

# Run full verification suite
npm run test
```

---

## Production Deployment

### Vercel (Recommended)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Configure environment variables in the Vercel dashboard under **Settings → Environment Variables**.

Vercel hosts the Next.js web app. Provision PostgreSQL, Redis, and S3/R2 separately. The BullMQ worker (`npm run worker:ai`) needs a persistent worker host, and protected `/api/cron/*` routes need a scheduled caller; neither background process is started by a Vercel web deployment. Set production environment variables, deploy, then verify `/api/health` before sharing the URL.

The Vercel project has been bootstrapped, but it is not deployed. See the live [Vercel readiness runbook](docs/deployment/VERCEL_RUNBOOK.md) for the current provider checks, migration state, and remaining setup gates.

### Docker

```bash
# Build image
docker build -t terravyr .

# Run with docker-compose
docker-compose up -d
```

### Render

Use the included [`render.yaml`](render.yaml) for one-click Render deployment.

### Production Checklist

- [ ] PostgreSQL 16+ with connection pooling
- [ ] Redis for job queue and rate limiting
- [ ] S3/R2 bucket with CORS configured
- [ ] SendGrid verified sender domain (SPF + DMARC)
- [ ] Stripe/Razorpay/PayPal webhooks configured
- [ ] `AUTH_SECRET` minimum 32 chars, cryptographically random
- [ ] Sentry DSN for error tracking
- [ ] PostHog for analytics (optional)

See the full [DNS and email deployment checklist](docs/DNS_EMAIL_DEPLOYMENT_CHECKLIST.md).

---

## Compliance Capabilities

### EUDR (EU Deforestation Regulation)

Terravyr is built specifically to help exporters and processors meet EUDR due diligence requirements:

- **Plot-level evidence**: GPS coordinates, hectares, and deforestation risk per production plot
- **Supplier documentation**: Certificate of origin, legality certificates, chain of custody
- **Due diligence statement**: AI-assisted generation with buyer-ready formatting
- **Evidence audit trail**: Timestamped upload history, reviewer sign-off, version control
- **Export packaging**: PDF audit packs, XLSX data exports, digital verification hash

### Scope 3 Reporting

- Supplier network mapping with commodity and country tracking
- Evidence completeness metrics for portfolio-level reporting
- Activity data export for carbon accounting integration
- Readiness scoring across supplier corridors

---

## Exports and Reports

The prototype includes export paths intended for evaluation; their output requires human review and is not an official compliance filing:

| Export | Format | Contents |
|---|---|---|
| Workspace Audit Pack | PDF | Cover page, executive summary, findings, supplier register, plot register, evidence index |
| Compliance Report | PDF | EUDR readiness score, risk register, recommendations |
| Supplier Summary | PDF | Readiness metrics, plot coverage, evidence counts |
| Activity Report | PDF | Branded activity history with verification |
| Full Workspace | XLSX | Multi-sheet: Suppliers, Plots, Evidence, Activity |
| Suppliers | CSV | Business-friendly labels, no raw DB fields |
| Plots | CSV | Geolocation data with risk context |
| Evidence | CSV | Document index with AI confidence |
| Activity | CSV | Human-readable event labels |
| Audit Log | CSV | Complete compliance audit trail |

---

## Pricing Plans

| Feature | Starter | Growth | Scale |
|---|---|---|---|
| **Seats** | 2 | 5 | Unlimited |
| **Suppliers** | 50 | 200 | Unlimited |
| **Plots** | 750 | 3,000 | Unlimited |
| **AI credits** | 300/mo | 3,000/mo | 20,000/mo |
| **Exports** | 3/mo | 20/mo | Unlimited |
| **API tokens** | 1 | 3 | 10 |
| **Webhooks** | 1 | 5 | 20 |
| **Price** | $49/mo | $179/mo | $599/mo |

---

## Repository Structure

```
terravyr/
├── app/                    # Next.js App Router
│   ├── api/                # API routes
│   │   ├── auth/           # Authentication
│   │   ├── suppliers/      # Supplier CRUD
│   │   ├── plots/          # Plot management
│   │   ├── evidence/       # Evidence vault
│   │   ├── ai/             # AI extraction
│   │   ├── exports/        # Report generation
│   │   ├── developers/     # API tokens & webhooks
│   │   └── billing/        # Subscription management
│   ├── dashboard/          # Workspace dashboard
│   ├── suppliers/          # Supplier management UI
│   ├── plots/              # Plot geolocation UI
│   ├── evidence/           # Evidence vault UI
│   ├── intelligence/       # AI operations UI
│   ├── reports/            # Report & export UI
│   └── [...marketing]/     # Public marketing pages
├── components/
│   └── saas/               # Authenticated app components
├── lib/                    # Shared utilities
│   ├── ai.ts               # AI extraction engine
│   ├── labels.ts           # Isomorphic label utilities
│   ├── report-pdf.ts       # PDF generation engine
│   ├── report-xlsx.ts      # XLSX generation engine
│   └── workspace-data.ts   # Data access layer
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── migrations/         # Migration history
├── scripts/                # Operational scripts
├── tests/
│   ├── e2e/                # Playwright E2E tests
│   └── unit/               # Vitest unit tests
└── docs/                   # Documentation
```

---

## Workflow Demonstrations

The following walkthroughs illustrate the core product workflows. Replace with screen recordings for the live repository.

### Onboarding Flow
`docs/images/screenshots/dashboard.svg` — Create workspace → configure commodity and region → invite team members → connect billing.

### Supplier Workflow
`docs/images/screenshots/supplier-workflow.svg` — Add suppliers → generate portal links → suppliers upload evidence directly → readiness scores update automatically.

### Evidence Workflow
`docs/images/screenshots/evidence-workflow.svg` — Upload documents → AI extracts structured fields with confidence scoring → review and verify → evidence links to plots.

### Audit Pack Generation
`docs/images/screenshots/compliance-workflow.svg` — Configure audit pack sections → set date range → generate PDF → receive digitally-verified document with hash.

### Compliance Export
`docs/images/screenshots/export-reports.svg` — Select export type → configure scope → export XLSX/CSV/PDF → download buyer-ready compliance document.

> **For animated GIF recordings:** Use [Loom](https://loom.com) or [Kap](https://getkap.co) to record the running application and store recordings in `docs/images/demos/`.

---

## Testing

```bash
# Run all tests
npm test

# Unit tests only
npm run test:unit

# E2E tests (requires Docker and the local E2E env file)
cp .env.e2e.example .env.e2e.local
docker compose up -d postgres redis
npm run test:e2e

# CI test suite
npm run test:ci
```

The E2E runner refuses hosted database, Redis, or browser targets. It applies migrations and demo seed data only to the loopback services configured in `.env.e2e.local`.

---

## Contributing

We welcome contributions! Please read our [Contributing Guide](.github/CONTRIBUTING.md) before submitting a pull request.

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Make your changes with tests
4. Run the verification suite: `npm run test`
5. Submit a pull request

See [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) for detailed guidelines.

---

## Security

If you discover a security vulnerability, please report it privately. **Do not file a public GitHub issue.**

See [.github/SECURITY.md](.github/SECURITY.md) for our full security policy and responsible disclosure process.

---

## Roadmap

| Horizon | Product hypothesis (not a commitment) |
|---|---|
| **Q3 2026** | Public API v1, webhook event catalog, partner integrations |
| **Q3 2026** | Mobile app (React Native), offline evidence capture |
| **Q4 2026** | Multi-workspace enterprise contracts, custom branding |
| **Q4 2026** | Voluntary Carbon Market (VCM) MRV module |
| **Q1 2027** | Regulatory submission gateway (direct EUDR filing) |
| **Q1 2027** | Satellite deforestation monitoring integration |

[View roadmap hypotheses](app/roadmap/page.tsx)

---

## FAQ

<details>
<summary><strong>Is Terravyr only for EUDR?</strong></summary>

Terravyr is a prototype exploring supplier evidence workflows. Which standards, commodities, and use cases it can support has not been validated.

</details>

<details>
<summary><strong>What commodities does Terravyr support?</strong></summary>

Coffee, cocoa, palm oil, soy, cattle, wood, and rubber are potential discovery segments. Real-world coverage and configuration have not been validated.

</details>

<details>
<summary><strong>Can suppliers upload directly without a Terravyr account?</strong></summary>

The repository contains supplier-portal code. Its security and behavior have not been approved for real supplier data; use synthetic or redacted data only.

</details>

<details>
<summary><strong>How does AI extraction work?</strong></summary>

Depending on runtime configuration, extraction code can call a configured AI provider using a structured prompt. Outputs may be inaccurate and require human review; they are not verified compliance records or legal advice. Do not submit confidential or personal data to this portfolio prototype.

</details>

<details>
<summary><strong>Does Terravyr store my supplier documents?</strong></summary>

The application includes S3-compatible storage integration code. Actual storage behavior depends on deployment configuration and has not been verified as a production customer service. Use only synthetic or redacted files in evaluation.

</details>

<details>
<summary><strong>What billing providers are supported?</strong></summary>

The repository includes billing-provider integration code for Stripe, Razorpay, and PayPal. Paid plans are not currently offered, and provider setup and production checkout have not been verified.

</details>

---

## Validation and business hypothesis

See [the customer-validation playbook](docs/venture/PILOT_PLAYBOOK.md) for an interview script, pilot hypothesis, metrics, and decision gates. These are proposed experiments, not evidence of traction.

## Support

| Channel | Link |
|---|---|
| 📚 Documentation | [Prototype docs](app/docs/page.tsx) |
| 🚀 Deployment | [Vercel runbook](docs/deployment/VERCEL_RUNBOOK.md) |
| 🧭 Validation | [Pilot playbook](docs/venture/PILOT_PLAYBOOK.md) |
| 🔒 Security | [Security policy](.github/SECURITY.md) |

---

## License

Proprietary © 2026 Terravyr. All rights reserved.

Review the repository license before reusing or deploying this code.

---

<div align="center">

<br />

**A product hypothesis for supplier evidence workflows.**

<br />

<a href="docs/venture/PILOT_PLAYBOOK.md">Validation plan</a>
&nbsp;·&nbsp;
<a href="docs/deployment/VERCEL_RUNBOOK.md">Deployment runbook</a>

</div>


[![Terravyr CI](https://github.com/marketvault01-prog/Terravyr/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marketvault01-prog/Terravyr/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-blue)
![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-123b2f)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2f7d32)
![Status](https://img.shields.io/badge/status-portfolio--showcase-0b3d2e)

<p align="center">
  <img src="docs/images/screenshots/compliance-workflow.svg" alt="Terravyr supplier evidence and compliance workflow" width="100%" />
</p>

Terravyr is a portfolio-stage prototype exploring how supplier, plot, and evidence workflows could be organized for agri-food supply chains. The interface includes marketing, demo, and authenticated product surfaces. The project has not been validated with paying customers and is not a production compliance service.

## Why Terravyr

The product hypothesis is that teams coordinating supplier records, plot details, documents, and buyer requests need a clearer review workflow. That need and the value of this product still require customer validation. Generated outputs are drafts for human review, not certifications or official regulatory submissions.

## Product Surface

- Public showcase pages, illustrative scenarios, product walkthroughs, and prototype milestones.
- Authenticated product surfaces for workspace, supplier, plot, evidence, reporting, and developer workflows.
- Integration code paths for AI, storage, billing, and webhooks; these depend on deployment configuration and are not necessarily connected or production-verified.
- Environment validation and build scripts to support deployment preparation.
- A customer-validation plan with interview questions, pilot metrics, and decision gates.

Before any real customer-data pilot, deployment and providers must be verified, the existing database schema reconciled with migrations, security and authorization reviewed, and retention/deletion and legal terms established. The portfolio demo should use synthetic or redacted data only.

## Architecture

```text
Landing and SEO surfaces
        |
        v
Next.js App Router + Server Actions
        |
        +-- Auth, sessions, RBAC, onboarding
        +-- Supplier, plot, evidence, report, billing, developer APIs
        +-- AI extraction, async jobs, semantic search
        |
        v
PostgreSQL + Prisma adapter      Redis + BullMQ
        |                         |
        v                         v
Audit logs, usage metering        Async evidence extraction

Provider layer:
OpenAI, Groq failover, S3/R2 storage, SendGrid, Stripe, Razorpay, PayPal, Sentry, PostHog
```

## Stack

- Next.js 16 App Router, React 19, TypeScript 6
- Tailwind CSS, Framer Motion, Three.js/OGL visual systems
- Prisma 7 with PostgreSQL and transactional workspace data
- Redis, BullMQ, and server-side rate limiting
- OpenAI Responses and Embeddings APIs with Groq failover paths
- Stripe, Razorpay, and PayPal subscription rails
- SendGrid transactional email and signed event webhooks
- S3/R2-compatible signed evidence uploads
- Playwright, Vitest, ESLint, environment validation, integration checks, and secret scanning
