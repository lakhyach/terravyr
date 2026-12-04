"""Phase 4L — Final scene composer."""

from __future__ import annotations

import random


def build_phase4_scene(bpy, seed: int, profile: str = "midday", camera_preset: str = "dashboard") -> dict:
    from scripts.blender.generator.terrain import build_terrain
    from scripts.blender.generator.roads import build_roads
    from scripts.blender.generator.rail import build_rail
    from scripts.blender.generator.districts import build_masterplan
    from scripts.blender.generator.manufacturing import build_manufacturing
    from scripts.blender.generator.marine import build_marine
    from scripts.blender.generator.utilities import build_utilities
    from scripts.blender.generator.warehouses import build_warehouses
    from scripts.blender.generator.administration import build_administration
    from scripts.blender.generator.vegetation import build_vegetation
    from scripts.blender.generator.population import build_population
    from scripts.blender.generator.lighting import build_lighting
    from scripts.blender.generator.phase4_details import build_details
    from scripts.blender.generator.phase4_effects import build_effects
    from scripts.blender.generator.phase4_lighting import build_lighting_profile
    from scripts.blender.generator.phase4_camera import build_camera_polish
    from scripts.blender.generator.phase4_pbr import build_pbr_overrides
    from scripts.blender.generator.phase4_audit import build_asset_audit
    from scripts.blender.assets import AssetRegistry
    from scripts.blender.generator.phase4_validation import validate_phase4
    from scripts.blender.generator.districts import build_masterplan

    masterplan = build_masterplan(seed)

    stats = build_terrain(bpy, seed)
    for source in [
        build_roads(bpy, seed),
        build_rail(bpy, seed),
        build_manufacturing(bpy, seed, masterplan_override=masterplan),
        build_marine(bpy, seed, masterplan_override=masterplan),
        build_utilities(bpy, seed, masterplan_override=masterplan),
        build_warehouses(bpy, seed, masterplan_override=masterplan),
        build_administration(bpy, seed),
        build_vegetation(bpy, seed, masterplan_override=masterplan),
        build_population(bpy, seed, masterplan_override=masterplan),
        build_details(bpy, seed),
        build_effects(bpy, seed),
        build_lighting_profile(bpy, seed, profile=profile),
        build_camera_polish(bpy, seed, preset_name=camera_preset),
        build_pbr_overrides(bpy, seed),
    ]:
        for k, v in source.items():
            stats[k] = stats.get(k, 0) + v

    try:
        registry = AssetRegistry({})
        audit = build_asset_audit(bpy, registry.audit(), seed)
        stats["assetAudit"] = audit
    except Exception:
        stats["assetAudit"] = {}

    stats["validation"] = validate_phase4(bpy, seed, masterplan)

    return stats
