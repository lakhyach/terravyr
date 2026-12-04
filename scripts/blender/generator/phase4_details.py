"""Phase 4C — Small-scale industrial detail pass."""

from __future__ import annotations

import random

from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def build_details(bpy, seed: int) -> dict:
    _reset(bpy)

    mat_names = {
        "barrier": (0.35, 0.35, 0.34, 1.0),
        "pallet": (0.40, 0.28, 0.18, 1.0),
        "dumpster": (0.32, 0.32, 0.32, 1.0),
        "pole": (0.25, 0.25, 0.26, 1.0),
        "valve": (0.30, 0.32, 0.35, 1.0),
        "hydrant": (0.55, 0.18, 0.18, 1.0),
        "bollard": (0.35, 0.35, 0.36, 1.0),
        "sign": (0.50, 0.48, 0.46, 1.0),
        "fence": (0.28, 0.28, 0.30, 1.0),
        "hvac": (0.42, 0.44, 0.48, 1.0),
    }
    materials = {k: _create_material(bpy, k, c) for k, c in mat_names.items()}

    rng = random.Random(seed + 18001)
    count = 0
    for i in range(60):
        x = rng.uniform(-60.0, 60.0)
        y = rng.uniform(-60.0, 60.0)
        kind = rng.choice(list(materials.keys()))
        mat = materials[kind]
        if kind == "barrier":
            _box(bpy, f"DETAIL_BARRIER_{i + 1:03d}", 2.0 + rng.uniform(0.0, 3.0), 0.2, 0.25, (x, y, 0.3), mat)
        elif kind == "pallet":
            _box(bpy, f"DETAIL_PALLET_{i + 1:03d}", 1.2, 0.8, 0.15, (x, y, 0.15), mat)
        elif kind == "dumpster":
            _box(bpy, f"DETAIL_DUMPSTER_{i + 1:03d}", 1.8, 1.2, 1.0, (x, y, 0.5), mat)
        elif kind == "pole":
            _cylinder(bpy, f"DETAIL_POLE_{i + 1:03d}", 0.08, 4.0 + rng.uniform(0.0, 4.0), (x, y, 2.5), mat, vertices=8)
        elif kind == "valve":
            _box(bpy, f"DETAIL_VALVE_{i + 1:03d}", 0.4, 0.4, 0.35, (x, y, 0.4), mat)
        elif kind == "hydrant":
            _box(bpy, f"DETAIL_HYDRANT_{i + 1:03d}", 0.35, 0.35, 0.9, (x, y, 0.45), mat)
        elif kind == "bollard":
            _cylinder(bpy, f"DETAIL_BOLLARD_{i + 1:03d}", 0.12, 1.0, (x, y, 0.6), mat, vertices=8)
        elif kind == "sign":
            _box(bpy, f"DETAIL_SIGN_{i + 1:03d}", 1.0, 0.6, 1.4, (x, y, 0.7), mat)
        elif kind == "hvac":
            _box(bpy, f"DETAIL_HVAC_{i + 1:03d}", 1.8 + rng.uniform(0.0, 1.0), 1.0 + rng.uniform(0.0, 1.0), 0.8, (x, y, rng.uniform(4.0, 8.0)), mat)
        elif kind == "fence":
            _box(bpy, f"DETAIL_FENCE_{i + 1:03d}", 6.0 + rng.uniform(0.0, 4.0), 0.15, 1.6, (x, y, 0.8), mat)
        count += 1

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
