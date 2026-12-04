# Contributing to Terravyr

Thank you for your interest in contributing to Terravyr. This guide explains how to contribute effectively.

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md). Please report unacceptable behaviour to [founders@terravyr.com](mailto:founders@terravyr.com).

## Ways to Contribute

- **Bug reports**: File an issue using the [Bug Report](.github/ISSUE_TEMPLATE/bug_report.yml) template
- **Feature requests**: Use the [Feature Request](.github/ISSUE_TEMPLATE/feature_request.yml) template
- **Documentation**: Fix typos, improve clarity, add examples
- **Code**: Fix bugs or implement features from the issue tracker

## Development Setup

### Prerequisites

- **Node.js 20+** — [nodejs.org](https://nodejs.org)
- **PostgreSQL 14+** — local or remote instance
- **Redis 6+** — local or remote instance

### Initial Setup

```bash
# Fork and clone the repository
git clone https://github.com/<your-username>/Terravyr.git
cd Terravyr

# Install dependencies
npm install

# Copy and configure environment
cp .env.production.example .env.local
# Edit .env.local — DATABASE_URL, REDIS_URL, AUTH_SECRET, and OPENAI_API_KEY are required

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev

# Start the development server
npm run dev
```

### Validate Your Setup

```bash
npm run env:validate:local    # Check environment variables
npm run infra:check:local     # Check provider connectivity
npx tsc --noEmit              # TypeScript check
npm run lint                  # ESLint
npm run test:unit             # Unit tests
npm run test:e2e              # E2E tests (requires running server)
```

## Pull Request Process

### Branch Naming

| Type | Format | Example |
|---|---|---|
| Feature | `feat/<description>` | `feat/audit-pack-pdf` |
| Bug fix | `fix/<description>` | `fix/supplier-readiness-calc` |
| Documentation | `docs/<description>` | `docs/api-reference` |
| Refactor | `refactor/<description>` | `refactor/evidence-extraction` |
| Chore | `chore/<description>` | `chore/update-prisma` |

### Before Submitting

Run the full verification suite:

```bash
npx prisma generate
npx tsc --noEmit --incremental false
npm run lint
npm run build
npm run test
npm audit --audit-level=high
npm run security:secrets
```

All checks must pass before a PR will be reviewed.

### PR Requirements

- [ ] All CI checks pass
- [ ] TypeScript strict mode — no `any` without justification
- [ ] New features include E2E tests
- [ ] Bug fixes include a regression test where possible
- [ ] No secret scanning failures
- [ ] No new `console.log` in production paths

### PR Title Format

Follow [Conventional Commits](https://conventionalcommits.org):

```
feat(suppliers): add bulk CSV import with validation
fix(evidence): handle duplicate hash on re-extraction
docs(api): add webhook event catalog
chore(deps): update pdfkit to 0.16
```

## Code Style

### TypeScript

- Strict mode enabled — avoid `any`
- Prefer explicit types over inference for public APIs
- Use `zod` for runtime validation at system boundaries
- Never expose raw Prisma identifiers to client components

### React / Next.js

- Server Components by default; add `"use client"` only when needed
- Server Actions for mutations — no client-side `fetch` for form submissions
- No direct database access in client components
- Use `@/lib/labels.ts` for all customer-facing labels (never hardcode event strings)

### Naming Conventions

| Pattern | Convention |
|---|---|
| Components | `PascalCase` |
| Utilities | `camelCase` |
| Constants | `UPPER_SNAKE_CASE` |
| API routes | `kebab-case` directories |
| Database fields | `camelCase` in Prisma, converted at the boundary |

## Security Guidelines

- Never commit secrets, API keys, or credentials
- Run `npm run security:secrets` before committing
- Report security vulnerabilities privately — see [SECURITY.md](SECURITY.md)
- Follow OWASP Top 10 for all new API routes
- Rate limit all auth and mutation endpoints

## Working with the Database

```bash
# Create a new migration
npx prisma migrate dev --name add-supplier-field

# Reset development database
npx prisma migrate reset

# Inspect data
npx prisma studio
```

Migration files must be committed. Never edit applied migrations.

## Working with AI Extraction

The AI extraction pipeline is in `lib/ai.ts`. Provider failover (OpenAI → Groq) is automatic. When testing AI features:

- Use short, realistic evidence text samples
- Check `confidence`, `missingEvidence`, and `riskAlerts` in the response
- New extractions use a content hash to prevent duplicate jobs — vary your test text

## Questions?

- Open a [Discussion](https://github.com/marketvault01-prog/Terravyr/discussions) for general questions
- Use [Issues](https://github.com/marketvault01-prog/Terravyr/issues) for bugs and feature requests
- Email [founders@terravyr.com](mailto:founders@terravyr.com) for sensitive matters
