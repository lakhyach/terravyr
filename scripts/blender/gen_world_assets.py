# Terravyr V26 — "living world" asset generator (Blender 5.1, headless).
#
# Generates GLB assets for the dashboard ecosystem + risk threat environment.
# Design rules learned from V25 review:
#   * TERRAIN is a raised, continuous landmass (mostly above water level) with a
#     single narrow carved river channel — forest ground must dominate, not water.
#   * WATER is a thin river RIBBON only (non-river faces are deleted), sitting just
#     below the riverbanks — never a full plane.
#   * Every ground-placed asset is modelled from z=0 upward so its ORIGIN sits at
#     its BASE. That guarantees nothing floats when placed at terrain height.
#   * Business entities map to meaningful structures (facility / sensor tower /
#     audit building / weather station / land parcel), not decorative trees.
#   * Trees are environmental decoration only, authored as separate trunk+canopy
#     meshes so the runtime can GPU-instance them.
#
# Run with:
#   blender --background --python scripts/blender/gen_world_assets.py
import bpy, bmesh, math, os
from mathutils import Vector, noise

OUT = os.path.abspath(os.path.join(os.getcwd(), "public", "models"))
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials): bpy.data.materials.remove(mat)

def mat(name, color, emission=0.0, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value = (*color, 1.0)
        b.inputs["Emission Strength"].default_value = emission
    return m

def base_to_zero(objs):
    """Shift the given mesh objects so the lowest vertex sits at z=0 (origin at base)."""
    minz = min((o.matrix_world @ v.co).z for o in objs for v in o.data.vertices)
    for o in objs:
        for v in o.data.vertices: v.co.z -= minz
        o.data.update()

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if objs: bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True)
    verts = sum(len(o.data.vertices) for o in objs)
    print(f"[OK] {name}.glb  ({verts} verts)  -> {path}")

def join_selected():
    sel = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if len(sel) < 2: return
    bpy.ops.object.select_all(action="DESELECT")
    for o in sel: o.select_set(True)
    bpy.context.view_layer.objects.active = sel[0]
    bpy.ops.object.join()

RIVER_AMP, RIVER_FREQ, RIVER_HALF = 6.0, 0.16, 2.4  # river path + half-width
def river_y(x): return math.sin(x * RIVER_FREQ) * RIVER_AMP

# ── TERRAIN: raised continuous landmass, gentle hills, one carved river ─────
def gen_terrain():
    reset()
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160, y_subdivisions=160, size=48)
    obj = bpy.context.active_object
    me = obj.data
    bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts:
        p = v.co
        # raised base so the whole landmass sits ABOVE water level
        h = 1.6
        h += noise.noise(Vector((p.x * 0.06, p.y * 0.06, 0.0))) * 2.2   # rolling hills
        h += noise.noise(Vector((p.x * 0.16, p.y * 0.16, 4.0))) * 0.8   # medium detail
        h += noise.noise(Vector((p.x * 0.5, p.y * 0.5, 9.0))) * 0.18    # fine roughness
        # carve a winding river valley (only near the river path)
        d = (p.y - river_y(p.x))
        carve = math.exp(-(d * d) / (2 * RIVER_HALF * RIVER_HALF))
        h -= carve * 3.4
        # soften the rim so edges fall away (island feel without a hard cliff)
        rim = max(abs(p.x), abs(p.y)) / 24.0
        h -= max(0.0, rim - 0.82) * 6.0
        v.co.z = h
    bm.normal_update(); bm.to_mesh(me); bm.free()
    obj.data.materials.append(mat("terrain", (0.16, 0.22, 0.13), rough=0.96))
    bpy.ops.object.shade_smooth()
    export("terrain")

# ── WATER: a thin river RIBBON only (faces outside the channel are removed) ──
def gen_water():
    reset()
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=200, y_subdivisions=40, size=48)
    obj = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(obj.data)
    # bend the strip onto the river path and flatten just below the banks
    for v in bm.verts:
        v.co.y = v.co.y * 0.10 + river_y(v.co.x)   # compress to a ribbon along the path
        v.co.z = -0.35
    # delete faces whose centre falls outside the river band
    bmesh.ops.delete(
        bm,
        geom=[f for f in bm.faces if abs(f.calc_center_median().y - river_y(f.calc_center_median().x)) > RIVER_HALF * 1.15],
        context="FACES",
    )
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(obj.data); bm.free()
    obj.data.materials.append(mat("water", (0.10, 0.34, 0.46), emission=0.25, rough=0.12, metal=0.4))
    bpy.ops.object.shade_smooth()
    export("water")

# ── TREE: separate trunk + canopy meshes (so runtime can GPU-instance) ──────
def gen_tree():
    reset()
    # tapered trunk 0..1.3
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.13, radius2=0.06, depth=1.3, location=(0, 0, 0.65))
    trunk = bpy.context.active_object; trunk.name = "trunk"
    trunk.data.materials.append(mat("bark", (0.27, 0.19, 0.12), rough=0.95))
    # layered canopy: three overlapping displaced spheres sharing ONE leaf
    # material (single-material mesh => runtime can GPU-instance it).
    leaf = mat("leaf", (0.26, 0.48, 0.24), emission=0.05, rough=0.88)
    canopy_objs = []
    for i, (z, r) in enumerate([(1.55, 0.72), (1.95, 0.56), (1.35, 0.50)]):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(0, 0, z))
        c = bpy.context.active_object
        bm = bmesh.new(); bm.from_mesh(c.data)
        for v in bm.verts:
            v.co += v.co.normalized() * noise.noise(v.co * 2.4 + Vector((i, i, i))) * 0.18
        bm.to_mesh(c.data); bm.free()
        c.data.materials.append(leaf)
        canopy_objs.append(c)
    # join the canopy blobs into one "canopy" mesh; keep trunk separate
    bpy.ops.object.select_all(action="DESELECT")
    for c in canopy_objs: c.select_set(True)
    bpy.context.view_layer.objects.active = canopy_objs[0]
    bpy.ops.object.join()
    canopy = bpy.context.active_object; canopy.name = "canopy"
    base_to_zero([trunk, canopy])
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("tree")

# ── FACILITY (Supplier): operations hub — buildings + storage tanks ─────────
def gen_facility():
    reset()
    body = mat("fac_body", (0.62, 0.64, 0.66), rough=0.6, metal=0.2)
    roof = mat("fac_roof", (0.30, 0.33, 0.36), rough=0.7, metal=0.3)
    tank = mat("fac_tank", (0.78, 0.80, 0.82), rough=0.35, metal=0.7)
    glow = mat("fac_win", (0.95, 0.85, 0.55), emission=2.2)
    # main warehouse
    for (x, y, w, d, h, m) in [(0, 0, 1.6, 1.1, 0.9, body), (1.3, 0.2, 0.8, 0.8, 1.3, body), (-1.1, -0.3, 0.7, 0.7, 0.7, body)]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h / 2))
        b = bpy.context.active_object; b.scale = (w, d, h); b.data.materials.append(m)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, h + 0.05))
        r = bpy.context.active_object; r.scale = (w * 1.05, d * 1.05, 0.1); r.data.materials.append(roof)
    # storage tanks
    for (x, y, rad, h) in [(-1.4, 0.9, 0.4, 1.0), (-0.6, 1.2, 0.32, 0.8)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=rad, depth=h, location=(x, y, h / 2))
        t = bpy.context.active_object; t.data.materials.append(tank)
    # lit windows strip on the main building
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.56, 0.5))
    win = bpy.context.active_object; win.scale = (1.2, 0.02, 0.18); win.data.materials.append(glow)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_flat()
    export("facility")

# ── TOWER (Evidence): sensor / monitoring tower with dish + emissive tip ────
def gen_tower():
    reset()
    steel = mat("twr_steel", (0.40, 0.43, 0.47), rough=0.5, metal=0.6)
    dishm = mat("twr_dish", (0.80, 0.82, 0.85), rough=0.4, metal=0.3)
    sig = mat("twr_sig", (0.55, 0.85, 1.0), emission=4.0)
    # tapered mast 0..2.4
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.22, radius2=0.07, depth=2.4, location=(0, 0, 1.2))
    mast = bpy.context.active_object; mast.data.materials.append(steel); mast.rotation_euler = (0, 0, math.pi / 4)
    # cross braces
    for z in (0.7, 1.5):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z))
        br = bpy.context.active_object; br.scale = (0.34, 0.04, 0.03); br.data.materials.append(steel)
    # sensor dish near top
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.34, depth=0.08, location=(0.15, 0, 2.05))
    dish = bpy.context.active_object; dish.rotation_euler = (math.pi / 2.6, 0, 0); dish.data.materials.append(dishm)
    # emissive signal beacon at the very top
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.12, location=(0, 0, 2.45))
    tip = bpy.context.active_object; tip.data.materials.append(sig)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("tower")

# ── AUDIT (Audit): inspection building with pitched roof + lit doorway ──────
def gen_audit():
    reset()
    wall = mat("aud_wall", (0.66, 0.62, 0.55), rough=0.7)
    roof = mat("aud_roof", (0.45, 0.20, 0.16), rough=0.6)
    door = mat("aud_door", (0.55, 0.95, 0.70), emission=2.0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.55))
    b = bpy.context.active_object; b.scale = (1.5, 1.1, 1.1); b.data.materials.append(wall)
    # pitched roof (cone with 4 sides)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.15, radius2=0.0, depth=0.7, location=(0, 0, 1.45))
    r = bpy.context.active_object; r.rotation_euler = (0, 0, math.pi / 4); r.scale = (1.0, 0.78, 1.0); r.data.materials.append(roof)
    # lit doorway
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.56, 0.34))
    d = bpy.context.active_object; d.scale = (0.34, 0.02, 0.55); d.data.materials.append(door)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_flat()
    export("audit")

# ── WEATHER (Forecast): monitoring station — pole, vane, emissive beacon ────
def gen_weather():
    reset()
    pole = mat("wx_pole", (0.50, 0.52, 0.55), rough=0.5, metal=0.5)
    inst = mat("wx_inst", (0.20, 0.22, 0.26), rough=0.5, metal=0.4)
    beam = mat("wx_beam", (1.0, 0.78, 0.35), emission=4.5)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.06, depth=2.0, location=(0, 0, 1.0))
    p = bpy.context.active_object; p.data.materials.append(pole)
    # instrument box
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.7))
    ib = bpy.context.active_object; ib.scale = (0.3, 0.3, 0.3); ib.data.materials.append(inst)
    # anemometer cross
    for a in range(3):
        ang = a * 2 * math.pi / 3
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(ang) * 0.28, math.sin(ang) * 0.28, 2.0))
        arm = bpy.context.active_object; arm.scale = (0.3, 0.03, 0.02); arm.rotation_euler = (0, 0, ang); arm.data.materials.append(pole)
    # emissive forecast beacon
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.16, location=(0, 0, 2.2))
    bcn = bpy.context.active_object; bcn.data.materials.append(beam)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("weather")

# ── PARCEL (Plot): a flat land parcel patch with a raised emissive border ───
def gen_parcel():
    reset()
    soil = mat("plot_soil", (0.22, 0.26, 0.15), rough=0.95)
    edge = mat("plot_edge", (0.45, 0.85, 0.55), emission=1.6)
    bpy.ops.mesh.primitive_plane_add(size=2.0, location=(0, 0, 0.02))
    pl = bpy.context.active_object; pl.data.materials.append(soil)
    # four thin raised border bars
    for (x, y, sx, sy) in [(0, 1.0, 2.0, 0.06), (0, -1.0, 2.0, 0.06), (1.0, 0, 0.06, 2.0), (-1.0, 0, 0.06, 2.0)]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, 0.06))
        b = bpy.context.active_object; b.scale = (sx, sy, 0.12); b.data.materials.append(edge)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    export("parcel")

# ── DRONE: AI monitoring probe (flies — origin centred) ─────────────────────
def gen_drone():
    reset()
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.4)
    body = bpy.context.active_object; body.scale = (1.0, 1.0, 0.4)
    body.data.materials.append(mat("drone_body", (0.12, 0.14, 0.18), rough=0.4, metal=0.6))
    light = mat("drone_light", (0.5, 0.9, 1.0), emission=4.0)
    for a in range(4):
        ang = a * math.pi / 2
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(ang) * 0.6, math.sin(ang) * 0.6, 0))
        arm = bpy.context.active_object; arm.scale = (0.5, 0.05, 0.04); arm.rotation_euler = (0, 0, ang)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.1, location=(math.cos(ang) * 0.95, math.sin(ang) * 0.95, 0))
        tip = bpy.context.active_object; tip.data.materials.append(light)
    join_selected()
    bpy.ops.object.shade_smooth()
    export("drone")

# ── ANTENNA: rooftop comms mast — replaces floating data spheres ────────────
def gen_antenna():
    reset()
    steel = mat("ant_steel", (0.32, 0.34, 0.38), rough=0.5, metal=0.7)
    # mast
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.04, depth=1.1, location=(0, 0, 0.55))
    m = bpy.context.active_object; m.data.materials.append(steel)
    # small dish
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.16, depth=0.04, location=(0.1, 0, 0.8))
    d = bpy.context.active_object; d.rotation_euler = (math.pi / 2.4, 0, 0); d.data.materials.append(steel)
    # cross strut
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.95))
    c = bpy.context.active_object; c.scale = (0.22, 0.02, 0.02); c.data.materials.append(steel)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("antenna")

# ── POWERPOLE: utility pole with crossarm (environmental storytelling) ──────
def gen_powerpole():
    reset()
    wood = mat("pp_wood", (0.28, 0.20, 0.13), rough=0.92)
    metal = mat("pp_metal", (0.3, 0.32, 0.35), rough=0.6, metal=0.4)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.08, depth=2.6, location=(0, 0, 1.3))
    p = bpy.context.active_object; p.data.materials.append(wood)
    for z in (2.2, 2.45):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z))
        a = bpy.context.active_object; a.scale = (0.9, 0.07, 0.07); a.data.materials.append(wood)
    # insulators
    for x in (-0.38, 0, 0.38):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.05, depth=0.12, location=(x, 0, 2.32))
        i = bpy.context.active_object; i.data.materials.append(metal)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("powerpole")

# ── CONTAINER: shipping/cargo container (loading-yard storytelling) ─────────
def gen_container():
    reset()
    body = mat("cont_body", (0.62, 0.30, 0.22), rough=0.65, metal=0.2)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.32))
    b = bpy.context.active_object; b.scale = (1.5, 0.66, 0.64); b.data.materials.append(body)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    base_to_zero(objs)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_flat()
    export("container")

# ── SHRUB: low bush cluster (vegetation variety) ────────────────────────────
def gen_shrub():
    reset()
    leaf = mat("shrub_leaf", (0.22, 0.40, 0.20), emission=0.04, rough=0.9)
    for (x, y, r) in [(0, 0, 0.34), (0.22, 0.12, 0.26), (-0.18, 0.14, 0.24), (0.05, -0.2, 0.22)]:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(x, y, r * 0.85))
        c = bpy.context.active_object
        bm = bmesh.new(); bm.from_mesh(c.data)
        for v in bm.verts: v.co += v.co.normalized() * noise.noise(v.co * 3.0) * 0.08
        bm.to_mesh(c.data); bm.free()
        c.data.materials.append(leaf)
    join_selected()
    obj = bpy.context.active_object
    base_to_zero([obj])
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("shrub")

# ── TREE2: tropical palm species (trunk + frond canopy, single-material) ────
def gen_tree2():
    reset()
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.10, radius2=0.06, depth=2.1, location=(0, 0, 1.05))
    trunk = bpy.context.active_object; trunk.name = "trunk"
    trunk.data.materials.append(mat("palm_bark", (0.32, 0.24, 0.15), rough=0.92))
    frond = mat("palm_frond", (0.20, 0.44, 0.22), emission=0.05, rough=0.85)
    fronds = []
    for a in range(7):
        ang = a * 2 * math.pi / 7
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.5, location=(math.cos(ang) * 0.45, math.sin(ang) * 0.45, 2.05))
        f = bpy.context.active_object
        f.scale = (0.95, 0.22, 0.12); f.rotation_euler = (0, 0.5, ang); f.data.materials.append(frond)
        fronds.append(f)
    bpy.ops.object.select_all(action="DESELECT")
    for f in fronds: f.select_set(True)
    bpy.context.view_layer.objects.active = fronds[0]
    bpy.ops.object.join()
    canopy = bpy.context.active_object; canopy.name = "canopy"
    base_to_zero([trunk, canopy])
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.shade_smooth()
    export("tree2")

for fn in (gen_terrain, gen_water, gen_tree, gen_tree2, gen_shrub, gen_facility, gen_tower, gen_audit, gen_weather, gen_parcel, gen_drone, gen_antenna, gen_powerpole, gen_container):
    try:
        fn()
    except Exception as e:
        print(f"[FAIL] {fn.__name__}: {e}")

print("[DONE] world assets generated")
