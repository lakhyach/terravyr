import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supplierCount = await getPrisma().supplier.count({ where: { workspaceId: user.workspaceId } });
  return NextResponse.json(
    { supplierCount },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
