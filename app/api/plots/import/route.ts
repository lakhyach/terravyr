import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, hasWorkspaceRole } from "@/lib/session";
import { getPrisma } from "@/lib/db";
import { assertEntitlement, EntitlementError } from "@/lib/entitlements";
import { invalidateWorkspaceDataCache } from "@/lib/workspace-data";
import { enforceRateLimit, RateLimitError } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

// ─── Validation schemas ───────────────────────────────────────────────────

const GeoJSONFeatureSchema = z.object({
  type: z.literal("Feature"),
  geometry: z.object({
    type: z.enum(["Point", "Polygon", "MultiPolygon"]),
    coordinates: z.unknown(),
  }),
  properties: z.record(z.string(), z.unknown()).nullable().optional(),
});

const GeoJSONCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(GeoJSONFeatureSchema),
});

const PlotImportSchema = z.object({
  supplierId: z.string().cuid("Invalid supplier ID"),
  source: z.enum(["geojson", "kml", "shapefile", "manual"]).default("geojson"),
  geojson: z.unknown().optional(),        // Raw GeoJSON FeatureCollection
  plots: z.array(z.object({              // Alternative: array of plot objects
    name: z.string().max(255).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    hectares: z.number().positive().max(1_000_000).optional(),
    crop: z.string().max(100).optional(),
    geojson: z.unknown().optional(),
  })).optional(),
});

// ─── Helpers ──────────────────────────────────────────────────────────────

/** Compute approximate area in hectares from a GeoJSON Polygon ring */
function approximateHectares(coordinates: number[][]): number {
  if (!coordinates || coordinates.length < 4) return 0;
  // Shoelace formula for approximate area (assumes small area, ignores projection)
  let area = 0;
  for (let i = 0; i < coordinates.length - 1; i++) {
    area += coordinates[i][0] * coordinates[i + 1][1];
    area -= coordinates[i + 1][0] * coordinates[i][1];
  }
  const squareDegrees = Math.abs(area) / 2;
  // 1 degree lat ≈ 111km, 1 degree lon ≈ 111km at equator
  // 1 sq degree ≈ 12,321 km² = 1,232,100 ha
  const hectares = squareDegrees * 1_232_100;
  return Math.round(hectares * 100) / 100;
}

/** Extract centroid from polygon coordinates */
function centroidFromPolygon(coordinates: number[][]): [number, number] {
  const validPts = coordinates.filter(c => c.length >= 2);
  if (validPts.length === 0) return [0, 0];
  const lat = validPts.reduce((s, c) => s + c[1], 0) / validPts.length;
  const lon = validPts.reduce((s, c) => s + c[0], 0) / validPts.length;
  return [lat, lon];
}

// ─── POST /api/plots/import ───────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Auth
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasWorkspaceRole(user, ["analyst"])) {
    return NextResponse.json({ error: "Analyst access is required to import plots." }, { status: 403 });
  }

  // Rate limit
  try {
    await enforceRateLimit(`plots-import:${user.workspaceId}`, 5, 60);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    throw e;
  }

  const prisma = getPrisma();

  // Parse body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = PlotImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }

  const { supplierId, source, geojson, plots: plotsInput } = parsed.data;

  // Verify supplier belongs to workspace
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, workspaceId: user.workspaceId },
    select: { id: true, name: true, commodity: true },
  });
  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

  // Check entitlement for plot count
  try {
    await assertEntitlement(user.workspaceId, "plot");
  } catch (e) {
    if (e instanceof EntitlementError) {
      return NextResponse.json({ error: "Plot limit reached", code: "plan_limit_reached" }, { status: 402 });
    }
    throw e;
  }

  const plotsToCreate: Array<{
    workspaceId: string;
    supplierId: string;
    polygonSource: string;
    latitude?: number;
    longitude?: number;
    hectares?: number;
    calculatedHectares?: number;
    crop?: string;
    geojson?: unknown;
    boundaryVerified: boolean;
  }> = [];

  // ─── Parse GeoJSON FeatureCollection ─────────────────────────────────
  if (geojson) {
    const collection = GeoJSONCollectionSchema.safeParse(geojson);
    if (!collection.success) {
      return NextResponse.json({ error: "Invalid GeoJSON format" }, { status: 422 });
    }

    for (const feature of collection.data.features) {
      const props = feature.properties ?? {};
      const geomType = feature.geometry.type;
      const coords = feature.geometry.coordinates as number[][][] | number[][][][];

      let lat: number | undefined;
      let lon: number | undefined;
      let hectares: number | undefined;

      if (geomType === "Point") {
        const ptCoords = coords as unknown as number[];
        lon = ptCoords[0];
        lat = ptCoords[1];
      } else if (geomType === "Polygon") {
        const ring = (coords as number[][][])[0];
        const centroid = centroidFromPolygon(ring);
        lat = centroid[0];
        lon = centroid[1];
        hectares = approximateHectares(ring);
      } else if (geomType === "MultiPolygon") {
        const firstRing = (coords as number[][][][])[0][0];
        const centroid = centroidFromPolygon(firstRing);
        lat = centroid[0];
        lon = centroid[1];
        hectares = approximateHectares(firstRing);
      }

      plotsToCreate.push({
        workspaceId: user.workspaceId,
        supplierId,
        polygonSource: source,
        latitude: lat,
        longitude: lon,
        hectares: hectares ?? (props.area_ha ? Number(props.area_ha) : undefined),
        calculatedHectares: hectares,
        crop: String(props.crop ?? props.commodity ?? supplier.commodity ?? "Unknown"),
        geojson: feature.geometry,
        boundaryVerified: false,
      });
    }
  }

  // ─── Parse manual plots array ─────────────────────────────────────────
  if (plotsInput && plotsInput.length > 0) {
    for (const plot of plotsInput) {
      plotsToCreate.push({
        workspaceId: user.workspaceId,
        supplierId,
        polygonSource: source,
        latitude: plot.latitude,
        longitude: plot.longitude,
        hectares: plot.hectares,
        crop: plot.crop ?? supplier.commodity ?? "Unknown",
        geojson: plot.geojson ?? null,
        boundaryVerified: false,
      });
    }
  }

  if (plotsToCreate.length === 0) {
    return NextResponse.json({ error: "No valid plots found in import data" }, { status: 422 });
  }

  // Batch create plots (max 500 per import)
  const batch = plotsToCreate.slice(0, 500);

  const created = await prisma.$transaction(
    batch.map(p =>
      prisma.plot.create({
        data: {
          workspaceId: p.workspaceId,
          supplierId: p.supplierId,
          polygonSource: p.polygonSource,
          latitude: p.latitude ?? 0,
          longitude: p.longitude ?? 0,
          hectares: p.hectares ?? 0,
          calculatedHectares: p.calculatedHectares ?? null,
          crop: p.crop ?? "Unknown",
          geojson: p.geojson ?? undefined,
          boundaryVerified: false,
          deforestationRisk: "unknown",
          evidenceStatus: "incomplete",
        },
        select: { id: true },
      })
    )
  );

  // Audit log
  await prisma.auditLog.create({
    data: {
      workspaceId: user.workspaceId,
      action: "plots.imported",
      entity: "plot",
      metadata: {
        supplierId,
        count: created.length,
        source,
        importedBy: user.id,
      },
    },
  });

  await invalidateWorkspaceDataCache(user.workspaceId);

  return NextResponse.json({
    success: true,
    imported: created.length,
    skipped: plotsToCreate.length - created.length,
    plotIds: created.map(p => p.id),
  });
}
