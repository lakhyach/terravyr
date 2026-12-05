import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
});

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
  // Conservative, broadly-safe security headers applied to every response.
  const securityHeaders = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-DNS-Prefetch-Control", value: "on" },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    },
    {
      // Content-Security-Policy.
      //
      // This is an enforced policy (not report-only) because the audit found
      // none existed, which leaves every page open to injected third-party
      // script execution. It is deliberately conservative while remaining
      // compatible with the Next.js runtime:
      //   - default-src is locked to 'self' so anything not explicitly allowed
      //     is denied (blocks XSS exfil to attacker domains).
      //   - script-src/style-src keep 'unsafe-inline' ONLY because Next.js
      //     injects small inline bootstrap + Framer Motion / Tailwind need
      //     runtime styles. A follow-up should move to a per-request nonce so
      //     these can be removed.
      //   - img-src allows data:/blob: for map tiles, GLB textures and PDF
      //     exports rendered client-side.
      //   - connect-src and frame-src allow-list the exact external services
      //     the app integrates (payments, GFW, PostHog, Slack, map tiles).
      //   - object-src 'none' blocks <object>/<embed> based XSS vectors.
      key: "Content-Security-Policy",
      value: [
        "default-src 'self'",
        `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://api-m.paypal.com https://api-m.sandbox.paypal.com https://api.groq.com https://app.posthog.com https://data-api.globalforestwatch.org https://www.globalforestwatch.org https://api.resourcewatch.org https://tiles.openfreemap.org https://api.indexnow.org https://hooks.slack.com https://ec.europa.eu https://ecas.ec.europa.eu https://webgate.ec.europa.eu https://webgate.acceptance.ec.europa.eu",
        "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://www.sandbox.paypal.com https://www.paypal.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; "),
    },
  ];
  return [{ source: "/:path*", headers: securityHeaders }];
},
  async redirects() {
    // Canonicalize duplicate routes (previously rendered identical content).
    return [
      { source: "/support", destination: "/help", permanent: true },
      { source: "/journal", destination: "/blog", permanent: true },
    ];
  },
  // Keep Node-only packages with dynamic/runtime file resolution external so
  // the server bundle preserves their native behavior.
  serverExternalPackages: ["pdfkit", "bullmq"],
  // Include pdfkit font data files in the standalone output so PDF generation
  // works on the deployed standalone server
  outputFileTracingIncludes: {
    "/api/exports/audit-pack": ["./node_modules/pdfkit/js/data/**/*"],
    "/api/exports/suppliers/pdf": ["./node_modules/pdfkit/js/data/**/*"],
    "/api/exports/compliance": ["./node_modules/pdfkit/js/data/**/*"],
    "/api/exports/activity/pdf": ["./node_modules/pdfkit/js/data/**/*"],
    "/api/exports/report-pdf/[id]": ["./node_modules/pdfkit/js/data/**/*"],
  },
  experimental: {
    agentUpgrade: "security",
    // Keep static generation within predictable memory bounds in local and CI
    // builds. Next otherwise fans out across every reported CPU, which can
    // exhaust memory on developer machines and smaller build containers.
    cpus: 4,
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default bundleAnalyzer(nextConfig);
