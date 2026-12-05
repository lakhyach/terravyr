# Local-only product recordings

No recordings are committed here. The capture script can make temporary WebM recordings of app routes using locally seeded synthetic records. Those are QA materials, not customer case studies, proof of live usage, or regulatory evidence. The current static screenshots used by the README are in [`../../images/screenshots`](../../images/screenshots/README.md).

## Recreate recordings safely

The scripts only support loopback development. `seed-demo.mjs` refuses database URLs that do not use `localhost` or `127.0.0.1`, and `capture-demos.ts` refuses non-local app URLs.

1. Start local PostgreSQL/Redis with Docker Compose and configure `.env.local` with local-only values.
2. Run `npm run dev` in one terminal.
3. In another terminal, seed the synthetic workspace and capture the routes:

   ```bash
   node scripts/seed-demo.mjs
   npx tsx scripts/capture-demos.ts
   ```

4. The seeded sample login is `sarah.mensah@greenleafcoffee.com` with password `SecurePass2026!`. It is a local synthetic account; never use it on a hosted app.

The capture script writes WebM files into this directory. Generated WebM and GIF files are ignored by Git so local QA output does not clutter the repository.
