# Terravyr Operational Intelligence View — Phase 6 Documentation

## Runtime API

- Versioned interface: `scripts/blender/runtime/api/layer.py`
- Domains: metadata, districtIntelligence, routes, analytics, incidents, simulation, ai, cameraTours, runtimePerformance
- Consumers: React viewer, diagnostics dashboard, adapters

## Artifact Schema

- `terravyr_twin_next.glb` — Blender-generated scene
- `terravyr_twin_next.manifest.json` — build profile, scene, phase, validation, statistics, assetAudit
- `terravyr_twin_next.metadata.json` — object metadata merged with district intelligence
- `terravyr_twin_next.analytics.json` — throughput, utilization, congestion, occupancy, emissions, energy, maintenanceBacklog
- `terravyr_twin_next.routes.json` — truck, rail, worker, inspection, maintenance, emergency routes
- `terravyr_twin_next.incidents.json` — simulated incidents with KPI impact
- `terravyr_twin_next.ai.json` — AI-readable district context
- `terravyr_twin_next.simulation.json` — deterministic simulation placeholders
- `terravyr_twin_next.camera_tours.json` — deterministic camera tour keyframes

## Build Pipeline

```bash
python scripts/export_runtime_data.py --profile development
python scripts/blender/build_twin.py --scene phase5 --lighting-profile midday --camera-preset dashboard
python scripts/blender/runtime/validation.py
python scripts/tests/phase6.py
```

## Adapters

- ERP, MES, TMS, IoT deterministic mocks under `scripts/blender/runtime/adapters/`
- Same interface as future production connectors

## Security & Integrity

- Deterministic config hash
- Manifest phase and scene validation
- Runtime artifact presence checks in `scripts/blender/runtime/validation.py`
- Phase 6 tests in `scripts/tests/phase6.py`
