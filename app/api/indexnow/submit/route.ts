import { NextResponse } from "next/server";
import { z } from "zod";
import { publicRoutes } from "@/lib/public-content";
import { solutions } from "@/lib/solution-content";
import { siteUrl } from "@/lib/seo";

const submitSchema = z.object({
  urls: z.array(z.string().url()).min(1).max(10000).optional(),
});

function indexableUrls() {
  return [
    ...publicRoutes,
    "/solutions",
    ...solutions.map((solution) => `/solutions/${solution.slug}`),
    "/llms.txt",
    "/ai.txt",
  ].map((route) => `${siteUrl}${route === "/" ? "" : route}`);
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const expectedSecret = process.env.INDEXNOW_SUBMIT_SECRET;
  const key = process.env.INDEXNOW_KEY;

  if (!expectedSecret || !key) {
    return NextResponse.json(
      {
        ok: false,
        error: "IndexNow is not configured. Set INDEXNOW_KEY and INDEXNOW_SUBMIT_SECRET.",
      },
      { status: 503 },
    );
  }

  if (authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = submitSchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 422 });
  }

  const payload = {
    host: "terravyr.com",
    key,
    keyLocation: `${siteUrl}/indexnow-key.txt`,
    urlList: body.data.urls?.length ? body.data.urls : indexableUrls(),
  };

  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
  });

  return NextResponse.json(
    {
      ok: response.ok,
      status: response.status,
      submitted: payload.urlList.length,
    },
    { status: response.ok ? 200 : 502 },
  );
}
