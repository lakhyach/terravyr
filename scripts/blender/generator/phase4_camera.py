"""Phase 4G — Camera polish."""

from __future__ import annotations

import random


def build_camera_polish(bpy, seed: int, preset_name: str = "dashboard") -> dict:
    rng = random.Random(seed + 22001)
    preset_locations = {
        "dashboard": (18.0, -22.0, 16.0),
        "risk_intelligence": (32.0, -28.0, 20.0),
        "executive": (22.0, 18.0, 18.0),
        "marketing_hero": (55.0, -65.0, 28.0),
        "screenshot": (18.0, -15.0, 14.0),
        "cinematic_orbit": (18.0, -22.0, 16.0),
    }
    preset_targets = {
        "dashboard": (0.0, 0.0, 0.0),
        "risk_intelligence": (-15.0, -25.0, 0.0),
        "executive": (0.0, 0.0, 0.0),
        "marketing_hero": (0.0, 0.0, 0.0),
        "screenshot": (0.0, 0.0, 0.0),
        "cinematic_orbit": (0.0, 0.0, 0.0),
    }
    loc = preset_locations.get(preset_name, preset_locations["dashboard"])
    tgt = preset_targets.get(preset_name, preset_targets["dashboard"])

    jitter = 1.5 if preset_name != "cinematic_orbit" else 0.5
    loc = (
        loc[0] + rng.uniform(-jitter, jitter),
        loc[1] + rng.uniform(-jitter, jitter),
        loc[2] + rng.uniform(-jitter, jitter),
    )

    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.name = f"CAMERA_{preset_name.upper()}_POLISHED"
    try:
        bpy.context.scene.camera = cam
    except Exception:
        pass

    bpy.ops.object.text_add(location=(tgt[0], tgt[1], tgt[2]))
    target = bpy.context.object
    target.name = f"CAMERA_TARGET_{preset_name.upper()}"
    try:
        constraint = cam.constraints.new(type="TRACK_TO")
        constraint.target = target
        constraint.track_axis = "TRACK_NEGATIVE_Z"
        constraint.up_axis = "UP_Y"
    except Exception:
        pass

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
