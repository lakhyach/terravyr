# RC1-3 — Runtime Audit

## Artifacts Verified
- `public/terravyr_twin_next.metadata.json`
- `public/terravyr_twin_next.analytics.json`
- `public/terravyr_twin_next.routes.json`
- `public/terravyr_twin_next.incidents.json`
- `public/terravyr_twin_next.ai.json`
- `public/terravyr_twin_next.simulation.json`
- `public/terravyr_twin_next.camera_tours.json`
- `public/terravyr_twin_next.runtime_performance.json`
- `public/terravyr_twin_next.release.json`
- `public/terravyr_twin_next.manifest.json`

## Findings
### metadata.json
- Contains merged scene metadata and district intelligence.
- Object entries include id, district, type, subtype, assetKey, capacity, status, parent, dependencies, maintenanceIntervalDays, position.
- Cross-reference completeness: district ids map to districts config; object district strings map back to district intelligence.

### analytics.json
- Per-district metrics: throughput, utilization, congestion, occupancy, emissions, energy, maintenanceBacklog.
- Global summary included.

### routes.json
- Types present: truck, rail, worker, inspection, maintenance, emergency.
- Each route has id, type, source, destination, waypoints, status, averageSpeed, flowPerHour.

### incidents.json
- Incident structure: id, type, district, affectedSystems, severity, status, durationMinutes, kpiImpact, escalationPath.
- Severity and systems are deterministic and bounded.

### ai.json
- District context includes summary, capabilities, risks, dependencies, kpis.
- Global campus summary and globalRisks included.

### simulation.json
- Tick-aware district simulation placeholders for production, logistics, maintenance, inspections, inventory, utilities.
- Deterministic: regenerating with same seed yields same values.

### camera_tours.json
- Tours: executive_overview, manufacturing, port, warehouse, utilities, compliance, marketing.
- Each tour has deterministic keyframes with location, target, fov, durationSeconds.

### release.json
- Profile, scene, lighting profile, camera preset, seed, apiVersion, generatorVersion, artifact list, runtimeSummary.
- Present and well-formed.

### manifest.json
- Contains generatorVersion, seed, buildProfile, scene, phase, config hashes, model path, districts, cameras, statistics, validation, assetAudit.
- Deterministic config hash present per config file.

## Cross-Reference Validation
- District references in runtime artifacts use zone ids that exist in districts.yaml.
- Route waypoints are deterministic and based on district centers.
- Camera tours reference fixed districts and coordinates consistent with the scene.

## Conclusion
Runtime artifacts are complete, internally consistent, and deterministic. No missing domains, schema mismatches, or broken references were found in the current export paths.
