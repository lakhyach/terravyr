# RC1-5 — Asset Inventory

## Scope
Structural review of all asset-related code, registries, manifests, and dead-code candidates identified in the architecture audit and codebase scan.

## Files Reviewed
- `scripts/blender/assets/asset_registry.py`
- `scripts/blender/assets/walls.py`
- `scripts/blender/assets/industrial.py`
- `scripts/blender/assets/industrial_specific.py`
- `scripts/blender/assets/container_terminal.py`
- `scripts/blender/assets/warehouse_module.py`
- `scripts/blender/assets/administration.py`
- `scripts/blender/assets/utilities_specific.py`
- `scripts/blender/assets/vegetation.py`
- `scripts/blender/assets/population.py`
- `scripts/blender/assets/warehouse_module.py`
- `scripts/blender/ids.py`
- `scripts/blender/inventory.py`

## Hand-Coded Assets
The `scripts/blender/assets/*` modules expose deterministic build functions (e.g. `build_industrial`, `build_vegetation`, `build_population`, etc.) that create actual Blender meshes. These constitute the procedural asset library.

## Registry Analysis
### asset_registry.py
- Defines `AssetRegistry` class.
- Contains registration logic, audit reporting, and material slot management.
- Issue: duplicated registry logic; `phase4_composer.py` instantiates a temporary `AssetRegistry({})` solely for audit, bypassing normal registration flow.

## Dead-Code Candidates
- `scripts/blender/ids.py`
  - Narrow, unused id-generation utilities; superseded by deterministic naming in generators and runtime.
- `scripts/blender/inventory.py`
  - Inventory tracking not surfaced in runtime exports or GLB metadata.
- `scripts/blender/assets/asset_registry.py`
  - Registry is only used for audit summary in `phase4_composer.py`; no runtime consumer reads its entries.
- `scripts/blender/generator/phase4_optimization.py`
- `scripts/blender/generator/phase4_behavior.py`
- `scripts/blender/generator/phase4_resolver.py`
- `scripts/blender/build_twin_legacy.py` and standalone asset generators under `scripts/blender/assets/` that are not referenced by `build_twin.py`.

## Asset Audit Manifest
The asset audit manifest is already built into `phase4_composer.py`:
```python
from scripts.blender.assets import AssetRegistry

registry = AssetRegistry({})
audit = build_asset_audit(bpy, registry.audit(), seed)
stats["assetAudit"] = audit
```
- Built into exported manifest as `assetAudit`.
- Deterministic; same seed produces same audit summary.

## Release Manifest
- `scripts/build_release.py` produces `public/terravyr_twin_next.release.json`.
- Contains full artifact manifest, settings, runtime summary, and checksums.

## Conclusion
- Hand-coded asset modules are the primary library.
- Several dead-code files exist but will be archived rather than deleted in RC1 QA pass.
- Asset registry duplication exists; to be consolidated in remediation.
