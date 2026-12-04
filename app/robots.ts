import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/account",
          "/activity",
          "/admin",
          "/billing",
          "/debug",
          "/developers",
          "/members",
          "/notifications",
          "/profile",
          "/settings",
          "/workspace",
          "/api",
        ],
      },
    ],
    host: siteUrl,
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
