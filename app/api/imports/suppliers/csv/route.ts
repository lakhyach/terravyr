import { NextRequest, NextResponse } from "next/server";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { getPrisma, withDatabaseRetry } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { InfrastructureError } from "@/lib/env";
import { entitlementJson, infrastructureJson, jsonError } from "@/lib/http";
import { publishRealtime } from "@/lib/realtime";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

const MAX_SUPPLIER_IMPORT_ROWS = 500;

const supplierRowSchema = z.object({
  name: z.string().trim().min(2),
  country: z.string().trim().min(2),
  commodity: z.string().trim().min(2),
});

type SupplierImportRow = z.infer<typeof supplierRowSchema>;

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!hasWorkspaceRole(user, ["analyst"])) return jsonError("Analyst access is required.", 403);
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.includes("text/csv") && !contentType.includes("application/csv")) {
      return jsonError("Supplier import requires a text/csv request body.", 415);
    }

    const csv = await request.text();
    const parsedRows = parseSupplierCsv(csv);

    if (parsedRows.rows.length > MAX_SUPPLIER_IMPORT_ROWS) {
      return jsonError(`Supplier import is limited to ${MAX_SUPPLIER_IMPORT_ROWS} rows per request.`, 413);
    }

    const validRows: SupplierImportRow[] = [];
    const errors = parsedRows.errors;

    parsedRows.rows.forEach((row, index) => {
      const parsed = supplierRowSchema.safeParse(row);
      if (parsed.success) {
        validRows.push(parsed.data);
      } else {
        errors.push({
          row: index + 2,
          message: "name, country, and commodity are required.",
        });
      }
    });

    if (!validRows.length) {
      return NextResponse.json({ created: [], errors }, { status: 422 });
    }

    const prisma = getPrisma();
    await assertEntitlement(user.workspaceId, "supplier", validRows.length);

    const created = await withDatabaseRetry(
      () =>
        prisma.$transaction(async (transaction) => {
          const suppliers = await transaction.supplier.createManyAndReturn({
            data: validRows.map((row) => ({
              workspaceId: user.workspaceId,
              name: row.name,
              country: row.country,
              commodity: row.commodity,
              risk: "Unassessed",
              status: "INVITED",
              evidencePct: 0,
            })),
            select: {
              id: true,
              name: true,
              country: true,
              commodity: true,
              status: true,
              risk: true,
              evidencePct: true,
            },
          });

          await transaction.auditLog.create({
            data: {
              workspaceId: user.workspaceId,
              userId: user.id,
              action: "supplier.bulk_imported",
              entity: "supplier",
              metadata: {
                count: suppliers.length,
                errors: errors.length,
                source: "csv",
              },
            },
          });

          return suppliers;
        }),
      { label: "supplier-csv-import" },
    );

    await publishRealtime({
      workspaceId: user.workspaceId,
      type: "supplier.bulk_imported",
      payload: { created: created.length, errors: errors.length },
      occurredAt: new Date().toISOString(),
    });

    return NextResponse.json({ created, errors }, { status: errors.length ? 207 : 201 });
  } catch (error) {
    if (error instanceof InfrastructureError) return infrastructureJson(error);
    if (error instanceof EntitlementError) return entitlementJson(error);
    console.error(error);
    return NextResponse.json({ error: "Supplier CSV import failed." }, { status: 500 });
  }
}

function parseSupplierCsv(csv: string) {
  try {
    return {
      rows: parse(csv, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as Array<Record<string, string>>,
      errors: [] as Array<{ row: number; message: string }>,
    };
  } catch (error) {
    return {
      rows: [],
      errors: [
        {
          row: 1,
          message: error instanceof Error ? error.message : "CSV parsing failed.",
        },
      ],
    };
  }
}
