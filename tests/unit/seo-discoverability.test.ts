import { describe, expect, it } from "vitest";
import robots from "../../app/robots";
import sitemap from "../../app/sitemap";
import { publicRoutes } from "../../lib/public-content";
import { pageMetadata, siteUrl } from "../../lib/seo";

/**
 * Search and AI answer engines only index what we tell them to. These tests pin
 * the discoverability invariants: the sitemap and robots rules must never
 * contradict each other, and no authenticated or token-bearing route may leak
 * into the sitemap.
 */
describe("sitemap and robots consistency", () => {
  const entries = sitemap();
  const rules = robots();
  const disallowed = (Array.isArray(rules.rules) ? rules.rules : [rules.rules])
    .flatMap((rule) => {
      const value = rule?.disallow;
      if (!value) return [];
      return Array.isArray(value) ? value : [value];
    });

  it("publishes a non-empty sitemap", () => {
    expect(entries.length).toBeGreaterThan(20);
  });

  it("never lists a robots-disallowed path in the sitemap", () => {
    const offenders = entries.filter((entry) => {
      const path = entry.url.replace(siteUrl, "") || "/";
      return disallowed.some((rule) => path === rule || path.startsWith(`${rule}/`));
    });

    expect(offenders.map((entry) => entry.url)).toEqual([]);
  });

  it("keeps authenticated and token-bearing routes out of the sitemap", () => {
    // These render customer data or accept a token in the URL. Indexing them
    // exposes account surfaces and can burn single-use tokens via crawlers.
    const mustNotBeIndexed = [
      "/dashboard",
      "/evidence",
      "/reports",
      "/risk",
      "/suppliers",
      "/intelligence",
      "/executive",
      "/invite",
      "/password-reset",
      "/verify-email",
      "/onboarding",
    ];

    const paths = entries.map((entry) => entry.url.replace(siteUrl, "") || "/");
    for (const route of mustNotBeIndexed) {
      expect(paths, `${route} must not be in the sitemap`).not.toContain(route);
    }
  });

  it("emits absolute URLs with no double slashes", () => {
    for (const entry of entries) {
      expect(entry.url.startsWith("https://")).toBe(true);
      expect(entry.url.slice("https://".length)).not.toContain("//");
    }
  });

  it("declares the sitemap and host in robots.txt", () => {
    expect(rules.sitemap).toBe(`${siteUrl}/sitemap.xml`);
    expect(rules.host).toBe(siteUrl);
  });

  it("contains no duplicate URLs", () => {
    const urls = entries.map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("lists canonical public routes, not retired or redirecting aliases", () => {
    const paths = entries.map((entry) => entry.url.replace(siteUrl, ""));
    expect(paths).not.toContain("/demo");
    expect(paths).not.toContain("");
    expect(paths).not.toContain("/");
    expect(paths).not.toContain("/journal");
    expect(paths).not.toContain("/support");
  });

  it("lists every canonical public route", () => {
    const paths = entries.map((entry) => entry.url.replace(siteUrl, "") || "/");
    for (const route of publicRoutes.filter((item) => !["/", "/journal", "/support"].includes(item))) {
      expect(paths, `${route} should be in the sitemap`).toContain(route);
    }
  });
});

describe("pageMetadata canonical helper", () => {
  it("builds a relative canonical so metadataBase resolves it", () => {
    const meta = pageMetadata({ path: "/pricing", title: "T", description: "D" });
    expect(meta.alternates.canonical).toBe("/pricing");
    expect(meta.openGraph.url).toBe(`${siteUrl}/pricing`);
  });

  it("normalises a path given without a leading slash", () => {
    expect(pageMetadata({ path: "pricing", title: "T", description: "D" }).alternates.canonical).toBe("/pricing");
  });

  it("does not emit a trailing slash for the homepage", () => {
    expect(pageMetadata({ path: "/", title: "T", description: "D" }).openGraph.url).toBe(siteUrl);
  });

  it("can mark a page noindex for token-bearing routes", () => {
    const meta = pageMetadata({ path: "/invite", title: "T", description: "D", noIndex: true });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
