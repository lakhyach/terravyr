# Phase 2 — Terravyr Digital Twin Generator

## Architecture

```
scripts/blender/
├── __init__.py
├── build_twin.py              # Entry point with --scene argument
├── config.py                  # Deterministic config loader
├── yaml_loader.py             # YAML parser
├── exporter.py                # GLB export wrapper (Draco enabled)
├── manifest.py                # Manifest writer
├── validation.py              # Validation gates
├── scene.py                   # Scene factory (dispatches to generators)
│
├── generator/                 # Phase 2 procedural modules
│   ├── __init__.py
│   ├── terrain.py            # PHASE 2A
│   ├── roads.py              # PHASE 2B
│   ├── rail.py               # PHASE 2B
│   ├── districts.py          # PHASE 2C
│   ├── manufacturing.py      # PHASE 2D
│   ├── marine.py             # PHASE 2D
│   ├── utilities.py          # PHASE 2D
│   ├── vegetation.py         # PHASE 2D
│   ├── population.py         # PHASE 2E
│   └── lighting.py           # PHASE 2F
│
├── optimization.py            # PHASE 2F validators
└── config/                    # Frozen Phase 1 configs
    ├── masterplan.yaml
    ├── assets.yaml
    ├── roads.yaml
    ├── workers.yaml
    ├── districts.yaml
    ├── build_profiles.yaml
    ├── cameras.yaml
    └── export.yaml
```

## Usage

### Professional usage

```bash
python scripts/blender/build_twin.py --scene proof
python scripts/blender/build_twin.py --scene terrain
python scripts/blender/build_twin.py --scene roads
python scripts/blender/build_twin.py --scene rail
python scripts/blender/build_twin.py --scene districts
python scripts/blender/build_twin.py --scene manufacturing
python scripts/blender/build_twin.py --scene marine
python scripts/blender/build_twin.py --scene utilities
python scripts/blender/build_twin.py --scene vegetation
python scripts/blender/build_twin.py --scene population
python scripts/blender/build_twin.py --scene composite
```

### Debug modes

```bash
python scripts/blender/build_twin.py --scene debug-terrain
python scripts/blender/build_twin.py --scene debug-roads
python scripts/blender/build_twin.py --scene debug-rail
python scripts/blender/build_twin.py --scene debug-masterplan
```

### Profiles

```bash
python scripts/blender/build_twin.py --profile preview
python scripts/blender/build_twin.py --profile development
python scripts/blender/build_twin.py --profile production
python scripts/blender/build_twin.py --profile cinematic
```

## Scene selector

| Scene | Phase | Description |
|-------|-------|-------------|
| `proof` | Phase 1 | Deterministic proof scene — immutable |
| `terrain` | 2A/3A | Valley, hills, river, shoreline, port basin, lakes, wetlands, elevation |
| `debug-terrain` | 2A/3A | Wireframe terrain for layout validation |
| `roads` | 2B/3B | Primary, secondary, collector, ring, truck, container, parking, pedestrian roads |
| `debug-roads` | 2B/3B | Wireframe road graph |
| `rail` | 2B/3C | Main line, branches, sidings, sleepers, switches, signals, buffer stops |
| `debug-rail` | 2B/3C | Wireframe rail network |
| `districts` | 2C/3H | Bounding polygons with labels |
| `debug-masterplan` | 2C/3H | Wireframe district layout validation |
| `manufacturing` | 2D/3E | Factories, chimneys, tanks, production halls, loading docks |
| `warehouses` | 2D/3F | Warehouse clusters, loading courts, cross-docking |
| `marine` | 2D/3D | Cranes, containers, ships, container stacks |
| `utilities` | 2D/3G | Transmission towers, pipes, solar panels, substations |
| `vegetation` | 2D/3I | Trees, forests, grass, shrubs, landscaping, street lighting |
| `population` | 2E/3J | Workers, vehicles, ships with rich metadata |
| `lighting` | 2F/3K/4F | Sun, hemi fills, point lights, atmospheric effects |
| `composite` | Full | Terrain + roads + rail + districts + assets + population + vegetation + lighting |
| `phase4` | Phase 4 | Final polished scene with PBR, details, effects, optimized lighting profile, and camera preset |
| `debug-phase4-masterplan` | Phase 4 | Debug masterplan view for Phase 4 validation |

## Determinism guarantees

All modules use `seed`-derived RNG with unique offsets:
- Terrain: `seed + 0`
- Roads: `seed + 7001`
- Rail: `seed + 9001`
- Districts: `seed + 5001`
- Manufacturing: `seed + 3001`
- Marine: `seed + 6001`
- Utilities: `seed + 8001`
- Vegetation: `seed + 10001`
- Population: `seed + 11000`
- Lighting: `seed + 12001`

## Production safety

- `terravyr_twin.glb` is never touched.
- All exports write to `terravyr_twin_next.glb`.
- Phase 1 `--scene proof` remains the default.
