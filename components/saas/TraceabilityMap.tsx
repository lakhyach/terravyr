"use client";

import { useState, useEffect, useRef } from "react";
import { MapPin, AlertTriangle, ChevronRight, Layers, X, Info } from "lucide-react";
import type { PlotRecord, SupplierRecord } from "@/lib/workspace-data";

type TraceabilityMapProps = {
  plots: PlotRecord[];
  suppliers: SupplierRecord[];
  showDeforestationOverlay?: boolean;
  height?: string;
};

type MapLibreMap = {
  remove(): void;
  on(event: string, handler: (...args: unknown[]) => void): void;
  on(event: string, layerId: string, handler: (...args: unknown[]) => void): void;
  addLayer(layer: Record<string, unknown>): void;
  getLayer(id: string): unknown;
  addSource(id: string, source: Record<string, unknown>): void;
  getSource(id: string): unknown;
  flyTo(options: { center: [number, number]; zoom: number; speed?: number }): void;
  resize(): void;
};

function riskColor(risk: string): string {
  const r = risk.toLowerCase();
  if (r === "critical") return "#dc2626";
  if (r === "high") return "#ea580c";
  if (r === "medium") return "#ca8a04";
  if (r === "low") return "#16a34a";
  return "#6b7280"; // Unassessed
}

function riskBadge(risk: string): string {
  const r = risk.toLowerCase();
  if (r === "critical") return "bg-red-100 text-red-800";
  if (r === "high") return "bg-orange-100 text-orange-800";
  if (r === "medium") return "bg-yellow-100 text-yellow-800";
  if (r === "low") return "bg-green-100 text-green-800";
  return "bg-zinc-100 text-zinc-500";
}

type SelectedPlot = PlotRecord & { supplierName?: string };

export function TraceabilityMap({ plots, suppliers, height = "600px" }: TraceabilityMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [selectedPlot, setSelectedPlot] = useState<SelectedPlot | null>(null);
  const [showList, setShowList] = useState(false);
  const [filterRisk, setFilterRisk] = useState<string>("All");

  const supplierMap = new Map(suppliers.map((s) => [s.id, s.name]));

  useEffect(() => {
    if (!mapContainer.current) return;

    let isMounted = true;

    async function initMap() {
      try {
        // Dynamic import so MapLibre doesn't run server-side
        const maplibregl = await import("maplibre-gl");
        await import("maplibre-gl/dist/maplibre-gl.css");
        // MapLibre v6 is ESM-only; under a bundler it cannot resolve its module
        // worker via import.meta.url. Self-host the worker asset (same-origin,
        // satisfies the enforced CSP which blocks blob workers).
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

        if (!mapContainer.current || !isMounted) return;

        const map = new maplibregl.Map({
          container: mapContainer.current,
          style: "https://tiles.openfreemap.org/styles/liberty",
          center: [20, 5], // Centre on commodity-rich tropics
          zoom: 2,
          attributionControl: false,
        }) as unknown as MapLibreMap;

        let hasLoaded = false;
        map.on("error", () => {
          // A failed style/tile provider should leave users with the plot list,
          // not an infinite loading state. Ignore recoverable tile errors after
          // the base map has rendered.
          if (isMounted && !hasLoaded) {
            setMapError("Map data is temporarily unavailable. Showing the plot list is still possible.");
          }
        });

        map.on("load", () => {
          if (!isMounted) return;
          hasLoaded = true;
          setMapError(null);
          setMapLoaded(true);

          // Build GeoJSON from plots
          const features = plots
            .filter((p) => p.latitude && p.longitude)
            .map((p) => ({
              type: "Feature",
              properties: {
                id: p.id,
                supplierId: p.supplierId,
                supplierName: supplierMap.get(p.supplierId) || "Unknown",
                crop: p.crop,
                deforestationRisk: p.deforestationRisk,
                hectares: p.hectares,
                evidenceStatus: p.evidence,
                color: riskColor(p.deforestationRisk),
              },
              geometry: {
                type: "Point",
                coordinates: [p.longitude, p.latitude],
              },
            }));

          const geojsonSource = {
            type: "geojson",
            data: {
              type: "FeatureCollection",
              features,
            },
            cluster: true,
            clusterMaxZoom: 9,
            clusterRadius: 40,
          };

          if (!map.getSource("plots")) {
            map.addSource("plots", geojsonSource);
          }

          // Cluster circles
          if (!map.getLayer("clusters")) {
            map.addLayer({
              id: "clusters",
              type: "circle",
              source: "plots",
              filter: ["has", "point_count"],
              paint: {
                "circle-color": "#052e16",
                "circle-radius": ["step", ["get", "point_count"], 18, 10, 26, 50, 34],
                "circle-opacity": 0.85,
              },
            });
          }

          // Cluster count labels
          if (!map.getLayer("cluster-count")) {
            map.addLayer({
              id: "cluster-count",
              type: "symbol",
              source: "plots",
              filter: ["has", "point_count"],
              layout: {
                "text-field": "{point_count_abbreviated}",
                "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
                "text-size": 12,
              },
              paint: { "text-color": "#ffffff" },
            });
          }

          // Individual plot markers
          if (!map.getLayer("unclustered-point")) {
            map.addLayer({
              id: "unclustered-point",
              type: "circle",
              source: "plots",
              filter: ["!", ["has", "point_count"]],
              paint: {
                "circle-color": ["get", "color"],
                "circle-radius": 8,
                "circle-stroke-width": 2,
                "circle-stroke-color": "#ffffff",
                "circle-opacity": 0.9,
              },
            });
          }

          // Click handler for individual plots
          map.on("click", "unclustered-point", (e: unknown) => {
            const event = e as { features?: Array<{ properties: Record<string, unknown> }> };
            const feature = event.features?.[0];
            if (!feature) return;
            const props = feature.properties;
            const plot = plots.find((p) => p.id === props.id);
            if (plot) {
              setSelectedPlot({ ...plot, supplierName: String(props.supplierName) });
            }
          });
        });

        mapRef.current = map;
      } catch {
        if (isMounted) {
          setMapError("Map could not be loaded. Showing list view.");
        }
      }
    }

    // Let React finish hydrating this client boundary before MapLibre mutates
    // the map container's DOM. The short delay avoids a production-only race
    // where the canvas/controls are inserted while React is still reconciling.
    const initTimer = window.setTimeout(() => void initMap(), 100);

    return () => {
      isMounted = false;
      window.clearTimeout(initTimer);
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredPlots = filterRisk === "All"
    ? plots
    : plots.filter((p) => p.deforestationRisk === filterRisk);

  const riskCounts = {
    Critical: plots.filter((p) => p.deforestationRisk === "Critical").length,
    High: plots.filter((p) => p.deforestationRisk === "High").length,
    Medium: plots.filter((p) => p.deforestationRisk === "Medium").length,
    Low: plots.filter((p) => p.deforestationRisk === "Low").length,
    Unassessed: plots.filter((p) => !["Critical", "High", "Medium", "Low"].includes(p.deforestationRisk)).length,
    Estimated: plots.filter((p) => p.gfwSource === "estimated").length,
    SatelliteGFW: plots.filter((p) => p.gfwSource === "gfw_api").length,
  };

  return (
    <div className="overflow-hidden rounded-sm border border-zinc-200 bg-white">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
        <div className="flex items-center gap-3">
          <MapPin className="size-4 text-green-800" />
          <span className="text-sm font-semibold text-zinc-900">Geospatial Traceability</span>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
            {plots.length} plots
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterRisk}
            onChange={(e) => setFilterRisk(e.target.value)}
            className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none"
          >
            <option>All</option>
            <option>Critical</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
          <button
            type="button"
            onClick={() => setShowList(!showList)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              showList ? "border-green-200 bg-green-50 text-green-800" : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            <Layers className="size-3.5" />
            List view
          </button>
        </div>
      </div>

      {/* Risk legend */}
      <div className="flex items-center gap-4 overflow-x-auto border-b border-zinc-100 px-5 py-2">
        {Object.entries(riskCounts).map(([risk, count]) => count > 0 && (
          <button
            key={risk}
            type="button"
            onClick={() => setFilterRisk(filterRisk === risk ? "All" : risk)}
            className={`flex items-center gap-1.5 text-xs font-medium transition ${filterRisk === risk ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
          >
            <div className="size-2.5 rounded-full" style={{ backgroundColor: riskColor(risk) }} />
            <span>{risk} ({count})</span>
          </button>
        ))}
      </div>

      {/* Map container */}
      {!showList && (
        <div className="relative" style={{ height }}>
          <div ref={mapContainer} className="size-full" />

          {mapError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-50">
              <AlertTriangle className="size-8 text-amber-500" />
              <p className="text-sm font-medium text-zinc-600">{mapError}</p>
              <button
                type="button"
                onClick={() => setShowList(true)}
                className="rounded-full bg-green-950 px-4 py-2 text-xs font-bold text-white"
              >
                Show list view
              </button>
            </div>
          )}

          {!mapLoaded && !mapError && (
            <div className="absolute inset-0 flex items-center justify-center bg-zinc-50">
              <div className="flex items-center gap-3 text-sm text-zinc-500">
                <div className="size-4 animate-spin rounded-full border-2 border-green-800 border-t-transparent" />
                Loading map…
              </div>
            </div>
          )}

          {/* Selected plot card */}
          {selectedPlot && (
            <div className="absolute bottom-6 left-1/2 z-10 w-80 -translate-x-1/2 rounded-xl bg-white p-4 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-zinc-900">{selectedPlot.supplierName}</p>
                  <p className="text-xs text-zinc-500">{selectedPlot.crop} · {selectedPlot.hectares} ha</p>
                </div>
                <button type="button" onClick={() => setSelectedPlot(null)} className="text-zinc-400 hover:text-zinc-700">
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-3 flex gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${riskBadge(selectedPlot.deforestationRisk)}`}>
                  {selectedPlot.deforestationRisk} risk
                </span>
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600">
                  Evidence: {selectedPlot.evidence}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* List view */}
      {showList && (
        <div className="divide-y divide-zinc-100" style={{ maxHeight: height, overflowY: "auto" }}>
          {filteredPlots.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-sm text-zinc-400">
              <Info className="mb-3 size-8" />
              No plots match the current filter.
            </div>
          )}
          {filteredPlots.map((plot) => (
            <div key={plot.id} className="flex items-center justify-between px-5 py-4 hover:bg-zinc-50">
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  {supplierMap.get(plot.supplierId) || "Unknown supplier"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {plot.crop} · {plot.hectares} ha · {plot.latitude.toFixed(4)}°, {plot.longitude.toFixed(4)}°
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${riskBadge(plot.deforestationRisk)}`}>
                  {plot.deforestationRisk}
                </span>
                <ChevronRight className="size-4 text-zinc-300" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
