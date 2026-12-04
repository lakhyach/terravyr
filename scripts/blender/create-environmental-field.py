import math
import random
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "public" / "models" / "environmental-intelligence-field.glb"
random.seed(4107)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def material(name, color, emission=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.blend_method = "BLEND"
    mat.show_transparent_back = True
    principled = mat.node_tree.nodes.get("Principled BSDF")
    if principled:
        principled.inputs["Base Color"].default_value = color
        principled.inputs["Alpha"].default_value = alpha
        principled.inputs["Emission Color"].default_value = color
        principled.inputs["Emission Strength"].default_value = emission
        principled.inputs["Roughness"].default_value = 0.88
    return mat


def make_ico(name, location, scale, mat, subdivisions=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = (scale, scale, scale)
    obj.data.materials.append(mat)
    return obj


def build_field():
    clear_scene()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    glow = material("soft chlorophyll glow", (0.82, 1.0, 0.54, 0.88), emission=1.8, alpha=0.88)
    pearl = material("warm atmospheric dust", (0.94, 1.0, 0.78, 0.62), emission=0.9, alpha=0.62)
    root = bpy.data.objects.new("environmental_intelligence_field", None)
    bpy.context.collection.objects.link(root)

    for index in range(52):
        angle = random.random() * math.tau
        radius = random.random() ** 0.66
        location = (
            math.cos(angle) * radius * 2.18,
            (random.random() - 0.5) * 1.08,
            (random.random() - 0.5) * 1.72,
        )
        scale = 0.014 + random.random() * 0.034
        obj = make_ico(f"ambient_particle_{index + 1:02}", location, scale, pearl, subdivisions=1)
        obj.parent = root

    for index in range(9):
        angle = index / 9 * math.tau + random.random() * 0.24
        radius = 0.42 + random.random() * 1.44
        location = (
            math.cos(angle) * radius * 1.38,
            math.sin(angle * 0.7) * 0.36 + (random.random() - 0.5) * 0.2,
            math.sin(angle) * radius * 0.56 + (random.random() - 0.5) * 0.36,
        )
        scale = 0.07 + random.random() * 0.05
        obj = make_ico(f"operational_node_{index + 1:02}", location, scale, glow, subdivisions=2)
        obj.parent = root

    bpy.ops.object.light_add(type="AREA", location=(-2.4, 1.1, 2.2))
    key = bpy.context.object
    key.name = "soft_environment_key_light"
    key.data.energy = 320
    key.data.size = 5.0
    key.parent = root

    bpy.ops.object.camera_add(location=(0, 0.18, 5.0), rotation=(math.radians(88), 0, 0))
    bpy.context.scene.camera = bpy.context.object

    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT),
        export_format="GLB",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_yup=True,
        export_apply=True,
    )


if __name__ == "__main__":
    build_field()
    print(f"Exported {OUTPUT}")
