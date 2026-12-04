# Demo Assets

This directory contains screen recordings and GIFs of key Terravyr product flows.

## Available Demos

| File | Description |
|------|-------------|
| `01-dashboard.webm` | Dashboard overview with compliance metrics |
| `02-supplier-workflow.webm` | Supplier onboarding and evidence review |
| `03-evidence-ai-extraction.webm` | AI-powered evidence extraction |
| `04-compliance-dashboard.webm` | Live compliance scoring |
| `05-audit-pack.webm` | Audit-ready report generation |
| `06-admin-billing.webm` | Admin and billing management |

## Capturing Demos

1. Start the dev server with demo data:
   ```bash
   npm run dev
   node scripts/seed-demo.mjs
   ```

2. Run the capture script:
   ```bash
   npx tsx scripts/capture-demos.ts
   ```

3. Convert to GIF for README use:
   ```bash
   # Install ffmpeg if not available
   # macOS: brew install ffmpeg
   # Ubuntu: apt install ffmpeg

   ffmpeg -i 01-dashboard.webm -vf "fps=8,scale=1200:-1:flags=lanczos" \
     -gifflags +transdiff 01-dashboard.gif
   ```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DEMO_BASE_URL` | `http://localhost:3000` | Base URL of running app |
| `DEMO_USER_EMAIL` | `demo@terravyr.com` | Demo user email |
| `DEMO_USER_PWD` | `DemoPassword1!` | Demo user password |
