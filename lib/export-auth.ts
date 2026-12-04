import { NextResponse } from "next/server";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { entitlementJson } from "@/lib/http";

/**
 * Every customer export must pass the same entitlement gate before reading
 * workspace data or generating a file. Keeping the gate in one helper avoids
 * route-by-route drift.
 */
export async function enforceExportEntitlement(workspaceId: string): Promise<NextResponse | null> {
  try {
    await assertEntitlement(workspaceId, "export");
    return null;
  } catch (error) {
    if (error instanceof EntitlementError) return entitlementJson(error);
    throw error;
  }
}
