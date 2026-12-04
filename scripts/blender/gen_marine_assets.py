# Terravyr — marine + surrounding-environment assets for the cargo-port world.
# Generates low-poly GLBs (matching the imported harbour style) that the scene
# animates around the port: a tugboat, a cargo ship, a navigation buoy, and a
# distant industrial-coast silhouette block. Waterline is at z=0 (hull below),
# so placing at the ocean Y floats them correctly.
#   blender --background --python scripts/blender/gen_marine_assets.py
import bpy, bmesh, math, os
from mathutils import Vector

OUT = os.path.abspath(os.path.join(os.getcwd(), "public", "models", "marine"))
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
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

def cube(sx, sy, sz, x, y, z, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object; o.scale = (sx, sy, sz); o.data.materials.append(material)
    return o

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if objs: bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    print(f"[OK] {name}.glb ({sum(len(o.data.vertices) for o in objs)} verts)")

def taper_bow(obj, axis_pos=1):
    # pinch the +X end of a hull to form a bow
    me = obj.data
    for v in me.vertices:
        if (v.co.x > 0) == (axis_pos > 0) and abs(v.co.x) > 0.3:
            v.co.y *= 0.25
    me.update()

# ── TUGBOAT (length ~ along X) — small harbour vessel that circles the port ──
def gen_tugboat():
    reset()
    hull = mat("tug_hull", (0.10, 0.10, 0.12), rough=0.6)
    red = mat("tug_red", (0.55, 0.10, 0.08), rough=0.6)
    white = mat("tug_cabin", (0.85, 0.86, 0.88), rough=0.5)
    fun = mat("tug_funnel", (0.20, 0.20, 0.22), rough=0.6)
    glow = mat("tug_light", (1.0, 0.85, 0.5), emission=4.0)
    h = cube(6.0, 2.4, 1.4, 0, 0, 0.1, hull); taper_bow(h)
    cube(6.2, 2.5, 0.4, 0, 0, 0.9, red)               # red waterline band / deck rim
    cube(2.6, 1.8, 1.3, -0.8, 0, 1.75, white)          # cabin
    cube(2.2, 1.4, 0.5, -0.8, 0, 2.5, white)           # cabin roof
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.45, depth=1.4, location=(0.6, 0, 2.4))
    bpy.context.active_object.data.materials.append(fun)  # funnel
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.16, location=(-0.8, 0, 3.0))
    bpy.context.active_object.data.materials.append(glow)  # mast light
    export("tugboat")

# ── CARGO SHIP — large container vessel drifting in the distance ──
def gen_cargoship():
    reset()
    hull = mat("cs_hull", (0.12, 0.16, 0.22), rough=0.6)
    rust = mat("cs_band", (0.45, 0.20, 0.12), rough=0.7)
    bridge = mat("cs_bridge", (0.86, 0.87, 0.9), rough=0.5)
    palette = [(0.7, 0.2, 0.15), (0.15, 0.35, 0.6), (0.85, 0.7, 0.2), (0.2, 0.5, 0.3), (0.8, 0.8, 0.82)]
    h = cube(30, 6, 3.2, 0, 0, 0.3, hull); taper_bow(h)
    cube(30.4, 6.2, 0.7, 0, 0, 2.0, rust)              # hull band
    # container stacks on deck
    for i, gx in enumerate(range(-11, 12, 3)):
        for k in range(2):
            c = mat(f"cs_c{i}{k}", palette[(i + k) % len(palette)], rough=0.6)
            cube(2.6, 5.0, 1.3, gx, 0, 2.7 + k * 1.4, c)
    cube(4.5, 5.2, 5.0, 11, 0, 4.5, bridge)            # bridge/superstructure at stern
    export("cargoship")

# ── NAVIGATION BUOY — small float with a blinking light ──
def gen_buoy():
    reset()
    body = mat("buoy_body", (0.85, 0.18, 0.10), rough=0.5)
    dark = mat("buoy_base", (0.12, 0.12, 0.14), rough=0.6)
    glow = mat("buoy_light", (1.0, 0.4, 0.3), emission=5.0)
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.9, radius2=0.5, depth=1.4, location=(0, 0, 0.5))
    bpy.context.active_object.data.materials.append(body)
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.18, depth=1.0, location=(0, 0, 1.5))
    bpy.context.active_object.data.materials.append(dark)   # mast
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.22, location=(0, 0, 2.1))
    bpy.context.active_object.data.materials.append(glow)   # light
    export("buoy")

# ── DISTANT COAST SILHOUETTE — a low industrial skyline band (fog-faded) ──
def gen_coast():
    reset()
    sil = mat("coast", (0.18, 0.20, 0.24), rough=0.9)
    # a ribbon of varied boxes (warehouses, tanks, cranes, towers)
    import random; random.seed(7)
    x = -120
    while x < 120:
        w = random.uniform(6, 16); ht = random.uniform(6, 26); d = random.uniform(6, 14)
        cube(w, d, ht, x + w / 2, random.uniform(-6, 6), ht / 2, sil)
        if random.random() > 0.6:  # occasional tall stack / tower
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=random.uniform(0.8, 2.2), depth=random.uniform(10, 30), location=(x + w / 2, 0, 0))
            o = bpy.context.active_object; o.location.z = o.dimensions.z / 2; o.data.materials.append(sil)
        x += w + random.uniform(2, 8)
    export("coast")

for fn in (gen_tugboat, gen_cargoship, gen_buoy, gen_coast):
    try: fn()
    except Exception as e: print(f"[FAIL] {fn.__name__}: {e}")
print("[DONE] marine assets")
