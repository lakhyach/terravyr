import type { Metadata, Viewport } from "next";
import { GreenCardChromeLayer } from "@/components/visuals/GreenCardChromeLayer";
import { CookieConsent } from "@/components/saas/CookieConsent";
import { jsonLdMarkup, organizationJsonLd, seoKeywords, softwareApplicationJsonLd, websiteJsonLd } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Terravyr",
  title: {
    default: "Terravyr | Evidence infrastructure for regenerative trade",
    template: "%s | Terravyr",
  },
  description:
    "AI-powered evidence infrastructure for deforestation-free sourcing, Scope 3 reporting, and regenerative agri-food supply chains.",
  metadataBase: new URL("https://terravyr.com"),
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
    title: "Terravyr | Evidence infrastructure for regenerative trade",
    description:
      "AI-powered evidence infrastructure for deforestation-free sourcing, Scope 3 reporting, and regenerative agri-food supply chains.",
    url: "https://terravyr.com",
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
    title: "Terravyr | Evidence infrastructure for regenerative trade",
    description:
      "AI-powered evidence infrastructure for deforestation-free sourcing, Scope 3 reporting, and regenerative agri-food supply chains.",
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
