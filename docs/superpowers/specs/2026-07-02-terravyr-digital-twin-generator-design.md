# Terravyr Digital Twin Generator Design

Date: 2026-07-02
Status: Approved architecture, ready for implementation planning

## Goal

Build a next-generation Terravyr industrial digital twin that is visually inspired by the provided photoreal reference: a dense, cinematic industrial valley with terrain, river, port, rail, roads, manufacturing, logistics, utilities, water treatment, administration, employee facilities, workers, vehicles, smoke, water, vegetation, and overlays.

This is an original Terravyr implementation. The reference image is a visual target, not a source asset package. The current production twin remains available until the new build is objectively better.

## Non-Goals

- Do not attempt to clone unavailable proprietary source files, meshes, camera rigs, lighting rigs, or materials from the reference image.
- Do not overwrite `public/terravyr_twin.glb` during generator development.
- Do not generate roads, districts, terrain, buildings, or other physical layout in React.
- Do not make React responsible for fixing upstream asset, pivot, scale, layout, or material problems.

## Architecture

Blender is the single source of truth for the physical world. React is the digital twin viewer.

```text
Blender generator
  -> terrain, water, roads, rail, port, districts, assets
  -> vegetation, workers, vehicles, lights, smoke, animation
  -> instancing, LODs, optimization, validation, GLB export
  -> public/terravyr_twin_next.glb

React viewer
  -> load GLB
  -> play animation
  -> frame camera
  -> labels, selection, hover, click
  -> analytics overlays, heatmaps, risk indicators, AI highlights
```

## Production Safety

The project keeps two models side by side:

```text
public/terravyr_twin.glb       production model, currently used by the app
public/terravyr_twin_next.glb  next-generation model generated in parallel
public/terravyr_twin_next.manifest.json  metadata for the generated model
```

The app continues using the production model until the new model passes visual, runtime, and performance comparison. Promotion is a deliberate step, not an automatic export side effect.

## Digital Twin Manifest

Every GLB export produces a machine-readable manifest next to the model:

```text
public/terravyr_twin_next.glb
public/terravyr_twin_next.manifest.json
```

The manifest is required for QA, debugging, version tracking, promotion decisions, and future runtime features. It records the generator version, config versions, build profile, districts, cameras, validation results, statistics, budgets, and export paths.

Example:

```json
{
  "generatorVersion": "2.0.0",
  "exportTime": "2026-07-02T00:00:00.000Z",
  "seed": 123456,
  "buildProfile": "development",
  "config": {
    "masterplan.yaml": {
      "version": "2026.07.02",
      "sha256": "..."
    },
    "assets.yaml": {
      "version": "2026.07.02",
      "sha256": "..."
    },
    "roads.yaml": {
      "version": "2026.07.02",
      "sha256": "..."
    },
    "workers.yaml": {
      "version": "2026.07.02",
      "sha256": "..."
    }
  },
  "model": "public/terravyr_twin_next.glb",
  "districts": {
    "manufacturing": true,
    "warehouse": true,
    "port": true,
    "rail": true
  },
  "statistics": {
    "nodes": 0,
    "materials": 0,
    "textures": 0,
    "animations": 0,
    "fileSizeMB": 0
  },
  "validation": {
    "passed": true,
    "errors": [],
    "warnings": []
  }
}
```

## Proposed File Structure

```text
scripts/blender/
  build_twin.py
  config.py
  scene.py
  terrain.py
  roads.py
  rail.py
  port.py
  manufacturing.py
  warehouse.py
  utilities.py
  administration.py
  employees.py
  landscaping.py
  vegetation.py
  traffic.py
  workers.py
  materials.py
  lighting.py
  optimization.py
  validation.py
  animation.py
  exporter.py
  assets.py
  manifest.py
  ids.py
  road_graph.py
  cameras.py
  districts/
    manufacturing.py
    warehouse.py
    rail.py
    port.py
    utilities.py
    water.py
    hq.py
    employee.py
    security.py

scripts/blender/config/
  masterplan.yaml
  districts.yaml
  roads.yaml
  vegetation.yaml
  assets.yaml
  traffic.yaml
  workers.yaml
  export.yaml
  build_profiles.yaml
  cameras.yaml
```

`build_twin.py` becomes orchestration only. Physical placement and generation are data-driven through config files and district modules.

## Deterministic Rebuilds

Every build uses an explicit generator seed from configuration:

```yaml
generator:
  seed: 123456
```

All procedural generation, stable ID assignment, density variation, traffic spawning, worker placement, vegetation scatter, and proof-scene generation must use deterministic random sources derived from this seed. The manifest records the seed so a generated scene can be reproduced exactly when code, config, and source assets match.

## Configuration Versioning

Each major configuration file has an explicit version and a computed content hash in the manifest. At minimum, the manifest records versions and SHA-256 hashes for:

- `masterplan.yaml`
- `assets.yaml`
- `roads.yaml`
- `workers.yaml`
- `districts.yaml`
- `build_profiles.yaml`
- `cameras.yaml`
- `export.yaml`

This distinguishes code changes from configuration changes during visual regression review and promotion decisions.

## Data Flow

```text
Read config
  -> initialize scene
  -> load asset registry
  -> select build profile
  -> reserve stable ID namespaces
  -> generate terrain, rivers, coastline, wetlands, forests
  -> generate road graph, rail, port, utility corridors, pedestrian paths
  -> generate districts
  -> assign district metadata
  -> populate registered assets
  -> classify static and dynamic objects
  -> spawn workers and vehicles
  -> bake animation
  -> apply lighting and atmosphere
  -> optimize
  -> validate against explicit gates
  -> export terravyr_twin_next.glb
  -> export terravyr_twin_next.manifest.json
  -> compare reference/current/new
```

## Master Plan

The campus is generated from a coherent industrial park plan, not random placement. The target composition is:

```text
Forested hills and river backdrop
  -> power, utilities, water treatment
  -> manufacturing core
  -> administration / operations HQ
  -> warehouse and logistics
  -> container terminal and port
  -> rail yard
  -> employee campus, security, entrance
```

Everything connects through primary boulevard, secondary roads, truck/service roads, rail, utility corridors, pipe bridges, drainage, pedestrian paths, parking, and landscape buffers.

## Static And Dynamic World Split

The generator classifies every object as static or dynamic.

Static world:

- terrain
- roads
- rail beds and fixed rail infrastructure
- buildings
- pipes and utility corridors
- vegetation
- fixed lights and props
- water surfaces when exported as static mesh

Dynamic world:

- workers
- vehicles
- forklifts
- trains
- ships and boats
- smoke and steam proxies
- animated warning lights
- animated doors, conveyors, cranes, pumps, turbines, and similar operating assets

This split is required for baking, instancing, LODs, animation export, future streaming, future physics, and runtime filtering.

## Stable IDs

Every generated object receives a stable ID from a reserved namespace. IDs are deterministic for a given config and seed.

Examples:

```text
HQ_001
ROAD_024
TREE_1003
TRUCK_041
PIPE_225
WORKER_PORT_018
DISTRICT_MANUFACTURING
```

Stable IDs enable object selection, analytics, live telemetry, AI agent references, digital twin updates, manifest reporting, and regression comparison. Duplicate IDs are a critical validation failure.

## District Metadata

Every district receives metadata in config and in the exported manifest. React should be able to highlight, filter, and inspect districts without reverse-engineering mesh names.

Example:

```yaml
manufacturing:
  id: manufacturing
  zone: industrial
  center:
    x: 20
    y: 60
  radius: 80
  workers: 320
  vehicles: 60
  risk: medium
  staticIdPrefix: MFG
  dynamicIdPrefix: MFG_DYN
```

Metadata includes ID, zone, center, radius or bounds, expected workers, expected vehicles, risk level, owner module, static/dynamic ID prefixes, and optional tags.

## Build Profiles

The generator supports named build profiles without changing Python placement code:

- `preview`: fastest export, low density, small textures, minimal animation, useful for layout iteration.
- `development`: balanced density and quality for browser QA.
- `production`: optimized web export intended for app promotion.
- `cinematic`: highest-quality Blender scene and render/export target, not necessarily web-budget safe.

Profiles control texture size, LOD settings, vegetation density, worker count, vehicle count, animation density, smoke/water detail, compression, render settings, validation budgets, and whether expensive baking steps run.

## Module Contracts

Each generator module exposes a stable interface:

```python
def build(scene, config, assets, context):
    ...
```

Each module owns one responsibility:

- `terrain.py`: heightfield, mountains, coastline, river, wetlands, base ground materials.
- `roads.py`: primary boulevard, secondary roads, roundabouts, truck roads, lane markings, sidewalks.
- `rail.py`: sidings, freight trains, maintenance depot, cranes, signals.
- `port.py`: quay, ships, cranes, containers, gates, customs and inspection.
- `manufacturing.py`: production halls, reactors, silos, conveyors, chimneys, cooling, pipe bridges.
- `warehouse.py`: loading docks, truck court, logistics offices, forklift zones.
- `utilities.py`: substation, transformers, switch yard, cooling towers, solar, wind, batteries.
- `administration.py`: HQ, visitor parking, security, landscaping, helipad/fountain where configured.
- `employees.py`: cafeteria, clinic, recreation, parking, sports, paths.
- `vegetation.py`: forests, street trees, wetlands, shrubs, rocks, river vegetation.
- `workers.py`: role-based workers with home positions, paths, animation, speed, shift, variation.
- `traffic.py`: cars, trucks, tankers, forklifts, locomotives, ships, boats, parking and path animation.
- `lighting.py`: HDRI, sun, sky, volumetrics, fog, bloom assumptions, filmic/ACES setup.
- `optimization.py`: mesh instancing, duplicate removal, texture resizing, material consolidation, LODs, Draco.
- `validation.py`: explicit validation gates, severity levels, export blocking, and report generation.
- `exporter.py`: GLB export and validation.
- `manifest.py`: model metadata, statistics, validation output, district metadata, camera presets, and build provenance.
- `ids.py`: stable ID generation, namespace reservation, duplicate detection, and deterministic naming.
- `road_graph.py`: road graph, intersections, lanes, connections, parking entrances, truck paths, and service routes.
- `cameras.py`: Blender camera presets and exported camera metadata for React.

## Asset Registry

Placement code uses semantic asset keys, not direct file paths.

Example:

```yaml
factory_large:
  path: public/models/kit/industrial/building-5.glb
  category: factories
  license: local/known
  author: local
  source: public/models/kit/industrial/building-5.glb
  polycount: 0
  textureBudget: 1024
  target_axis: z
  target_size: 20
  collision: none
  animation: false
  physics: static
  tags:
    - industrial
    - building
  lod:
    high: public/models/kit/industrial/building-5.glb
    medium: null
    low: null
  variants:
    - factory_large_a
    - factory_large_b
```

Later, `factory_large` can point to a higher-quality asset without changing district placement code.

Asset categories:

- factories
- warehouses
- offices
- cooling
- substation
- water
- pipes
- cranes
- ships
- trains
- trucks
- forklifts
- containers
- workers
- vegetation
- roads
- lights
- props

Registry entries include LOD paths, license, author, source URL or local path, polycount when known, texture budget, collision mode, animation availability, physics category, tags, target scale, orientation, and variants.

## Asset Failure Policy

Each asset registry entry declares whether the asset is required and may optionally name a fallback asset key.

Example:

```yaml
factory_large:
  path: public/models/kit/industrial/building-5.glb
  required: true
  fallback: factory_medium

decorative_flower_bed:
  path: public/models/plants/periwinkle/periwinkle_plant_2k.gltf
  required: false
  fallback: shrub_small
```

Failure behavior:

- Required asset missing and no valid fallback: critical validation failure.
- Required asset missing with valid fallback: use fallback, record warning in manifest.
- Optional asset missing and no fallback: skip asset, record warning in manifest.
- Optional asset missing with valid fallback: use fallback, record warning in manifest.

This policy must be implemented centrally in the asset registry so district modules behave consistently.

## Road Graph

Roads are generated from a graph, not one-off placement calls.

The road graph defines:

- nodes and intersections
- road segments
- lanes
- lane markings
- turn connections
- roundabouts
- pedestrian crossings
- parking entrances
- truck routes
- emergency/service routes
- container access paths

Workers and vehicles consume graph paths for movement. District modules attach to the graph instead of inventing isolated roads.

## Worker AI Metadata

Workers are generated with operational metadata, not only walking animation.

Each worker includes:

- stable ID
- role
- department
- shift
- home position
- active destination
- lunch or break zone
- idle behavior
- emergency route
- speed variation
- animation clip set
- district association

React can later visualize operations, shift changes, emergencies, risk exposure, and AI explanations using this metadata.

## Camera Presets

Blender defines camera presets and exports them in the manifest for React to use.

Initial presets:

- `hero`
- `overview`
- `operations`
- `port`
- `rail`
- `manufacturing`
- `inspection`
- `security`

Each preset includes position, target, focal length or FOV, clipping bounds, recommended label visibility, and optional transition duration. React may use these presets for camera transitions, guided tours, and analytics views.

## Materials

Every visible asset should use PBR material assumptions where available:

- albedo/base color
- normal
- roughness
- metallic
- ambient occlusion
- displacement when useful for Blender renders

Core material families include concrete, asphalt, steel, paint, glass, rubber, rust, dirt, grass, water, roof, and metal. Texture size and material consolidation are controlled by export config so the web model remains practical.

## Animation And Living World

The living world is generated in Blender, then exported as baked animation clips:

- workers walking between role-specific home positions and job paths
- forklifts moving between warehouse, containers, and loading docks
- trucks entering, parking, loading, and exiting
- trains moving through sidings
- ships and port equipment where practical
- wind turbines, smoke/steam, pumps, conveyors, warning lights, and water motion proxies

React only plays these clips and can control timeline state.

## Optimization And Validation

Every export runs automated cleanup:

- mesh instancing for repeated assets
- static mesh joining where safe
- duplicate material removal
- configurable texture resizing
- LOD generation for heavy or repeated assets where appropriate
- animation simplification
- tangent generation where required
- Draco compression
- GLB validation
- basic export metrics: file size, object count, material count, texture count, animation count

## Validation Gates

Validation gates are explicit and severity-based. Critical failures block export or promotion.

Critical gates:

- no duplicate stable IDs
- no missing asset registry entries
- no missing textures required by selected profile
- no broken material node trees
- no invalid pivots for dynamic or selectable objects
- no severe scale outliers
- no floating major assets
- no major terrain intersections
- no broken road graph connections
- no invalid animation clips
- GLB validator passes
- file size stays within selected profile budget
- estimated memory stays within selected profile budget

Warning gates:

- optional texture missing with fallback material
- excessive material count
- excessive draw-call estimate
- sparse district density
- noncritical road gap
- noncritical asset clipping
- camera preset target partially occluded

Validation output is written to the manifest and to logs. Critical validation failures prevent promotion and should fail the automated build command.

## Runtime Integration

`IndustrialModelScene` remains simple:

- load `terravyr_twin.glb` or `terravyr_twin_next.glb`
- optionally load `terravyr_twin_next.manifest.json`
- configure Draco decoder
- play GLB animations through `AnimationMixer`
- auto-fit camera to model bounds
- provide orbit/camera transitions and manifest-defined camera presets
- render labels, analytics overlays, risk indicators, heatmaps, AI highlights, hover/click selection

No physical-world generation belongs in React.

## Quality Comparison

Each next-generation export is compared against:

1. The reference image.
2. The current production twin.
3. The new generated twin.

Comparison criteria:

- composition and silhouette
- district placement
- road hierarchy
- rail/port/water presence
- density and scale
- material realism
- vegetation and terrain quality
- traffic and worker activity
- lighting, fog, smoke, water, atmosphere
- label/overlay compatibility
- runtime performance and load size

Promotion requires the new model to be clearly closer to the reference and acceptable in the app.

## Regression Screenshot Automation

Before promotion, the pipeline captures screenshots from manifest-defined camera presets for both the current production model and the next-generation model. Required comparison views:

- `hero`
- `manufacturing`
- `port`
- `rail`
- `operations`

The screenshot harness records output paths, viewport, camera preset, model path, manifest path, timestamp, and comparison status. Promotion requires a human-reviewed visual pass that confirms the next-generation model is clearly closer to the reference and no worse than production on the defined views.

## Development Roadmap

### Phase 1: Foundation

- Modularize `build_twin.py`.
- Create the asset registry.
- Introduce YAML configuration files.
- Add YAML parsing and config validation.
- Add deterministic generator seed support.
- Add per-config version/hash manifest reporting.
- Add stable ID namespace generation.
- Add build profiles.
- Add manifest generation.
- Add centralized asset failure policy.
- Add validation framework and validation gate reporting.
- Add logging.
- Add CLI interface for profile/output selection.
- Establish `terravyr_twin_next.glb` export path.
- Establish `terravyr_twin_next.manifest.json` export path.
- Add regression screenshot harness for required camera presets.
- Keep production `terravyr_twin.glb` untouched.

Phase 1 deliberately does not begin terrain, district, or photoreal scene rebuilding beyond the minimum deterministic proof scene needed to verify the pipeline.

### Phase 2: Master Plan

- Generate terrain, rivers, coastline, wetlands, forests.
- Generate primary roads, secondary roads, rail, utilities, port, and district layout.
- Validate the high-angle composition against the reference.

### Phase 3: Districts

- Build manufacturing, warehousing, logistics, HQ, water treatment, employee campus, security, and landscaping modules.
- Use semantic asset registry keys throughout.

### Phase 4: Living World

- Add workers, vehicles, trains, ships, smoke, steam, water, traffic, and ambient animation.
- Bake animation into exportable clips.

### Phase 5: Optimization

- Add LODs, instancing, texture optimization, baking where appropriate, Draco compression, GLB validation, and performance profiling.

### Phase 6: Runtime Integration

- Load `terravyr_twin_next.glb` behind an explicit config or development switch.
- Compare reference/current/new screenshots.
- Promote to `terravyr_twin.glb` only after the new model is clearly superior.

## Acceptance Criteria

- The current production scene remains untouched during rebuild.
- A modular Blender generator can export `public/terravyr_twin_next.glb`.
- Every export produces `public/terravyr_twin_next.manifest.json`.
- Every export records deterministic seed and per-config versions/hashes.
- Static and dynamic objects are classified.
- Every generated object receives a deterministic stable ID.
- Asset loading follows a centralized required/optional/fallback policy.
- Districts include metadata usable by React without mesh reverse-engineering.
- Build profiles can change export budgets and density without Python placement edits.
- Roads are represented as a graph with lanes, intersections, and path connections.
- Camera presets are defined in Blender and exported for React.
- The generated scene contains the reference-level district set: terrain, river/coast, manufacturing, warehouse, admin, utilities, water treatment, rail, port, container yard, logistics, security, employees, vegetation, workers, and vehicles.
- Placement is data-driven through configuration and semantic asset keys.
- React remains a viewer and overlay layer only.
- Each export produces validation metrics and blocks critical validation failures.
- Regression screenshots are captured from required camera presets before promotion.
- The new scene is compared visually and promoted only when it is clearly closer to the reference than the current scene.
