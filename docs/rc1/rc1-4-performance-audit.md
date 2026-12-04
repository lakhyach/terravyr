# RC1-4 — Performance Audit

## Targets
- Production GLB: < 25 MB
- Draw calls: < 150
- Stable desktop performance: 60 FPS target
- Smooth OrbitControls
- Clean console
- No rendering artifacts

## Findings
### GLB Size / Export Path
- Exports use `scripts/blender/exporter.py` with Draco mesh compression enabled at level 4.
- The authoritative export path is `public/terravyr_twin_next.glb`.
- `public/terravyr_twin.glb` remains untouched.
- Deterministic `budgetFileSizeMB` is enforced per profile in `build_profiles.yaml`: preview 8 MB, development 16 MB, production 32 MB, cinematic 256 MB.

### Draw Calls / Materials / Textures
- Phase 3–4 modules share materials by name; `phase4_pbr` applies color overrides to named materials instead of creating duplicates.
- Optimizer utilities (`generator/optimization.py`, `runtime/performance.py`) estimate draw calls from unique material names plus mesh-count heuristic.
- Instancing is not implemented via Blender collection instances; objects are duplicated with shared materials. This is acceptable for current scale but limits draw-call reduction.

### Memory / Loading
- Runtime JSON artifacts are small text files (< 1 MB combined), with deterministic structure.
- No texture atlasing or image baking is implemented; current materials are diffuse-color-only.

### Camera / Interaction
- Camera presets include TrackTo constraints for stable orbits.
- `phase4_camera` applies deterministic jitter per preset.

### Animation Cost
- Animation usage is minimal: a single proof marker animation in Phase 1; Phase 3–4 do not add heavy animation tracks.
- Population and vehicle motion is metadata-driven for runtime, not baked into GLB animations.

## Gaps
1. No LOD system beyond current primitive scale-downs.
2. No texture atlasing or image baking pipeline.
3. No runtime instancing; shared meshes could be consolidated further.
4. No Draco compression verification in CI beyond exporter kwargs.

## Recommendation
- Mark current performance as acceptable for Phase 6 production readiness.
- Defer LOD and instancing to post-promotion optimization unless actual GLB exceeds budget or frame budget is breached.
