"""Phase 4E — Environmental effects."""

from __future__ import annotations

import random

from scripts.blender.lib.primitives import _reset, _create_material, _box


def build_effects(bpy, seed: int) -> dict:
    _reset(bpy)

    rng = random.Random(seed + 20001)
    count = 0

    for i in range(8):
        x = rng.uniform(-40.0, 40.0)
        y = rng.uniform(-35.0, 35.0)
        z = 10.0 + rng.uniform(0.0, 5.0)
        _box(bpy, f"EFFECT_SMOKE_{i + 1:03d}", 0.8 + rng.uniform(0.0, 0.8), 0.8 + rng.uniform(0.0, 0.8), 1.2 + rng.uniform(0.0, 2.4), (x, y, z + 0.6), _create_material(bpy, "smoke_emissive", (0.85, 0.85, 0.85, 0.8)))
        count += 1

    for i in range(6):
        x = rng.uniform(-25.0, 25.0)
        y = rng.uniform(-20.0, 20.0)
        z = 8.0 + rng.uniform(0.0, 4.0)
        _box(bpy, f"EFFECT_STEAM_{i + 1:03d}", 0.6 + rng.uniform(0.0, 0.6), 0.6 + rng.uniform(0.0, 0.6), 1.0 + rng.uniform(0.0, 1.6), (x, y, z + 0.5), _create_material(bpy, "steam_emissive", (0.90, 0.90, 0.92, 0.7)))
        count += 1

    for i in range(30):
        x = rng.uniform(-70.0, 70.0)
        y = rng.uniform(-60.0, 60.0)
        _box(bpy, f"EFFECT_DUST_{i + 1:03d}", 0.4 + rng.uniform(0.0, 0.4), 0.4 + rng.uniform(0.0, 0.4), 0.08, (x, y, 0.04), _create_material(bpy, "dust_particle", (0.75, 0.70, 0.62, 0.6)))
        count += 1

    for i in range(20):
        x = rng.uniform(-65.0, 65.0)
        y = rng.uniform(-55.0, 55.0)
        _box(bpy, f"EFFECT_WIND_DRAG_{i + 1:03d}", 0.08, 0.4 + rng.uniform(0.0, 0.8), 0.4 + rng.uniform(0.0, 0.8), (x, y, 0.4), _create_material(bpy, "wind_ribbon", (0.80, 0.82, 0.85, 0.7)))
        count += 1

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
