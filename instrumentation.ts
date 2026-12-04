export async function register() {
  // ─── Turbopack dev-mode PDFKit font data patch ───────────────────────────
  // Turbopack virtualises __dirname as E:\ROOT\... on Windows, but the actual
  // pdfkit font AFM files live in node_modules. Copy them to the virtual path
  // so PDFKit's readFileSync calls succeed in development.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "development") {
    try {
      const fs = await import("fs");
      const path = await import("path");
      const actualData = path.join(process.cwd(), "node_modules", "pdfkit", "js", "data");
      const virtualData = path.join("E:\\ROOT", "node_modules", "pdfkit", "js", "data");
      if (fs.existsSync(actualData) && !fs.existsSync(virtualData)) {
        fs.mkdirSync(virtualData, { recursive: true });
        for (const file of fs.readdirSync(actualData)) {
          fs.copyFileSync(path.join(actualData, file), path.join(virtualData, file));
        }
      }
    } catch {
      // Non-fatal: only affects PDF generation in dev on Windows
    }
  }

  if (!process.env.SENTRY_DSN) return;

  if (process.env.NEXT_RUNTIME === "nodejs") {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0.1),
      environment: process.env.NODE_ENV,
    });
  }
}
