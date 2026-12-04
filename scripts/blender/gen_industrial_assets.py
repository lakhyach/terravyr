# Terravyr — extra modular industrial assets for the ecosystem digital twin.
# Low-poly GLBs, origin at base (z=0) so they sit on terrain. Vehicles face +X.
#   blender --background --python scripts/blender/gen_industrial_assets.py
import bpy, math, os

OUT = os.path.abspath(os.path.join(os.getcwd(), "public", "models", "industrial"))
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials): bpy.data.materials.remove(mat)

def mat(name, color, emission=0.0, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value = (*color, 1.0); b.inputs["Emission Strength"].default_value = emission
    return m

def cube(sx, sy, sz, x, y, z, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object; o.scale = (sx, sy, sz); o.data.materials.append(m); return o

def cyl(r, h, x, y, z, m, rot=(0, 0, 0), v=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object; o.rotation_euler = rot; o.data.materials.append(m); return o

def base_to_zero(objs):
    minz = min((o.matrix_world @ v.co).z for o in objs for v in o.data.vertices)
    for o in objs:
        for v in o.data.vertices: v.co.z -= minz
        o.data.update()

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if objs: bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    print(f"[OK] {name}.glb ({sum(len(o.data.vertices) for o in objs)} verts)")

# ── TRUCK (cab + box trailer + wheels), length along X, ~7 long ──
def gen_truck():
    reset()
    cab = mat("t_cab", (0.85, 0.86, 0.88), rough=0.5)
    box = mat("t_box", (0.80, 0.82, 0.85), rough=0.6)
    tyre = mat("t_tyre", (0.05, 0.05, 0.06), rough=0.9)
    chassis = mat("t_ch", (0.15, 0.16, 0.18), rough=0.6, metal=0.3)
    cube(6.6, 2.4, 0.5, 0, 0, 0.85, chassis)              # chassis
    cube(1.7, 2.3, 1.9, 2.4, 0, 2.0, cab)                  # cab
    cube(0.05, 2.0, 1.0, 3.28, 0, 2.3, mat("t_glass", (0.2, 0.3, 0.4), rough=0.1, metal=0.6))  # windshield
    cube(4.3, 2.3, 2.4, -0.8, 0, 2.3, box)                 # trailer box
    for (x, y) in [(2.2, 1.25), (2.2, -1.25), (-1.4, 1.25), (-1.4, -1.25), (-2.6, 1.25), (-2.6, -1.25)]:
        cyl(0.55, 0.4, x, y, 0.55, tyre, rot=(math.pi / 2, 0, 0), v=14)
    base_to_zero([o for o in bpy.context.scene.objects if o.type == "MESH"])
    export("truck")

# ── FORKLIFT (body + mast + forks + wheels), ~2.5 long ──
def gen_forklift():
    reset()
    body = mat("f_body", (0.92, 0.62, 0.05), rough=0.5)   # safety yellow
    dark = mat("f_dark", (0.1, 0.1, 0.12), rough=0.7, metal=0.3)
    tyre = mat("f_tyre", (0.05, 0.05, 0.06), rough=0.9)
    cube(2.0, 1.3, 1.0, -0.2, 0, 0.8, body)                # body
    cube(0.9, 1.1, 1.0, -0.5, 0, 1.7, dark)                # cage/seat back
    cube(0.18, 1.0, 2.4, 0.95, 0, 1.3, dark)               # mast
    cube(0.9, 0.12, 0.1, 1.5, 0.35, 0.25, dark)            # fork
    cube(0.9, 0.12, 0.1, 1.5, -0.35, 0.25, dark)           # fork
    for (x, y) in [(0.7, 0.7), (0.7, -0.7), (-0.9, 0.7), (-0.9, -0.7)]:
        cyl(0.4, 0.3, x, y, 0.4, tyre, rot=(math.pi / 2, 0, 0), v=12)
    base_to_zero([o for o in bpy.context.scene.objects if o.type == "MESH"])
    export("forklift")

# ── SILO (tall storage tank cluster) ──
def gen_silo():
    reset()
    metal = mat("s_metal", (0.78, 0.79, 0.82), rough=0.4, metal=0.5)
    cap = mat("s_cap", (0.6, 0.62, 0.66), rough=0.5, metal=0.4)
    for (x, y) in [(0, 0), (2.4, 0.3), (-2.0, -0.4)]:
        cyl(1.1, 5.5, x, y, 2.75, metal)
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=1.15, radius2=0, depth=0.9, location=(x, y, 5.95))
        bpy.context.active_object.data.materials.append(cap)
    base_to_zero([o for o in bpy.context.scene.objects if o.type == "MESH"])
    export("silo")

# ── COOLING TOWER (hyperboloid-ish stack) ──
def gen_coolingtower():
    reset()
    conc = mat("ct", (0.62, 0.63, 0.64), rough=0.85)
    cyl(2.6, 1.0, 0, 0, 0.5, conc, v=24)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=2.6, radius2=1.8, depth=5.5, location=(0, 0, 3.7))
    bpy.context.active_object.data.materials.append(conc)
    base_to_zero([o for o in bpy.context.scene.objects if o.type == "MESH"])
    export("coolingtower")

for fn in (gen_truck, gen_forklift, gen_silo, gen_coolingtower):
    try: fn()
    except Exception as e: print(f"[FAIL] {fn.__name__}: {e}")
print("[DONE] industrial assets")
