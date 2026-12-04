# Product and venture decisions

## 2026-12-04 — portfolio-first validation

**Decision:** Present Terravyr as a portfolio-stage product and validate one EUDR supplier-evidence workflow before committing to a full startup launch.

**Reason:** The regulatory problem is real, but the market has established software and logistics providers; this workspace contains no verified customer traction, and production infrastructure is not connected. Product breadth is not a substitute for paid demand.

**Revisit when:** Three paid pilots are signed, at least two renew or commit to purchase, users return weekly, and support/data/hosting costs show a sustainable margin.

## 2026-12-04 — protect deployment secrets

**Decision:** Keep the Vercel project linked locally through ignored `.vercel` metadata; store production keys only in encrypted Vercel variables and ignored local env. Remove `.env*` files from generated standalone output.

**Reason:** Next standalone output copied a local `.env.production` file into the build artifact. It was not published, and the build now removes those copies.
