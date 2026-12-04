# Export the downloaded "Realistic isometric cargo port" Blender scene to a
# full-quality GLB (textures embedded, animations included) for the web app.
# Run: blender --background --python scripts/blender/export_cargo_port.py
import bpy, os

SRC = os.path.abspath(os.path.join(os.getcwd(), "public", "cargo_port_src", "industry", "industry.blend"))
OUT_DIR = os.path.abspath(os.path.join(os.getcwd(), "public", "models", "cargo_port"))
OUT = os.path.join(OUT_DIR, "cargo_port.glb")
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SRC)

# Make sure external images are found relative to the blend, then pack them so
# the GLB embeds every texture at full resolution (no downgrade).
try:
    bpy.ops.file.find_missing_files(directory=os.path.join(os.path.dirname(SRC), "textures"))
except Exception as e:
    print("find_missing_files:", e)
try:
    bpy.ops.file.pack_all()
except Exception as e:
    print("pack_all:", e)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
print("OBJECTS", len(bpy.data.objects), "MESHES", len(meshes), "ACTIONS", len(bpy.data.actions), "MATERIALS", len(bpy.data.materials))
for a in bpy.data.actions:
    print("  ACTION:", a.name, "frames", a.frame_range[:])

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_apply=True,
    export_animations=True,
    export_yup=True,
    export_image_format="AUTO",
)
print("DONE", OUT, round(os.path.getsize(OUT) / 1048576, 1), "MB")
