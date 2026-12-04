"""Phase 4A — High-quality procedural asset generation primitives."""

from __future__ import annotations

import random
import math


def _box(bpy, name, width, length, height, location, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (width, length, max(height, 0.08))
    obj.data.materials.append(material)
    return obj


def _cyl(bpy, name, radius, depth, location, material, vertices=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj


def asset_factory_hall(bpy, rng, cx, cy, prefix="FACTORY"):
    hall = _box(bpy, f"{prefix}_HALL_001", 22.0, 14.0, 8.5, (cx, cy, 4.25), None)
    roof = _box(bpy, f"{prefix}_ROOF_001", 23.0, 15.0, 0.35, (cx, cy, 8.65), None)
    dock = _box(bpy, f"{prefix}_DOCK_001", 3.2, 0.2, 3.5, (cx, cy + 7.2, 1.75), None)
    chimney = _cyl(bpy, f"{prefix}_CHIMNEY_001", 0.9, 10.0, (cx + 8.0, cy - 5.0, 5.0), None, vertices=20)
    return [hall, roof, dock, chimney]


def asset_warehouse_bay(bpy, rng, cx, cy, prefix="WAREHOUSE"):
    bay = _box(bpy, f"{prefix}_BAY_001", 10.0, 7.0, 6.0, (cx, cy, 3.0), None)
    door = _box(bpy, f"{prefix}_DOOR_001", 2.4, 0.2, 3.2, (cx, cy - 3.7, 1.6), None)
    return [bay, door]


def asset_crane_rtg(bpy, rng, cx, cy):
    body = _box(bpy, "CRANE_RTG_BODY_001", 5.5, 2.0, 1.6, (cx, cy, 10.5), None)
    leg_l = _cyl(bpy, "CRANE_RTG_LEG_L_001", 0.45, 21.0, (cx + 4.5, cy, 10.5), None, vertices=12)
    leg_r = _cyl(bpy, "CRANE_RTG_LEG_R_001", 0.45, 21.0, (cx - 4.5, cy, 10.5), None, vertices=12)
    return [body, leg_l, leg_r]


def asset_office_tower(bpy, rng, cx, cy):
    tower = _box(bpy, "OFFICE_TOWER_001", 10.0, 9.0, 18.0, (cx, cy, 9.0), None)
    glass_lower = _box(bpy, "OFFICE_GLASS_LOWER_001", 10.4, 0.18, 6.0, (cx, cy, 3.0), None)
    glass_mid = _box(bpy, "OFFICE_GLASS_MID_001", 10.4, 0.18, 6.0, (cx, cy, 9.0), None)
    glass_upper = _box(bpy, "OFFICE_GLASS_UPPER_001", 10.4, 0.18, 4.0, (cx, cy, 15.0), None)
    return [tower, glass_lower, glass_mid, glass_upper]


def asset_substation(bpy, rng, cx, cy):
    building = _box(bpy, "SUBSTATION_BUILDING_001", 16.0, 12.0, 3.8, (cx, cy, 1.9), None)
    transformer = _box(bpy, "TRANSFORMER_BANK_001", 6.0, 6.0, 2.6, (cx + 10.0, cy + 5.0, 1.3), None)
    yard = _box(bpy, "SWITCHYARD_001", 20.0, 16.0, 0.3, (cx - 12.0, cy + 10.0, 0.15), None)
    return [building, transformer, yard]


def asset_rail_track(bpy, rng, pts):
    for i, (x, y) in enumerate(pts):
        _box(bpy, f"RAIL_SLEEPER_{i + 1:03d}", 0.8, 2.8, 0.08, (x, y, 0.02), None)


def asset_truck(bpy, rng, cx, cy):
    cab = _box(bpy, "TRUCK_CAB_001", 2.0, 0.9, 1.1, (cx, cy, 0.55), None)
    trailer = _box(bpy, "TRUCK_TRAILER_001", 4.0, 2.2, 2.4, (cx + 3.2, cy, 1.2), None)
    return [cab, trailer]


def asset_ship(bpy, rng, cx, cy):
    hull = _box(bpy, "SHIP_HULL_001", 18.0, 6.5, 3.8, (cx, cy, 1.9), None)
    deck = _box(bpy, "SHIP_DECK_001", 14.0, 5.0, 0.4, (cx, cy, 3.8), None)
    cabin = _box(bpy, "SHIP_CABIN_001", 3.5, 2.0, 2.0, (cx + 6.5, cy, 5.0), None)
    return [hull, deck, cabin]


def asset_tank(bpy, rng, cx, cy):
    tank = _cyl(bpy, "STORAGE_TANK_001", 2.0, 5.5, (cx, cy, 2.75), None, vertices=24)
    roof = _box(bpy, "STORAGE_TANK_ROOF_001", 4.2, 4.2, 0.3, (cx, cy, 5.6), None)
    return [tank, roof]


def asset_solar_panel(bpy, rng, cx, cy):
    panel = _box(bpy, "SOLAR_PANEL_001", 5.5, 2.2, 0.1, (cx, cy, 0.05), None)
    post = _box(bpy, "SOLAR_POST_001", 0.2, 0.2, 2.5, (cx, cy, 1.25), None)
    return [panel, post]


def asset_wind_turbine(bpy, rng, cx, cy):
    tower = _cyl(bpy, "WIND_TOWER_001", 1.1, 28.0, (cx, cy, 14.0), None, vertices=16)
    nacelle = _box(bpy, "WIND_NACELLE_001", 2.8, 1.4, 1.2, (cx, cy, 27.5), None)
    blade1 = _box(bpy, "WIND_BLADE_1_001", 9.0, 0.3, 0.2, (cx + 4.5, cy, 28.0), None)
    blade2 = _box(bpy, "WIND_BLADE_2_001", 0.3, 9.0, 0.2, (cx, cy + 4.5, 28.0), None)
    return [tower, nacelle, blade1, blade2]


def asset_tree_deciduous(bpy, rng, cx, cy):
    trunk = _cyl(bpy, "TREE_TRUNK_001", 0.12, 3.0 + (rng.random() * 2.0), (cx, cy, 1.5), None, vertices=8)
    canopy = _box(bpy, "TREE_CANOPY_001", 2.0 + (rng.random() * 1.0), 2.0 + (rng.random() * 1.0), 2.0 + (rng.random() * 1.0), (cx, cy, 3.8), None)
    return [trunk, canopy]


def asset_tree_conifer(bpy, rng, cx, cy):
    trunk = _cyl(bpy, "TREE_TRUNK_CONE_001", 0.12, 3.5 + (rng.random() * 1.5), (cx, cy, 1.75), None, vertices=8)
    canopy = _cyl(bpy, "TREE_CANOPY_CONE_001", 1.3 + (rng.random() * 0.9), 4.0 + (rng.random() * 1.0), (cx, cy, 5.0), None, vertices=12)
    return [trunk, canopy]


def asset_beacon(bpy, rng, cx, cy, cz=24.0):
    pole = _cyl(bpy, "BEACON_POLE_001", 0.18, 1.2, (cx, cy, cz - 0.6), None, vertices=12)
    light = _box(bpy, "BEACON_LIGHT_001", 0.4, 0.4, 0.18, (cx, cy, cz + 0.15), None)
    return [pole, light]


def asset_traffic_signal(bpy, rng, cx, cy):
    pole = _cyl(bpy, "TRAFFIC_POLE_001", 0.18, 2.4, (cx, cy, 1.2), None, vertices=12)
    head = _box(bpy, "TRAFFIC_HEAD_001", 0.55, 0.55, 0.55, (cx, cy, 2.55), None)
    return [pole, head]
