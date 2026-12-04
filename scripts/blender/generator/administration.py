"""Phase 3H — Administration headquarters district."""

from __future__ import annotations



from scripts.blender.lib.primitives import _reset, _create_material, _box, _cylinder


def build_administration(bpy, seed: int, masterplan_override=None) -> dict:
    _reset(bpy)

    office_mat = _create_material(bpy, "office_tower", (0.46, 0.46, 0.48, 1.0))
    glass_mat = _create_material(bpy, "glass_facade", (0.50, 0.60, 0.75, 1.0))
    visitor_mat = _create_material(bpy, "visitor_center", (0.55, 0.52, 0.48, 1.0))
    gate_mat = _create_material(bpy, "security_gate", (0.30, 0.30, 0.28, 1.0))
    plaza_mat = _create_material(bpy, "landscaped_plaza", (0.35, 0.32, 0.28, 1.0))
    helipad_mat = _create_material(bpy, "helipad", (0.45, 0.43, 0.40, 1.0))
    exec_mat = _create_material(bpy, "executive_parking", (0.34, 0.34, 0.32, 1.0))

    cx, cy = -5.0, -12.0

    _box(bpy, "HQ_TOWER_MAIN_001", 14.0, 10.0, 22.0, (cx, cy, 11.0), office_mat)
    for f in range(4):
        fy = -3.5 + f * 2.2
        _box(bpy, f"HQ_GLASS_BAND_{f + 1:03d}", 14.6, 0.15, 5.0, (cx, cy, fy), glass_mat)

    _box(bpy, "HQ_ATTACHMENT_001", 8.0, 6.0, 6.0, (cx + 10.0, cy + 2.0, 3.0), office_mat)
    _box(bpy, "VISITOR_CENTER_001", 6.0, 5.0, 3.5, (cx - 12.0, cy + 8.0, 1.75), visitor_mat)
    _box(bpy, "RECEPTION_001", 4.0, 3.5, 2.8, (cx - 10.0, cy + 6.5, 1.4), visitor_mat)
    _box(bpy, "SECURITY_GATE_001", 6.0, 1.0, 2.2, (cx - 14.0, cy + 13.0, 1.1), gate_mat)
    _box(bpy, "LANDSCAPED_PLAZA_001", 20.0, 16.0, 0.08, (cx - 14.0, cy + 14.0, 0.10), plaza_mat)
    _box(bpy, "FLAG_COURT_001", 5.0, 5.0, 0.08, (cx + 14.0, cy + 10.0, 0.12), plaza_mat)
    _box(bpy, "FLAGPOLE_001", 0.2, 0.2, 14.0, (cx + 14.0, cy + 10.0, 7.0), _create_material(bpy, "flagpole", (0.80, 0.80, 0.78, 1.0)))
    _box(bpy, "HELIPAD_001", 8.0, 8.0, 0.15, (cx - 14.0, cy - 14.0, 22.3), helipad_mat)
    _box(bpy, "EXECUTIVE_PARKING_001", 12.0, 6.0, 0.08, (cx + 18.0, cy + 3.0, 0.10), exec_mat)
    _box(bpy, "EMPLOYEE_PARKING_HQ_001", 18.0, 12.0, 0.08, (cx - 18.0, cy - 6.0, 0.10), exec_mat)

    return {
        "nodes": len(bpy.data.objects),
        "materials": len(bpy.data.materials),
        "textures": len(bpy.data.images),
        "animations": len(bpy.data.actions),
    }
