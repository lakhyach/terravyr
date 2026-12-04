# Contributing to Terravyr

Thanks for taking the time to review this project. Terravyr is a proprietary portfolio prototype; opening a pull request does not grant permission to reuse or deploy the code.

## Development setup

Use Node.js 20+ and Docker Compose. Clone the repository and start local-only services:

```bash
git clone https://github.com/lakhyach/terravyr.git
cd terravyr
npm install
docker compose up -d postgres redis
```

Copy `.env.example` to `.env.local`, set the database to `postgresql://terravyr:terravyr@127.0.0.1:5432/terravyr?schema=public` and Redis to `redis://127.0.0.1:6379`, then replace local secret placeholders with unique random values. Do not use production credentials or real customer data.

```bash
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

## Before opening a pull request

```bash
npx tsc --noEmit
npm run lint
npm run test:unit
npm run security:secrets
```

The end-to-end suite requires local loopback services and `.env.e2e.local` copied from `.env.e2e.example`. The runner rejects hosted database, Redis, and browser targets. Keep it isolated from any database containing user data.

## Security reports

Do not report suspected vulnerabilities in public issues. Contact the project owner using the private contact details on the GitHub profile.
