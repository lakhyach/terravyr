"""Reusable primitive helpers for Blender twin generators."""

from __future__ import annotations


def _reset(bpy):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def _create_material(bpy, name: str, color: tuple[float, float, float, float]):
    material = bpy.data.materials.new(name)
    material.diffuse_color = color
    return material


def _box(bpy, name: str, width: float, length: float, height: float, location: tuple[float, float, float], material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (width, length, max(height, 0.08))
    obj.data.materials.append(material)
    return obj


def _cylinder(bpy, name: str, radius: float, depth: float, location: tuple[float, float, float], material, vertices: int = 12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj
