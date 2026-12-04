"""Blender scene construction."""

from __future__ import annotations

import random


def reset_scene(bpy_module):
    bpy_module.ops.object.select_all(action="SELECT")
    bpy_module.ops.object.delete()


def create_material(bpy_module, name: str, color: tuple[float, float, float, float]):
    material = bpy_module.data.materials.new(name)
    material.diffuse_color = color
    return material


def create_proof_scene(bpy_module, seed: int) -> dict[str, int]:
    random_source = random.Random(seed)
    reset_scene(bpy_module)

    ground_mat = create_material(bpy_module, "proof_asphalt", (0.08, 0.08, 0.075, 1.0))
    cube_mat = create_material(bpy_module, "proof_factory", (0.45, 0.48, 0.50, 1.0))
    accent_mat = create_material(bpy_module, "proof_accent", (0.0, 0.7, 0.35, 1.0))

    bpy_module.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.05))
    ground = bpy_module.context.object
    ground.name = "PROOF_STATIC_GROUND_001"
    ground.dimensions = (16, 10, 0.1)
    ground.data.materials.append(ground_mat)

    for index in range(3):
        x = -4 + index * 4
        y = random_source.uniform(-1.0, 1.0)
        bpy_module.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.75))
        building = bpy_module.context.object
        building.name = f"PROOF_STATIC_BUILDING_{index + 1:03d}"
        building.dimensions = (2.0, 1.5, 1.5 + index * 0.4)
        building.data.materials.append(cube_mat)

    bpy_module.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.35, location=(4.5, 2.5, 0.35))
    marker = bpy_module.context.object
    marker.name = "PROOF_DYNAMIC_MARKER_001"
    marker.data.materials.append(accent_mat)
    marker.keyframe_insert(data_path="location", frame=1)
    marker.location.x = 5.5
    marker.keyframe_insert(data_path="location", frame=60)

    bpy_module.ops.object.light_add(type="SUN", location=(5, -7, 8))
    sun = bpy_module.context.object
    sun.name = "PROOF_LIGHT_SUN_001"
    sun.data.energy = 2.0

    return {
        "nodes": len(bpy_module.data.objects),
        "materials": len(bpy_module.data.materials),
        "textures": len(bpy_module.data.images),
        "animations": len(bpy_module.data.actions),
    }


def create_terrain_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.terrain import build_terrain
    return build_terrain(bpy_module, seed)


def create_terrain_debug(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.terrain import build_terrain_debug
    return build_terrain_debug(bpy_module, seed)


def create_roads_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.roads import build_roads
    return build_roads(bpy_module, seed)


def create_roads_debug(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.roads import build_roads_debug
    return build_roads_debug(bpy_module, seed)


def create_rail_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.rail import build_rail
    return build_rail(bpy_module, seed)


def create_rail_debug(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.rail import build_rail_debug
    return build_rail_debug(bpy_module, seed)


def create_districts_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.districts import build_districts_scene
    return build_districts_scene(bpy_module, seed)


def create_districts_debug(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.districts import build_districts_debug
    return build_districts_debug(bpy_module, seed)


def create_manufacturing_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.manufacturing import build_manufacturing
    return build_manufacturing(bpy_module, seed)


def create_warehouses_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.manufacturing import build_warehouses
    return build_warehouses(bpy_module, seed)


def create_marine_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.marine import build_marine
    return build_marine(bpy_module, seed)


def create_utilities_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.utilities import build_utilities
    return build_utilities(bpy_module, seed)


def create_population_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.population import build_population
    return build_population(bpy_module, seed)


def create_vegetation_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.vegetation import build_vegetation
    return build_vegetation(bpy_module, seed)


def create_lighting_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.lighting import build_lighting
    return build_lighting(bpy_module, seed)


def create_warehouses_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.warehouses import build_warehouses
    return build_warehouses(bpy_module, seed)


def create_administration_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.administration import build_administration
    return build_administration(bpy_module, seed)


def create_camera_preset_scene(bpy_module, seed: int, preset: str = "dashboard") -> dict[str, int]:
    from scripts.blender.generator.cameras import get_preset
    preset_data = get_preset(preset, seed)

    bpy_module.ops.object.camera_add(location=preset_data["location"])
    cam = bpy_module.context.object
    cam.name = f"CAMERA_{preset.upper()}"

    scene = bpy_module.context.scene
    if hasattr(scene, "camera") and scene.camera is None:
        scene.camera = cam
    try:
        bpy_module.context.scene.camera = cam
    except AttributeError:
        pass

    if hasattr(cam, "data") and hasattr(cam.data, "lens"):
        cam.data.lens = float(preset_data["fov"])

    target_obj = bpy_module.data.objects.new(f"CAMERA_TARGET_{preset.upper()}", None)
    target_obj.location = preset_data["target"]
    bpy_module.context.scene.collection.objects.link(target_obj)
    if hasattr(cam, "constraints") or True:
        try:
            constraint = cam.constraints.new(type="TRACK_TO")
            constraint.target = target_obj
            constraint.track_axis = "TRACK_NEGATIVE_Z"
            constraint.up_axis = "UP_Y"
        except Exception:
            pass

    return {
        "nodes": len(bpy_module.data.objects),
        "materials": len(bpy_module.data.materials),
        "textures": len(bpy_module.data.images),
        "animations": len(bpy_module.data.actions),
    }


def create_composite_scene(bpy_module, seed: int) -> dict[str, int]:
    from scripts.blender.generator.terrain import build_terrain
    from scripts.blender.generator.roads import build_roads
    from scripts.blender.generator.rail import build_rail
    from scripts.blender.generator.manufacturing import build_manufacturing
    from scripts.blender.generator.marine import build_marine
    from scripts.blender.generator.utilities import build_utilities
    from scripts.blender.generator.warehouses import build_warehouses
    from scripts.blender.generator.administration import build_administration
    from scripts.blender.generator.vegetation import build_vegetation
    from scripts.blender.generator.population import build_population
    from scripts.blender.generator.lighting import build_lighting
    from scripts.blender.generator.districts import build_masterplan

    masterplan = build_masterplan(seed)

    stats = build_terrain(bpy_module, seed)
    stats2 = build_roads(bpy_module, seed)
    for k in stats2:
        stats[k] = stats.get(k, 0) + stats2[k]

    stats3 = build_rail(bpy_module, seed)
    for k in stats3:
        stats[k] = stats.get(k, 0) + stats3[k]

    stats4 = build_manufacturing(bpy_module, seed, masterplan_override=masterplan)
    for k in stats4:
        stats[k] = stats.get(k, 0) + stats4[k]

    stats5 = build_marine(bpy_module, seed, masterplan_override=masterplan)
    for k in stats5:
        stats[k] = stats.get(k, 0) + stats5[k]

    stats6 = build_utilities(bpy_module, seed, masterplan_override=masterplan)
    for k in stats6:
        stats[k] = stats.get(k, 0) + stats6[k]

    stats_wh = build_warehouses(bpy_module, seed, masterplan_override=masterplan)
    for k in stats_wh:
        stats[k] = stats.get(k, 0) + stats_wh[k]

    stats_admin = build_administration(bpy_module, seed)
    for k in stats_admin:
        stats[k] = stats.get(k, 0) + stats_admin[k]

    stats_veg = build_vegetation(bpy_module, seed, masterplan_override=masterplan)
    for k in stats_veg:
        stats[k] = stats.get(k, 0) + stats_veg[k]

    stats_pop = build_population(bpy_module, seed, masterplan_override=masterplan)
    for k in stats_pop:
        stats[k] = stats.get(k, 0) + stats_pop[k]

    stats_light = build_lighting(bpy_module, seed)
    for k in stats_light:
        stats[k] = stats.get(k, 0) + stats_light[k]

    return stats


def create_phase4_scene(bpy_module, seed: int, profile: str = "midday", camera_preset: str = "dashboard") -> dict[str, int]:
    from scripts.blender.generator.phase4_composer import build_phase4_scene

    return build_phase4_scene(bpy_module, seed, profile=profile, camera_preset=camera_preset)


def create_phase5_scene(bpy_module, seed: int, profile: str = "midday", camera_preset: str = "dashboard") -> dict[str, int]:
    from scripts.blender.generator.districts import build_masterplan
    from scripts.blender.generator.phase4_composer import build_phase4_scene
    from scripts.blender.runtime.composer import build_phase5_outputs

    masterplan = build_masterplan(seed)
    stats = create_phase4_scene(bpy_module, seed, profile=profile, camera_preset=camera_preset)

    out_dir = str(bpy_module.context.preferences.filepaths.asset_libraries.default.get("paths", [""])[0]) if hasattr(bpy_module.context.preferences.filepaths, "asset_libraries") else None
    if not out_dir:
        out_dir = str(bpy_module.app.binary_path)

    runtime_outputs = build_phase5_outputs(bpy_module, seed, {k: {"centerX": v.centerX, "centerY": v.centerY} for k, v in masterplan.items()}, out_dir=str(bpy_module.context.preferences.filepaths.asset_libraries.default.get("paths", [""])[0] if hasattr(bpy_module.context.preferences.filepaths, "asset_libraries") else None))
    stats["runtimeWritten"] = runtime_outputs.get("written", False)
    stats["runtimeObjects"] = len(bpy_module.data.objects)
    return stats
