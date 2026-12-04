# RC1-1 — Architecture Audit

## Source of Truth Summary
- World generation: `scripts/blender/generator/`
- Metadata/runtime exports: `scripts/blender/runtime/`
- Manifests: `scripts/blender/manifest.py`
- Validation: `scripts/blender/validation.py`, `scripts/blender/validate_phase2.py`, `scripts/blender/runtime/validation.py`, `scripts/validate_phase6.py`
- Asset registry: `scripts/blender/assets.py`

## Findings
### Duplicate Logic
- Primitive helpers (`_reset`, `_create_material`, `_box`, `_cylinder`) duplicated across 13+ modules.
- Asset registry types duplicated across `assets.py`, `asset_registry.py`, `generator/phase4_resolver.py`.
- Camera preset data duplicated across `cameras.py`, `generator/cameras.py`, `generator/phase4_camera.py`.
- Manifest/metadata JSON writers duplicated across `manifest.py` and `runtime/metadata.py`.
- Validation reporters duplicated across `validation.py`, `runtime/validation.py`, `validate_phase2.py`.

### Dead / Obsolete Code
- `asset_registry.py` — duplicate registry, never imported by active pipeline.
- `ids.py` — `StableIdRegistry` never imported.
- `inventory.py` — standalone utility, not imported.
- `generator/phase4_optimization.py` — `optimize_draw_calls` never called at runtime.
- `generator/phase4_behavior.py` — `build_population_behavior` never imported.
- `generator/phase4_resolver.py` — wrapper never imported.
- `build_twin_legacy.py` and related standalone asset generators (`gen_ecoterrain.py`, `gen_industrial_assets.py`, `gen_marine_assets.py`, `gen_world_assets.py`, `export_cargo_port.py`, `create-environmental-field.py`, `materialize_terravyr_industrial_twin.py`) are not part of the modular pipeline.
- Unused import in `build_twin.py`: `build_phase5_outputs`.
- `scene.py` first `create_warehouses_scene` definition contains a buggy import and is shadowed by the correct definition.

### Redundant Build Paths
- Double manifest build in `build_twin.py` (lines ~138–168): first call emits manifest without `asset_audit`; second call may silently fail and fall back to the incomplete manifest.
- Multiple inline GLB export implementations in legacy files; authoritative wrapper is `exporter.py`.

### Recommendations
1. Extract shared primitive helpers into `scripts/blender/lib/primitives.py`.
2. Consolidate asset registries into `assets.py` only.
3. Standardize on one `ValidationReport` class.
4. Fix double manifest build to build exactly once.
5. Remove unused imports and dead code paths.
6. Archive standalone legacy generators instead of leaving them in the active tree.
7. Unify camera preset definitions under `generator/cameras.py`.

## Conclusion
Single source of truth is mostly respected, but code hygiene issues exist. No critical architectural defects found. The pipeline is functional but has cleanup debt that should be addressed before promotion.
