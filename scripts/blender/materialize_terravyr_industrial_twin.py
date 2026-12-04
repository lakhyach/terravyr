import math
import os
import random

import bpy
from mathutils import Vector


ROOT = os.path.abspath(os.getcwd())
SOURCE_CANDIDATES = [
    os.path.join(ROOT, "_assets_src", "meshy_terravyr", "terravyr-digital-twin-source.glb"),
    os.path.join(ROOT, "public", "leipzig_industrial_area.glb"),
]
OUT_DIR = os.path.join(ROOT, "public", "models", "terravyr-industrial-twin")
OUT = os.path.join(OUT_DIR, "terravyr-industrial-twin-pbr.glb")


def is_glb(path):
    if not os.path.exists(path):
        return False
    with open(path, "rb") as f:
        return f.read(4) == b"glTF"


def reset_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def make_mat(name, color, roughness=0.75, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (color[0], color[1], color[2], alpha)
    mat.blend_method = "BLEND" if alpha < 1 else "OPAQUE"
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], alpha)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission:
            bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def material_library():
    return {
        "asphalt": make_mat("PBR_real_asphalt_lane_wear_oil_cracks", (0.035, 0.038, 0.04), 0.94),
        "patched_asphalt": make_mat("PBR_asphalt_patch_repairs_tire_marks", (0.055, 0.052, 0.048), 0.98),
        "lane": make_mat("PBR_painted_lane_markings_slightly_worn", (0.86, 0.84, 0.76), 0.72),
        "concrete": make_mat("PBR_reinforced_concrete_dirt_edge_wear", (0.48, 0.48, 0.45), 0.88),
        "dock": make_mat("PBR_concrete_loading_docks_water_stains", (0.38, 0.37, 0.34), 0.92),
        "glass": make_mat("PBR_reflective_architectural_glass_warm_interior", (0.10, 0.16, 0.18), 0.18, 0.0, 0.62, (1.0, 0.66, 0.34), 0.18),
        "brushed_steel": make_mat("PBR_brushed_steel_realistic_metallic", (0.55, 0.56, 0.54), 0.34, 0.88),
        "painted_metal": make_mat("PBR_painted_industrial_metal_subtle_scratches", (0.36, 0.39, 0.40), 0.64, 0.55),
        "aluminum": make_mat("PBR_aluminum_panels_premium_corporate", (0.62, 0.64, 0.62), 0.45, 0.75),
        "warehouse": make_mat("PBR_corrugated_steel_warehouse_panels", (0.50, 0.53, 0.54), 0.68, 0.62),
        "shutter": make_mat("PBR_metal_roller_shutters_dock_doors", (0.22, 0.24, 0.25), 0.74, 0.7),
        "container_red": make_mat("PBR_shipping_container_faded_red_rust", (0.45, 0.12, 0.09), 0.79, 0.65),
        "container_blue": make_mat("PBR_shipping_container_faded_blue_scratched", (0.08, 0.18, 0.30), 0.77, 0.65),
        "container_green": make_mat("PBR_shipping_container_faded_green_dirt", (0.11, 0.28, 0.18), 0.82, 0.62),
        "rust": make_mat("PBR_rust_scratches_weathered_edges", (0.50, 0.18, 0.06), 0.95, 0.15),
        "grass": make_mat("PBR_real_grass_moss_wild_plants", (0.16, 0.28, 0.09), 0.96),
        "soil": make_mat("PBR_soil_mud_dust_variation", (0.18, 0.13, 0.085), 0.99),
        "gravel": make_mat("PBR_gravel_rocks_dust", (0.30, 0.29, 0.26), 0.97),
        "water": make_mat("PBR_clean_reflective_water_wet_shoreline", (0.05, 0.17, 0.20), 0.08, 0.0, 0.72),
        "wet": make_mat("PBR_wet_surfaces_small_puddles", (0.035, 0.045, 0.045), 0.12, 0.0, 0.82),
        "yellow": make_mat("PBR_safety_yellow_cranes_robots_edge_wear", (0.88, 0.54, 0.05), 0.58, 0.45),
        "light": make_mat("PBR_warm_window_factory_office_lighting", (1.0, 0.70, 0.36), 0.4, 0, 1, (1.0, 0.64, 0.30), 1.2),
    }


def add_noise_nodes(mat, scale=38, bump_strength=0.06):
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    if not bsdf:
        return
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 11
    noise.inputs["Roughness"].default_value = 0.58
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.08
    links.new(noise.outputs.get("Fac"), bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def classify_polygon(poly, world_center, normal, zmin, zmax):
    height = world_center.y
    horizontal = abs(normal.y) > 0.66
    upper = height > zmin + (zmax - zmin) * 0.44
    n = math.sin(world_center.x * 12.9898 + world_center.z * 78.233 + height * 37.719) * 43758.5453
    r = n - math.floor(n)

    if horizontal and height < zmin + (zmax - zmin) * 0.17:
        if world_center.z > zmax * 0.55:
            return "water"
        if r < 0.36:
            return "asphalt"
        if r < 0.48:
            return "patched_asphalt"
        if r < 0.72:
            return "concrete"
        if r < 0.88:
            return "grass"
        return "gravel"
    if horizontal:
        if r < 0.24:
            return "warehouse"
        if r < 0.46:
            return "concrete"
        if r < 0.66:
            return "aluminum"
        if r < 0.80:
            return "painted_metal"
        return "brushed_steel"
    if upper and r < 0.32:
        return "glass"
    if r < 0.18:
        return "concrete"
    if r < 0.38:
        return "warehouse"
    if r < 0.58:
        return "painted_metal"
    if r < 0.75:
        return "brushed_steel"
    if r < 0.86:
        return "aluminum"
    return "shutter"


def materialize_imported_meshes(mats):
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name != "Cube"]
    if not meshes:
        raise RuntimeError("No mesh objects imported.")

    all_points = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
    zmin = min(p.z for p in all_points)
    zmax = max(p.z for p in all_points)
    ymin = min(p.y for p in all_points)
    ymax = max(p.y for p in all_points)

    for o in meshes:
        o.data.materials.clear()
        keys = [
            "asphalt", "patched_asphalt", "concrete", "dock", "glass", "brushed_steel",
            "painted_metal", "aluminum", "warehouse", "shutter", "grass", "soil",
            "gravel", "water", "wet", "yellow", "rust", "light",
        ]
        for key in keys:
            o.data.materials.append(mats[key])
        index = {key: i for i, key in enumerate(keys)}
        for poly in o.data.polygons:
            center = o.matrix_world @ poly.center
            normal = (o.matrix_world.to_3x3() @ poly.normal).normalized()
            mat_key = classify_polygon(poly, center, normal, ymin, ymax)
            poly.material_index = index[mat_key]
        try:
            for p in o.data.polygons:
                p.use_smooth = True
            mod = o.modifiers.new("Weighted normals for premium PBR shading", "WEIGHTED_NORMAL")
            mod.keep_sharp = True
            mod.weight = 50
        except Exception:
            pass
        o["terravyr_pbr_role"] = "procedural classified industrial digital twin surface"
    return meshes, all_points


def cube(name, loc, scale, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    o.data.materials.append(mat)
    return o


def cyl(name, loc, radius, depth, mat, vertices=24, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(mat)
    return o


def add_detail_geometry(mats, points):
    xs = [p.x for p in points]
    ys = [p.y for p in points]
    zs = [p.z for p in points]
    minx, maxx, miny, maxy, minz, maxz = min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)
    # The Meshy scan imports as chunky terrain/building strata. Put the
    # material-detail layer just above the highest scan surface so roads,
    # containers, vegetation, water, and lights read clearly from the aerial
    # camera instead of being hidden inside the raw grey mesh.
    base_y = maxy + 0.08
    span_x = maxx - minx
    span_z = maxz - minz

    # Road overlay, lane paint, crosswalks, patches, tire/oil stains.
    road_y = base_y + 0.04
    cube("real_asphalt_main_loop_with_tire_wear", (0, road_y, 0), (span_x * 0.52, 0.035, span_z * 0.065), mats["asphalt"])
    cube("real_asphalt_cross_axis_logistics_road", (0, road_y + 0.01, 0), (span_x * 0.065, 0.035, span_z * 0.48), mats["asphalt"])
    for i in range(-7, 8):
        cube("painted_lane_marking_worn", (i * span_x * 0.055, road_y + 0.06, 0), (span_x * 0.018, 0.012, span_z * 0.004), mats["lane"])
    for i in range(-4, 5):
        cube("crosswalk_bar_painted_and_weathered", (span_x * 0.15, road_y + 0.07, i * span_z * 0.012), (span_x * 0.035, 0.012, span_z * 0.0022), mats["lane"])
    for i in range(22):
        x = minx + random.random() * span_x
        z = minz + random.random() * span_z
        mat = mats["wet"] if i % 3 == 0 else mats["patched_asphalt"]
        cube("oil_stain_puddle_or_patch_repair", (x, road_y + 0.08, z), (span_x * (0.01 + random.random() * 0.025), 0.006, span_z * (0.004 + random.random() * 0.018)), mat)

    # Reflective river/wetland edge.
    cube("clean_reflective_water_natural_shoreline", (span_x * 0.34, base_y - 0.02, maxz - span_z * 0.10), (span_x * 0.28, 0.018, span_z * 0.16), mats["water"])
    cube("mud_gravel_wet_shoreline_transition", (span_x * 0.22, base_y, maxz - span_z * 0.24), (span_x * 0.34, 0.022, span_z * 0.032), mats["soil"])

    # Container yard with stacked, weathered containers.
    container_mats = [mats["container_red"], mats["container_blue"], mats["container_green"]]
    yard_x = maxx - span_x * 0.20
    yard_z = minz + span_z * 0.25
    for row in range(5):
        for col in range(7):
            h = 1 + (1 if (row + col) % 3 == 0 else 0)
            for level in range(h):
                mat = container_mats[(row * 7 + col + level) % len(container_mats)]
                c = cube("shipping_container_rust_scratches_faded_decals_locking_bars", (yard_x - col * 2.3, base_y + 0.55 + level * 1.05, yard_z + row * 1.4), (1.05, 0.48, 0.42), mat)
                c.rotation_euler[1] = 0.04 * ((row + col) % 2)
                cube("container_metal_locking_bar", (c.location.x + 1.06, c.location.y, c.location.z), (0.015, 0.46, 0.035), mats["brushed_steel"])

    # Cranes, tanks, pipes, electrical cabinets.
    for i in range(3):
        x = yard_x - i * 5.5
        z = yard_z + span_z * 0.18 + i * 1.2
        cyl("yellow_gantry_crane_column_weathered", (x - 1.5, base_y + 2.4, z), 0.09, 4.8, mats["yellow"], 16)
        cyl("yellow_gantry_crane_column_weathered", (x + 1.5, base_y + 2.4, z), 0.09, 4.8, mats["yellow"], 16)
        cube("yellow_gantry_crane_beam_edge_wear", (x, base_y + 4.8, z), (1.8, 0.08, 0.08), mats["yellow"])
    for i in range(5):
        x = minx + span_x * (0.22 + i * 0.055)
        z = maxz - span_z * 0.30
        cyl("steel_storage_tank_weathered_metal", (x, base_y + 1.0, z), 0.55, 2.0, mats["brushed_steel"], 32)
        cyl("industrial_pipe_run_weathered_metal", (x + 0.9, base_y + 0.55, z - 0.4), 0.055, 2.2, mats["painted_metal"], 14, (0, math.pi / 2, 0))
    for i in range(6):
        cube("electrical_cabinet_weathered_metal", (minx + span_x * 0.32 + i * 1.5, base_y + 0.65, minz + span_z * 0.36), (0.24, 0.62, 0.18), mats["painted_metal"])

    # Trees, bushes, moss/wild plants.
    random.seed(42)
    for i in range(72):
        x = minx + random.random() * span_x
        z = minz + random.random() * span_z
        if abs(x) < span_x * 0.20 and abs(z) < span_z * 0.16:
            continue
        trunk = cyl("tree_trunk", (x, base_y + 0.35, z), 0.07, 0.7, mats["soil"], 8)
        canopy = cyl("tree_canopy_real_grass_leaf_mass", (x, base_y + 0.88, z), 0.38 + random.random() * 0.18, 0.55, mats["grass"], 12)
        canopy.scale.z = 0.75
        if i % 4 == 0:
            cube("bushes_moss_wild_plants", (x + 0.45, base_y + 0.13, z - 0.28), (0.35, 0.12, 0.25), mats["grass"])

    # Warm interior lights on office/factory faces.
    for i in range(34):
        x = minx + span_x * (0.18 + random.random() * 0.55)
        z = minz + span_z * (0.24 + random.random() * 0.48)
        y = base_y + 2.2 + random.random() * 4.5
        cube("warm_interior_lighting_visible_through_windows", (x, y, z), (0.20, 0.025, 0.08), mats["light"])


def add_golden_hour_lighting(points):
    xs = [p.x for p in points]
    zs = [p.z for p in points]
    span = max(max(xs) - min(xs), max(zs) - min(zs))
    bpy.ops.object.light_add(type="SUN", location=(-span, span * 1.2, -span * 0.45))
    sun = bpy.context.object
    sun.name = "golden_hour_warm_sun_soft_shadows"
    sun.data.energy = 3.0
    sun.data.angle = math.radians(4.5)
    bpy.ops.object.light_add(type="AREA", location=(span * 0.1, span * 0.75, span * 0.2))
    area = bpy.context.object
    area.name = "soft_natural_ambient_archviz_fill"
    area.data.energy = 350
    area.data.size = span * 0.9
    bpy.context.scene.world = bpy.data.worlds.new("premium_archviz_golden_hour_world")
    bpy.context.scene.world.color = (0.78, 0.82, 0.84)


def export_scene():
    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format="GLB",
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=4,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    print("DONE", OUT, round(os.path.getsize(OUT) / 1048576, 2), "MB")


def main():
    reset_scene()
    source = next((p for p in SOURCE_CANDIDATES if is_glb(p)), None)
    if not source:
        raise RuntimeError("No valid source GLB found. Meshy direct download returned HTML, and fallback source is missing.")
    print("SOURCE", source)
    bpy.ops.import_scene.gltf(filepath=source)
    for obj in list(bpy.context.scene.objects):
        if obj.name == "Cube":
            bpy.data.objects.remove(obj, do_unlink=True)

    mats = material_library()
    for key in ("asphalt", "concrete", "warehouse", "painted_metal", "container_red", "container_blue", "container_green", "grass", "soil", "gravel"):
        add_noise_nodes(mats[key], scale=55 if "container" not in key else 28, bump_strength=0.04 if "container" not in key else 0.025)

    meshes, points = materialize_imported_meshes(mats)
    add_detail_geometry(mats, points)
    add_golden_hour_lighting(points)

    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.samples = 96
    bpy.context.scene.view_settings.view_transform = "Filmic"
    bpy.context.scene.view_settings.look = "Medium High Contrast"
    print("MESHES", len(meshes), "MATERIALS", len(bpy.data.materials))
    export_scene()


if __name__ == "__main__":
    main()
