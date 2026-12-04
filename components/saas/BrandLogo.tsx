import {
  siStripe,
  siRazorpay,
  siPaypal,
  siCloudflare,
  siPosthog,
  siSentry,
  siNeon,
  siUpstash,
  siMaplibre,
  siOpenstreetmap,
  siPostgresql,
  siRedis,
  siMapbox,
  siResend,
  siVercel,
} from "simple-icons";
import { BrandMark, brandTileClass, BRAND_GLYPH_SIZES, type BrandSize } from "@/components/saas/BrandMark";

/**
 * BrandLogo — renders a provider's REAL official brand mark.
 *
 * Logo path data comes from the bundled, CC0-licensed `simple-icons` package
 * (the providers' own published marks), referenced programmatically — never
 * hand-drawn or approximated. Marks are rendered monochrome via `currentColor`
 * so they sit cleanly in Terravyr's premium enterprise aesthetic on both light
 * and dark surfaces, and inherit the shared tile + hover treatment.
 *
 * Provider display names vary across pages (e.g. "Neon (PostgreSQL)" vs
 * "Neon / PostgreSQL", "Cloudflare R2", "Upstash Redis"), so matching is done
 * by a tolerant resolver keyed on substrings of the canonical brand name rather
 * than brittle exact-string keys. This guarantees the SAME company renders the
 * SAME official logo everywhere it appears.
 *
 * Providers whose official mark is NOT published in the bundled CC0 set —
 * OpenAI and Groq (removed from simple-icons at the vendors' request), Amazon
 * S3 / AWS and SendGrid (Twilio) (excluded on trademark grounds), OpenFreeMap
 * and Global Forest Watch (no submitted mark), plus generic entries like
 * "Webhooks" / "Application hosting" — fall back to a clean monogram via
 * BrandMark. Only those specific providers, never a blanket replacement.
 */

type SimpleIcon = { title: string; path: string };

// Ordered longest/most-specific first so e.g. "Neon (PostgreSQL)" resolves to
// Neon (not PostgreSQL) and "Upstash Redis" resolves to Upstash (not Redis).
const RESOLVERS: Array<[RegExp, SimpleIcon]> = [
  [/stripe/i, siStripe],
  [/razorpay/i, siRazorpay],
  [/paypal/i, siPaypal],
  [/posthog/i, siPosthog],
  [/sentry/i, siSentry],
  [/neon/i, siNeon],
  [/upstash/i, siUpstash],
  [/cloudflare/i, siCloudflare],
  [/maplibre/i, siMaplibre],
  [/openstreetmap/i, siOpenstreetmap],
  [/mapbox/i, siMapbox],
  [/resend/i, siResend],
  [/vercel/i, siVercel],
  // Generic engine names — only reached when no branded vendor above matched.
  [/postgres/i, siPostgresql],
  [/redis/i, siRedis],
];

function resolveIcon(name: string): SimpleIcon | undefined {
  for (const [pattern, icon] of RESOLVERS) {
    if (pattern.test(name)) return icon;
  }
  return undefined;
}

/** True when `name` resolves to an official brand mark (not a monogram). Lets
 *  functional/service surfaces render a logo only where a real brand applies. */
export function hasBrandLogo(name: string): boolean {
  return resolveIcon(name) !== undefined;
}

export function BrandLogo({
  name,
  mark,
  size = "md",
  className,
}: {
  name: string;
  mark?: string;
  size?: BrandSize;
  className?: string;
}) {
  const icon = resolveIcon(name);
  if (!icon) {
    // No official asset published for this provider → clean monogram fallback.
    return <BrandMark name={name} mark={mark} size={size} className={className} />;
  }
  return (
    <span className={brandTileClass(size, className)}>
      <svg
        role="img"
        aria-label={`${icon.title} logo`}
        viewBox="0 0 24 24"
        className={`${BRAND_GLYPH_SIZES[size]} text-green-950 transition-colors duration-300 group-hover:text-green-700`}
        fill="currentColor"
      >
        <path d={icon.path} />
      </svg>
    </span>
  );
}
