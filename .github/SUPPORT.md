# Support

## Getting Help

### Documentation

The fastest way to get help is to check the documentation:

- **[Getting Started](https://terravyr.com/docs/getting-started)** — Installation, environment setup, first workspace
- **[API Reference](https://terravyr.com/docs/api)** — REST endpoints, webhook events, SDK usage
- **[Deployment Guide](https://terravyr.com/docs/deployment)** — Vercel, Render, Docker, production checklist
- **[EUDR Compliance Guide](https://terravyr.com/docs/eudr)** — Evidence requirements, workflow setup
- **[Integrations](https://terravyr.com/docs/integrations)** — Stripe, Razorpay, PayPal, S3, SendGrid

### Community Discussions

For questions, ideas, and general discussion:

**[GitHub Discussions](https://github.com/marketvault01-prog/Terravyr/discussions)**

- 💡 [Ideas & Feature Requests](https://github.com/marketvault01-prog/Terravyr/discussions/categories/ideas)
- ❓ [Q&A](https://github.com/marketvault01-prog/Terravyr/discussions/categories/q-a)
- 🗣️ [General Discussion](https://github.com/marketvault01-prog/Terravyr/discussions/categories/general)

### Bug Reports

Found a bug? Please [file an issue](https://github.com/marketvault01-prog/Terravyr/issues/new/choose) using the Bug Report template. Include:

- Steps to reproduce
- Expected vs actual behaviour
- Environment details (Node version, OS, deployment platform)
- Relevant logs or screenshots

### Security Issues

**Do not file a public issue for security vulnerabilities.**

See [SECURITY.md](SECURITY.md) for the responsible disclosure process.

## Paid Support

For enterprise customers on the Growth and Scale plans:

| Plan | Support |
|---|---|
| Starter | Community (GitHub Issues + Discussions) |
| Growth | Priority email support within 2 business days |
| Scale | Dedicated support channel, SLA, onboarding call |

Contact [founders@terravyr.com](mailto:founders@terravyr.com) for enterprise support agreements.

## Self-Hosting Help

Running into issues with self-hosted deployments? Common problems:

**Database connection issues**
```bash
npm run env:validate:local
npm run infra:check:local
```

**Build failures**
```bash
npx prisma generate
npx tsc --noEmit
npm run build
```

**Environment validation failures**
See [`.env.production.example`](../.env.production.example) for all required variables and their formats.

**Email not sending**
Check [docs/DNS_EMAIL_DEPLOYMENT_CHECKLIST.md](../docs/DNS_EMAIL_DEPLOYMENT_CHECKLIST.md) for SPF/DMARC setup requirements.
