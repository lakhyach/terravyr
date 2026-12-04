import type { MetadataRoute } from "next";
import { publicRoutes } from "@/lib/public-content";
import { solutions } from "@/lib/solution-content";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://terravyr.com";
  const updatedAt = new Date("2026-05-25");
  const routes = [
    ...publicRoutes,
    ...solutions.map((solution) => `/solutions/${solution.slug}`),
    "/llms.txt",
    "/ai.txt",
  ];

  return routes.map((route) => ({
    url: `${base}${route === "/" ? "" : route}`,
    lastModified: updatedAt,
    changeFrequency: route === "/" || route.startsWith("/solutions") ? "weekly" : "monthly",
    priority: route === "/" ? 1 : route.startsWith("/solutions") ? 0.85 : 0.7,
  }));
}
