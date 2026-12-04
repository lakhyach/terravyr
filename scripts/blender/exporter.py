"""GLB export wrapper."""

from __future__ import annotations

from pathlib import Path


def export_glb(bpy_module, output_path: str) -> float:
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    bpy_module.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_animations=True,
        export_frame_range=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=4,
        export_materials="EXPORT",
    )
    return target.stat().st_size / 1048576
