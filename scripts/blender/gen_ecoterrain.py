# Terravyr — large ecosystem terrain + winding river for the industrial digital
# twin. Rolling hills, raised landmass, a single carved river channel.
# River path constants (match the scene): y = sin(x*FREQ)*AMP, half-width HALF.
#   blender --background --python scripts/blender/gen_ecoterrain.py
import bpy, bmesh, math, os
from mathutils import Vector, noise

OUT = os.path.abspath(os.path.join(os.getcwd(), "public", "models"))
SIZE = 280
AMP, FREQ, HALF = 34.0, 0.045, 16.0

def reset():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials): bpy.data.materials.remove(mat)

def mat(name, color, emission=0.0, rough=0.95, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if "Emission Color" in b.inputs:
        b.inputs["Emission Color"].default_value = (*color, 1.0); b.inputs["Emission Strength"].default_value = emission
    return m

def export(name):
    bpy.ops.object.select_all(action="SELECT")
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if objs: bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    print(f"[OK] {name}.glb ({sum(len(o.data.vertices) for o in objs)} verts)")

def river_y(x): return math.sin(x * FREQ) * AMP

def gen_ecoterrain():
    reset()
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=200, y_subdivisions=200, size=SIZE)
    obj = bpy.context.active_object; me = obj.data
    bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts:
        p = v.co
        h = 4.0
        h += noise.noise(Vector((p.x * 0.012, p.y * 0.012, 0.0))) * 14.0   # rolling hills
        h += noise.noise(Vector((p.x * 0.03, p.y * 0.03, 4.0))) * 5.0       # medium
        h += noise.noise(Vector((p.x * 0.09, p.y * 0.09, 9.0))) * 1.2       # fine
        d = p.y - river_y(p.x)
        carve = math.exp(-(d * d) / (2 * HALF * HALF))
        h -= carve * 12.0                                                    # river valley
        rim = max(abs(p.x), abs(p.y)) / (SIZE / 2)
        h -= max(0.0, rim - 0.84) * 60.0                                     # soft falloff at edges
        v.co.z = h
    bm.normal_update(); bm.to_mesh(me); bm.free()
    obj.data.materials.append(mat("ecoterrain", (0.20, 0.26, 0.15)))
    bpy.ops.object.shade_smooth()
    export("ecoterrain")

def gen_ecowater():
    reset()
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=240, y_subdivisions=40, size=SIZE)
    obj = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(obj.data)
    for v in bm.verts:
        v.co.y = v.co.y * 0.12 + river_y(v.co.x)
        v.co.z = -1.4
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().y - river_y(f.calc_center_median().x)) > HALF * 1.2], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(obj.data); bm.free()
    obj.data.materials.append(mat("ecowater", (0.10, 0.34, 0.46), rough=0.12, metal=0.4))
    bpy.ops.object.shade_smooth()
    export("ecowater")

for fn in (gen_ecoterrain, gen_ecowater):
    try: fn()
    except Exception as e: print(f"[FAIL] {fn.__name__}: {e}")
print("[DONE] eco terrain")
