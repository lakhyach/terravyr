"""Phase 4F — Time-of-day lighting profiles."""

from __future__ import annotations

import random

from scripts.blender.lib.primitives import _reset, _create_material, _box


PROFILES = {
    "morning": {
        "sun_energy": 3.2,
        "sun_color": (1.0, 0.97, 0.92),
        "sun_location": (-20.0, -60.0, 25.0),
        "ambient": 0.35,
        "hemi_energy": 0.7,
        "point_energy": 12.0,
    },
    "midday": {
        "sun_energy": 4.5,
        "sun_color": (1.0, 0.98, 0.96),
        "sun_location": (10.0, -80.0, 60.0),
        "ambient": 0.20,
        "hemi_energy": 0.5,
        "point_energy": 18.0,
    },
    "golden_hour": {
        "sun_energy": 2.2,
        "sun_color": (1.0, 0.85, 0.70),
        "sun_location": (50.0, -20.0, 10.0),
        "ambient": 0.25,
        "hemi_energy": 0.6,
        "point_energy": 14.0,
        "fog": 0.08,
    },
    "overcast": {
        "sun_energy": 1.8,
        "sun_color": (0.92, 0.94, 0.98),
        "sun_location": (0.0, -40.0, 40.0),
        "ambient": 0.55,
        "hemi_energy": 1.0,
        "point_energy": 20.0,
    },
    "night": {
        "sun_energy": 0.3,
        "sun_color": (0.60, 0.65, 0.90),
        "sun_location": (10.0, -20.0, 20.0),
        "ambient": 0.10,
        "hemi_energy": 0.15,
        "point_energy": 35.0,
    },
    "executive": {
        "sun_energy": 2.8,
        "sun_color": (1.0, 0.96, 0.90),
        "sun_location": (25.0, -55.0, 40.0),
        "ambient": 0.18,
        "hemi_energy": 0.45,
        "point_energy": 16.0,
        "fog": 0.03,
    },
}


def build_lighting_profile(bpy, seed: int, profile: str = "midday") -> dict:
    _reset(bpy)
    rng = random.Random(seed + 21001)
    settings = dict(PROFILES.get(profile, PROFILES["midday"]))
    sun = bpy.data.lights.new(f"SUN_{profile.upper()}", type="SUN")
    sun.energy = float(settings["sun_energy"] + rng.uniform(-0.2, 0.2))
    sun.color = settings["sun_color"]
    obj = bpy.data.objects.new(f"LIGHT_SUN_{profile.upper()}", sun)
    obj.location = settings["sun_location"]
    bpy.context.scene.collection.objects.link(obj)

    hemi = bpy.data.lights.new(f"HEMI_FILL_{profile.upper()}", type="HEMI")
    hemi.energy = float(settings["hemi_energy"] + rng.uniform(-0.1, 0.1))
    obj2 = bpy.data.objects.new(f"LIGHT_HEMI_FILL_{profile.upper()}", hemi)
    obj2.location = (rng.uniform(-50, 50), rng.uniform(-50, 50), 30.0)
    bpy.context.scene.collection.objects.link(obj2)

    for i in range(6):
        point = bpy.data.lights.new(f"POINT_PORT_{profile.upper()}_{i + 1:03d}", type="POINT")
        point.energy = float(settings["point_energy"] + rng.uniform(-2.0, 2.0))
        point.color = (1.0, 0.85, 0.7)
        obj3 = bpy.data.objects.new(f"LIGHT_POINT_PORT_{profile.upper()}_{i + 1:03d}", point)
        obj3.location = (rng.uniform(10, 40), rng.uniform(-20, 40), 4.0 + rng.uniform(0.0, 3.0))
        bpy.context.scene.collection.objects.link(obj3)

    fog_obj = None
    if settings.get("fog", 0) > 0.01:
        fog_depth = settings["fog"] * 1000.0
        bpy.context.scene.world.use_nodes = True
        try:
            bg = bpy.context.scene.world.node_tree.nodes["Background"]
            bg.inputs[1].default_value = max(0.2, 1.0 - settings.get("fog", 0.0))
        except Exception:
            pass

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
