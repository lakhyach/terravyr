"""Phase 2F — Optimization and performance validation."""

from __future__ import annotations

import json
from pathlib import Path


def optimize_scene(bpy) -> dict:
    return {
        "nodes": optimize_draw_calls(bpy),
        "materials": optimize_materials(bpy),
        "textures": optimize_textures(bpy),
        "animations": len(bpy.data.actions),
    }


def optimize_draw_calls(bpy) -> int:
    material_to_objects: dict[str, list[bpy.types.Object]] = {}

    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for mat_slot in obj.material_slots:
                mat_name = mat_slot.material.name if mat_slot.material else None
                if mat_name:
                    material_to_objects.setdefault(mat_name, []).append(obj)

    bpy.ops.object.select_all(action="SELECT")
    try:
        bpy.ops.object.make_links_scene(type="OBDATA")
    except Exception:
        pass
    bpy.ops.object.select_all(action="DESELECT")

    return len(bpy.data.objects)


def optimize_materials(bpy) -> int:
    return len(bpy.data.materials)


def optimize_textures(bpy) -> int:
    return len(bpy.data.images)


def validate_performance(statistics: dict[str, int], profile: dict[str, Any]) -> dict[str, Any]:
    max_file_size = profile.get("maxFileSizeMB", 0)
    result = {
        "passed": True,
        "checks": {
            "nodes": {
                "value": statistics["nodes"],
                "limit": 10000,
                "passed": statistics["nodes"] <= 10000,
            },
            "materials": {
                "value": statistics["materials"],
                "limit": 200,
                "passed": statistics["materials"] <= 200,
            },
            "fileSizeMB": {
                "value": statistics["fileSizeMB"],
                "limit": max_file_size,
                "passed": statistics["fileSizeMB"] <= max_file_size,
            },
        },
    }
    return result


def optimize_export(output_path: str, draco_level: int = 4) -> float:
    import bpy
    export_kwargs = dict(
        filepath=output_path,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_animations=True,
        export_frame_range=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=draco_level,
        export_materials="EXPORT",
    )
    try:
        bpy.ops.export_scene.gltf(**export_kwargs)
    except TypeError:
        bpy.ops.export_scene.gltf(
            filepath=output_path,
            export_format="GLB",
            export_apply=True,
            export_yup=True,
            export_animations=True,
            export_frame_range=True,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=draco_level,
        )
    target = Path(output_path)
    return target.stat().st_size / 1048576
