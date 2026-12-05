import { solutions } from "@/lib/solution-content";

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://terravyr-showcase.vercel.app";

export const seoKeywords = [
  "Terravyr",
  "supplier evidence management",
  "agri-food supply chain software",
  "supplier traceability platform",
];

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteUrl}/#organization`,
  name: "Terravyr",
  url: siteUrl,
  logo: `${siteUrl}/icon.svg`,
  description:
    "Terravyr provides supplier, plot, evidence, review, and reporting workflows for agri-food teams.",
  industry: "Software",
  knowsAbout: seoKeywords,
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteUrl}/#website`,
  name: "Terravyr",
  url: siteUrl,
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteUrl}/search?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
  publisher: {
    "@id": `${siteUrl}/#organization`,
  },
};

export const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": `${siteUrl}/#software`,
  name: "Terravyr",
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Supplier evidence management",
  operatingSystem: "Web",
  url: siteUrl,
  screenshot: `${siteUrl}/images/webp/terravyr-hero-custom-1.webp`,
  description:
    "A supplier evidence workspace for agri-food teams. Compliance outputs require customer review and validation.",
  provider: {
    "@id": `${siteUrl}/#organization`,
  },
};

export function solutionJsonLd(slug: string) {
  const solution = solutions.find((item) => item.slug === slug);
  if (!solution) return null;

  return [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${siteUrl}/solutions/${solution.slug}#webpage`,
      url: `${siteUrl}/solutions/${solution.slug}`,
      name: solution.metaTitle,
      description: solution.description,
      about: solution.primaryKeyword,
      isPartOf: {
        "@id": `${siteUrl}/#website`,
      },
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "@id": `${siteUrl}/solutions/${solution.slug}#faq`,
      mainEntity: solution.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ];
}

export function jsonLdMarkup(data: unknown) {
  return {
    __html: JSON.stringify(data).replace(/</g, "\\u003c"),
  };
}

/**
 * Build page metadata with a canonical URL.
 *
 * Every indexable page needs a self-referencing canonical: without one, the
 * same content reachable via query strings, tracking parameters, or trailing
 * slashes is treated as duplicate content and search engines pick the
 * canonical themselves. `metadataBase` is set in app/layout.tsx, so the path
 * here stays relative.
 *
 * Usage in a page:
 *   export const metadata = pageMetadata({
 *     path: "/pricing",
 *     title: "...",
 *     description: "...",
 *   });
 */
export function pageMetadata(input: {
  path: string;
  title: string;
  description: string;
  images?: string[];
  noIndex?: boolean;
}) {
  const path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  const absolute = `${siteUrl}${path === "/" ? "" : path}`;

  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: path },
    openGraph: {
      title: input.title,
      description: input.description,
      url: absolute,
      siteName: "Terravyr",
      type: "website" as const,
      ...(input.images ? { images: input.images } : {}),
    },
    twitter: {
      card: "summary_large_image" as const,
      title: input.title,
      description: input.description,
      ...(input.images ? { images: input.images } : {}),
    },
    ...(input.noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
