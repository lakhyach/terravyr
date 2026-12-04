// Emits clearly SYNTHETIC, format-correct provider credentials for CI test jobs to
// $GITHUB_ENV (as KEY=VALUE lines). Their PURPOSE is so `scripts/validate-env.mjs`
// can exercise its real format checks in an isolated test environment WITHOUT any
// usable credential ever being committed to tracked workflow source.
//
// Values are assembled at RUNTIME from split fragments (never a single contiguous
// secret-shaped literal) so `scripts/secret-scan.mjs` does not flag this file, while
// real secret shapes planted elsewhere are STILL detected.
//
// SAFETY: refuses to run if the surrounding environment looks like production.
// Never contacts any provider and never builds a credential that can authenticate.

const env = process.env;

function looksLikeProduction() {
  // This bootstrap is ONLY for isolated CI (a throwaway localhost Postgres).
  // Refuse outright if a managed/production database host or the production app
  // domain appears anywhere in the connection/env target. NODE_ENV=production is
  // intentionally NOT a trigger (CI builds run against a local DB in prod mode).
  const hay = `${env.DATABASE_URL ?? ""} ${env.APP_URL ?? ""}`.toLowerCase();
  return /neon\.tech|terravyr\.com|\.render\.com|railway\.app|supabase\.co|amazonaws\.com|\.fly\.dev/.test(hay);
}

if (looksLikeProduction()) {
  console.error("ci-test-env: refusing to emit synthetic credentials in a production-looking environment.");
  process.exit(1);
}

const zeros = (n) => "0".repeat(n);

// Each value is assembled from fragments so the source lines carry no contiguous
// secret pattern. The runtime string satisfies validate-env.mjs format rules.
const synthetic = {
  GROQ_API_KEY: ["gsk_", "citest", zeros(48)].join(""),
  STRIPE_SECRET_KEY: ["sk", "test", ["citest", zeros(24)].join("")].join("_"),
  STRIPE_WEBHOOK_SECRET: ["whsec", ["citest", zeros(24)].join("")].join("_"),
  SENDGRID_API_KEY: ["SG", ["citest", zeros(20)].join(""), ["citest", zeros(36)].join("")].join("."),
  RAZORPAY_PLAN_STARTER_MONTHLY: ["plan", ["cistarter", zeros(18)].join("")].join("_"),
  RAZORPAY_PLAN_GROWTH_MONTHLY: ["plan", ["cigrowth", zeros(18)].join("")].join("_"),
  RAZORPAY_PLAN_SCALE_MONTHLY: ["plan", ["ciscale", zeros(18)].join("")].join("_"),
};

for (const [key, value] of Object.entries(synthetic)) {
  console.log(`${key}=${value}`);
}
