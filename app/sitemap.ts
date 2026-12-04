import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { publicRoutes } from "@/lib/public-content";
import { solutions } from "@/lib/solution-content";

export default function sitemap(): MetadataRoute.Sitemap {
  const updatedAt = new Date();
  const routes = [
    ...publicRoutes.filter((route) => !["/", "/journal", "/support"].includes(route)),
    ...solutions.map((solution) => `/solutions/${solution.slug}`),
    "/llms.txt",
    "/ai.txt",
  ];

  return routes.map((route) => ({
    url: `${siteUrl}${route === "/" ? "" : route}`,
    lastModified: updatedAt,
    changeFrequency: route === "/" || route.startsWith("/solutions") ? "weekly" : "monthly",
    priority: route === "/" ? 1 : route.startsWith("/solutions") ? 0.85 : 0.7,
  }));
}
