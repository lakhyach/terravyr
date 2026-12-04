import { cn } from "@/lib/utils";

/**
 * Brand tile primitives shared by BrandLogo (official SVG marks) and BrandMark
 * (monogram fallback) so both render in an identical premium tile: Helvetica,
 * the shared border/radius/shadow tokens, and the forest-green identity on
 * hover. This keeps official logos and monogram fallbacks visually consistent.
 */

export const BRAND_SIZES = {
  sm: "size-8",
  md: "size-12",
  lg: "size-14",
} as const;

export type BrandSize = keyof typeof BRAND_SIZES;

export const BRAND_GLYPH_SIZES: Record<BrandSize, string> = {
  sm: "size-4",
  md: "size-6",
  lg: "size-7",
};

export const BRAND_MARK_TEXT: Record<BrandSize, string> = {
  sm: "text-[11px]",
  md: "text-sm",
  lg: "text-base",
};

export function brandTileClass(size: BrandSize, className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-linear-to-br from-white to-zinc-100 text-green-950 shadow-sm transition-all duration-300",
    "group-hover:border-green-300 group-hover:from-green-50 group-hover:to-white",
    BRAND_SIZES[size],
    className,
  );
}

function deriveMark(name: string): string {
  const base = name.replace(/\(.*?\)/g, "").split("/")[0].trim();
  const tokens = base.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return (tokens[0] ?? name).slice(0, 2).toUpperCase();
  return tokens.slice(0, 2).map((t) => t[0]).join("").toUpperCase();
}

/**
 * Monochrome monogram tile — the fallback for providers that do not publish an
 * official brand SVG in the bundled CC0 set. Decorative (aria-hidden): the
 * provider name is always rendered as real text beside it.
 */
export function BrandMark({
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
  const letters = (mark ?? deriveMark(name)).toUpperCase();
  return (
    <span aria-hidden="true" className={cn(brandTileClass(size), "font-black leading-none tracking-tight", BRAND_MARK_TEXT[size], className)}>
      {letters}
    </span>
  );
}
