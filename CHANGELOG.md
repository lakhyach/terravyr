# Terravyr Changelog

All notable changes to Terravyr are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Planned
- Public API v1 with OpenAPI specification
- Mobile app for offline evidence capture
- Satellite deforestation monitoring integration
- Multi-workspace enterprise contracts

---

## [1.0.0] — 2026-06-20

### Added

**Core platform**
- Full Next.js 16 App Router workspace with Server Actions and Server Components
- PostgreSQL 16 + Prisma 7 data layer with workspace isolation and transactional operations
- Redis + BullMQ async queue for evidence extraction jobs and webhook retry
- JWT session authentication with bcrypt password hashing and rate limiting
- Full RBAC: Owner / Admin / Analyst / Viewer roles enforced at API layer

**Evidence infrastructure**
- AI evidence extraction using OpenAI GPT-4o with Groq Llama failover
- Confidence scoring, missing evidence detection, and risk alert generation
- Semantic search across the evidence vault (embeddings-based)
- Evidence versioning with checksum-based deduplication
- Supplier portal with secure time-limited invite links
- Signed S3/R2 presigned uploads — files never transit the app server

**Compliance reporting**
- Professional PDF audit pack generation with branded cover page, executive summary, findings, supplier register, plot register, evidence index, and authenticity block
- EUDR compliance report with compliance score and recommendations
- Supplier readiness summary PDF
- Activity report PDF with digital verification
- XLSX workspace export with multi-sheet structure
- All CSV exports use business-friendly column labels (no raw DB field names or internal identifiers)

**Operations**
- Supplier portal for direct supplier evidence submission without workspace account
- Webhook infrastructure with HMAC signing and retry queue
- API token management with scoped access
- Full workspace activity log with human-readable event labels
- Usage metering and entitlement enforcement per plan
- SSO configuration panel (SAML/OIDC)

**Commercial rails**
- Stripe subscription checkout with monthly and annual plans
- Razorpay payment integration (India/South Asia)
- PayPal subscription integration
- Dunning sweep for failed payments
- Usage warnings and plan limit enforcement

**Quality**
- 147 E2E Playwright tests (desktop + mobile)
- 90 visual acceptance checks across all app pages
- 23 export validation tests
- Vitest unit tests for business logic
- CI pipeline with PostgreSQL and Redis services

**Repository**
- Premium README with architecture diagram, compliance workflow, tech stack, and quick start
- `.github` community files: CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, SUPPORT
- Issue templates for bug reports and feature requests
- Pull request template

### Fixed
- Export history displayed raw `workspace_audit_pack` type — now shows "Workspace Audit Pack"
- Activity log showed raw event codes (`auth.signin`, `api_token.create`) — now fully humanized
- Notification cards showed raw CUID identifiers — now show severity badge
- Row numbers in activity log broke at index >9 — fixed with `padStart(2, '0')`
- ISO timestamps in activity log — replaced with readable `DD Mon YYYY` format
- AI extraction API returned 500 on duplicate input hash — now returns 409 Conflict
- PDF generation failed in standalone deployment — pdfkit font files now copied by start script

---

*Terravyr is built for teams proving deforestation-free sourcing to buyers, regulators, and auditors.*
