import type { Metadata, Viewport } from "next";
import { GreenCardChromeLayer } from "@/components/visuals/GreenCardChromeLayer";
import { CookieConsent } from "@/components/saas/CookieConsent";
import { jsonLdMarkup, organizationJsonLd, seoKeywords, siteUrl, softwareApplicationJsonLd, websiteJsonLd } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Terravyr",
  title: {
    default: "Terravyr | Supplier Evidence Workflow Prototype",
    template: "%s | Terravyr",
  },
  description:
    "A portfolio prototype exploring supplier evidence workflows for agri-food teams. Demo records are illustrative; this is not a live compliance service.",
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  keywords: seoKeywords,
  authors: [{ name: "Terravyr" }],
  creator: "Terravyr",
  publisher: "Terravyr",
  category: "Climate technology",
  referrer: "origin-when-cross-origin",
  openGraph: {
    title: "Terravyr | Supplier Evidence Workflow Prototype",
    description:
      "A portfolio prototype exploring supplier evidence workflows. Demo records are illustrative; this is not a live compliance service.",
    url: siteUrl,
    siteName: "Terravyr",
    images: [
      {
        url: "/images/webp/terravyr-hero-custom-1.webp",
        width: 1800,
        height: 1208,
        alt: "Terravyr regenerative evidence infrastructure landscape",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Terravyr | Supplier Evidence Workflow Prototype",
    description:
      "A portfolio prototype exploring supplier evidence workflows. Demo records are illustrative; this is not a live compliance service.",
    images: ["/images/webp/terravyr-hero-custom-1.webp"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: "/icon.svg",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#052e16",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
      </head>
      <body>
        <script
          id="terravyr-organization-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdMarkup(organizationJsonLd)}
        />
        <script
          id="terravyr-website-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdMarkup(websiteJsonLd)}
        />
        <script
          id="terravyr-software-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLdMarkup(softwareApplicationJsonLd)}
        />
        {children}
        <CookieConsent />
        <GreenCardChromeLayer scope="app" />
      </body>
    </html>
  );
}
