# Recommended GitHub Repository Configuration

## Topics

Add these topics to the repository for maximum discoverability:

```
eudr
deforestation
supply-chain
sustainability
climate-tech
scope-3
agriculture
compliance
saas
nextjs
typescript
prisma
postgresql
ai
openai
stripe
playwright
```

## Description

```
AI-powered evidence infrastructure for deforestation-free sourcing, EUDR compliance, and Scope 3 reporting. Full-stack SaaS with AI extraction, PDF audit packs, multi-provider billing, and enterprise RBAC.
```

## Website

```
https://terravyr.com
```

## Social Preview Image

Use `docs/images/terravyr-hero-banner.svg` converted to PNG (1280×640).

## Branch Protection (main)

Recommended settings for `main`:

- Require pull request reviews before merging (1 reviewer)
- Require status checks to pass before merging:
  - `verify` (CI job)
- Require branches to be up to date before merging
- Restrict who can push to matching branches

## Labels

Recommended GitHub labels:

| Label | Colour | Description |
|---|---|---|
| `bug` | #d73a4a | Something isn't working |
| `enhancement` | #0075ca | New feature or request |
| `documentation` | #0075ca | Documentation improvements |
| `security` | #e11d48 | Security issue or fix |
| `eudr` | #14532d | EUDR compliance related |
| `compliance` | #166534 | Compliance feature |
| `billing` | #7c3aed | Billing / subscription |
| `ai` | #f59e0b | AI extraction / ML |
| `triage` | #e4e669 | Needs assessment |
| `good first issue` | #7057ff | Good for newcomers |
| `help wanted` | #008672 | Extra attention needed |
| `wontfix` | #ffffff | Won't be worked on |
| `duplicate` | #cfd3d7 | Already exists |

## Environments

Recommended GitHub environments:

- `production` — protected, requires approval, linked to main branch
- `staging` — auto-deploy from main
- `preview` — auto-deploy from PRs

## Secrets

Store these in GitHub Secrets for CI:

- `DATABASE_URL` (test database)
- `OPENAI_API_KEY` (test key)
- `STRIPE_SECRET_KEY` (test mode)
- `STRIPE_WEBHOOK_SECRET` (test mode)
