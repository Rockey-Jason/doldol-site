#!/usr/bin/env python3
"""Build the Dori universe's Blender-authored GLB asset library.

This is a reproducible, editable Blender source pipeline. The forms are custom
mesh assemblies with named parts, bevelled hard-surface elements, smooth organic
surfaces and PBR materials. It deliberately avoids external paid generators.
"""
from __future__ import annotations

import argparse
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--preview-dir", required=True)
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for block in list(datablocks):
            if block.users == 0:
                datablocks.remove(block)
    scene = bpy.context.scene
    for child in list(scene.collection.children):
        scene.collection.children.unlink(child)


def collection(name):
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll


def move_to_collection(obj, coll):
    for previous in list(obj.users_collection):
        previous.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def parent_keep_transform(obj, parent):
    matrix = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_world = matrix


def empty_root(name, coll):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.018
    coll.objects.link(obj)
    return obj


def make_material(name, color, metallic=0.0, roughness=0.55,
                  coat=0.0, subsurface=0.0, emission=None, emission_strength=0.0,
                  alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (color[0], color[1], color[2], alpha)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], alpha)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.26
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface
        bsdf.inputs["Subsurface Radius"].default_value = (0.7, 0.35, 0.2)
    if emission:
        socket = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if socket:
            socket.default_value = (emission[0], emission[1], emission[2], 1)
        strength = bsdf.inputs.get("Emission Strength")
        if strength:
            strength.default_value = emission_strength
    if alpha < 1:
        mat.surface_render_method = "DITHERED"
    return mat


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def shade_smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def apply_modifier(obj, modifier):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    obj.select_set(False)


def add_uv(name, coll, mat, loc, scale, segments=48, rings=32, rotation=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=loc)
    obj = move_to_collection(bpy.context.object, coll)
    obj.name = name
    obj.scale = scale
    if rotation:
        obj.rotation_euler = rotation
    assign(obj, mat)
    shade_smooth(obj)
    return obj


def add_cube(name, coll, mat, loc, scale, bevel=0.008, segments=4, rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = move_to_collection(bpy.context.object, coll)
    obj.name = name
    obj.scale = scale
    if rotation:
        obj.rotation_euler = rotation
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign(obj, mat)
    if bevel > 0:
        mod = obj.modifiers.new("Soft manufactured edges", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        apply_modifier(obj, mod)
    norm = obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    norm.keep_sharp = True
    apply_modifier(obj, norm)
    return obj


def add_cylinder(name, coll, mat, loc, radius, depth, vertices=48, bevel=0.002, rotation=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = move_to_collection(bpy.context.object, coll)
    obj.name = name
    if rotation:
        obj.rotation_euler = rotation
    assign(obj, mat)
    shade_smooth(obj)
    if bevel:
        mod = obj.modifiers.new("Machined edge", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        apply_modifier(obj, mod)
        norm = obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
        apply_modifier(obj, norm)
    return obj


def add_cone(name, coll, mat, loc, radius1, radius2, depth, vertices=32, rotation=None, bevel=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=loc)
    obj = move_to_collection(bpy.context.object, coll)
    obj.name = name
    if rotation:
        obj.rotation_euler = rotation
    assign(obj, mat)
    shade_smooth(obj)
    if bevel:
        mod = obj.modifiers.new("Rounded silhouette", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        apply_modifier(obj, mod)
    return obj


def add_curve(name, coll, mat, points, radius=0.002, resolution=16, cyclic=False):
    data = bpy.data.curves.new(name + "_Curve", "CURVE")
    data.dimensions = "3D"
    data.resolution_u = resolution
    data.bevel_depth = radius
    data.bevel_resolution = 4
    spline = data.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, co in zip(spline.bezier_points, points):
        point.co = co
        point.handle_left_type = "AUTO"
        point.handle_right_type = "AUTO"
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    assign(obj, mat)
    return obj


def add_ear(name, coll, mat, center_x, base_z, width, height, y_front=-0.088, thickness=0.014):
    # Rounded triangular ear with a real bevel, not a flat card.
    outline = [
        (-width * 0.50, 0.0),
        (-width * 0.55, height * 0.42),
        (-width * 0.30, height * 0.83),
        (0.0, height),
        (width * 0.30, height * 0.83),
        (width * 0.55, height * 0.42),
        (width * 0.50, 0.0),
    ]
    vertices = []
    for y in (y_front, y_front + thickness):
        for dx, dz in outline:
            vertices.append((center_x + dx, y, base_z + dz))
    n = len(outline)
    faces = [tuple(range(n)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    for face in mesh.polygons:
        face.use_smooth = False
    mod = obj.modifiers.new("Soft plush ear edge", "BEVEL")
    mod.width = min(thickness * 0.32, 0.0035)
    mod.segments = 4
    apply_modifier(obj, mod)
    norm = obj.modifiers.new("Ear normals", "WEIGHTED_NORMAL")
    apply_modifier(obj, norm)
    return obj


def make_dori(out_dir):
    coll = collection("Dori_Pembroke_Plush")
    root = empty_root("Dori_Root_17cm", coll)
    tan = make_material("Dori | warm caramel plush", (0.40, 0.19, 0.08), roughness=0.9, coat=0.04, subsurface=0.08)
    # Correct the palette without relying on a texture: soft, natural tan.
    tan.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.40, 0.19, 0.08, 1)
    cream = make_material("Dori | warm ivory plush", (0.94, 0.90, 0.82), roughness=0.92, coat=0.03, subsurface=0.07)
    paw = make_material("Dori | ivory paws", (0.97, 0.94, 0.88), roughness=0.94, subsurface=0.05)
    ear_inner = make_material("Dori | inner ear", (0.72, 0.43, 0.28), roughness=0.88, subsurface=0.04)
    nose = make_material("Dori | nose", (0.075, 0.048, 0.04), roughness=0.32, coat=0.35)
    eye = make_material("Dori | eyes", (0.035, 0.022, 0.018), roughness=0.16, coat=0.7)
    glint = make_material("Dori | eye glints", (1.0, 0.98, 0.9), roughness=0.12, emission=(1, 0.94, 0.8), emission_strength=0.08)
    seam = make_material("Dori | stitch thread", (0.83, 0.68, 0.51), roughness=0.95)
    mouth = make_material("Dori | embroidered mouth", (0.22, 0.13, 0.10), roughness=0.85)

    body = add_uv("Dori_Body_Tan", coll, tan, (0, 0.003, 0.073), (0.047, 0.082, 0.039))
    head = add_uv("Dori_Head", coll, tan, (0, -0.047, 0.119), (0.050, 0.046, 0.044))
    # Corgi's short, compact neck and white front chest/belly.
    chest = add_uv("Dori_Chest_Cream", coll, cream, (0, -0.055, 0.067), (0.033, 0.022, 0.032))
    belly = add_uv("Dori_Belly_Cream", coll, cream, (0, 0.010, 0.046), (0.036, 0.060, 0.017))
    # Broad ivory muzzle and two softly padded cheeks.
    add_uv("Dori_Muzzle_Center", coll, paw, (0, -0.085, 0.103), (0.029, 0.020, 0.019))
    add_uv("Dori_Cheek_Left", coll, paw, (-0.021, -0.080, 0.099), (0.019, 0.017, 0.016))
    add_uv("Dori_Cheek_Right", coll, paw, (0.021, -0.080, 0.099), (0.019, 0.017, 0.016))
    add_uv("Dori_Nose", coll, nose, (0, -0.104, 0.111), (0.008, 0.005, 0.006), 24, 16)
    add_uv("Dori_Eye_Left", coll, eye, (-0.025, -0.087, 0.129), (0.0053, 0.0034, 0.0072), 24, 16)
    add_uv("Dori_Eye_Right", coll, eye, (0.025, -0.087, 0.129), (0.0053, 0.0034, 0.0072), 24, 16)
    add_uv("Dori_Eye_Glint_Left", coll, glint, (-0.0265, -0.090, 0.132), (0.0016, 0.0012, 0.0020), 16, 12)
    add_uv("Dori_Eye_Glint_Right", coll, glint, (0.0235, -0.090, 0.132), (0.0016, 0.0012, 0.0020), 16, 12)
    add_curve("Dori_Embroidered_Smile", coll, mouth, [(0, -0.103, 0.100), (0, -0.104, 0.095), (-0.006, -0.101, 0.093)], 0.0011, 10)
    add_curve("Dori_Embroidered_Smile_R", coll, mouth, [(0, -0.103, 0.100), (0, -0.104, 0.095), (0.006, -0.101, 0.093)], 0.0011, 10)

    # Short triangular ears with inset panels; the silhouette stays recognizably corgi.
    for side, label in [(-1, "Left"), (1, "Right")]:
        ear = add_ear("Dori_Ear_" + label, coll, tan, side * 0.030, 0.143, 0.039, 0.030,
                      y_front=-0.070, thickness=0.014)
        ear.rotation_euler[1] = side * 0.12
        inner = add_uv("Dori_Ear_Inner_" + label, coll, ear_inner,
                       (side * 0.030, -0.081, 0.158), (0.010, 0.003, 0.016), 24, 16,
                       rotation=(0, side * 0.10, side * -0.08))
        # A tiny soft brow gives the toy a friendly expression.
        add_curve("Dori_Brow_" + label, coll, seam,
                  [(side * 0.017, -0.088, 0.139), (side * 0.024, -0.089, 0.140),
                   (side * 0.030, -0.086, 0.138)], 0.0010, 8)

    # Four deliberately short legs, with ivory paws and subtle seam rings.
    for y, axis in [(-0.050, "Front"), (0.055, "Back")]:
        for x, side in [(-0.030, "Left"), (0.030, "Right")]:
            leg = add_uv("Dori_Leg_" + axis + "_" + side, coll, tan,
                         (x, y, 0.027), (0.0155, 0.019, 0.024), 32, 20)
            foot = add_uv("Dori_Paw_" + axis + "_" + side, coll, paw,
                          (x, y - 0.005, 0.010), (0.016, 0.022, 0.010), 32, 20)
            add_curve("Dori_Paw_Stitch_" + axis + "_" + side, coll, seam,
                      [(x - 0.007, y - 0.021, 0.013), (x, y - 0.023, 0.014),
                       (x + 0.007, y - 0.021, 0.013)], 0.00075, 8)

    # Signature short tail; kept compact and tucked close to the back.
    tail = add_uv("Dori_Tail", coll, tan, (0, 0.087, 0.095), (0.016, 0.025, 0.018), 32, 20)
    add_uv("Dori_Tail_Tip", coll, tan, (0, 0.105, 0.101), (0.010, 0.012, 0.011), 24, 16)

    # Fine plush seam details around the back and shoulder line.
    add_curve("Dori_Back_Stitch", coll, seam,
              [(-0.025, 0.047, 0.105), (-0.020, 0.071, 0.108),
               (0, 0.082, 0.109), (0.020, 0.071, 0.108), (0.025, 0.047, 0.105)],
              0.0008, 16)
    for i in range(7):
        y = -0.015 + i * 0.013
        add_uv("Dori_Back_Stitch_%02d" % i, coll, seam, (0.046, y, 0.077),
               (0.0012, 0.0022, 0.0012), 12, 8)

    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "dori-plush-premium.glb")
    return coll


def make_engineer(out_dir):
    coll = collection("Doronium_Engineer")
    root = empty_root("Engineer_Root", coll)
    navy = make_material("Engineer | deep navy suit", (0.045, 0.13, 0.20), roughness=0.68)
    blue = make_material("Engineer | enamel blue", (0.06, 0.30, 0.42), metallic=0.22, roughness=0.42, coat=0.25)
    gold = make_material("Engineer | safety amber", (0.95, 0.55, 0.08), metallic=0.25, roughness=0.38)
    steel = make_material("Engineer | brushed titanium", (0.54, 0.67, 0.71), metallic=0.78, roughness=0.26)
    dark = make_material("Engineer | graphite", (0.025, 0.045, 0.055), metallic=0.42, roughness=0.4)
    glass = make_material("Engineer | cyan visor", (0.10, 0.50, 0.61), metallic=0.48, roughness=0.12, coat=0.9)
    cream = make_material("Engineer | warm ceramic", (0.86, 0.88, 0.83), metallic=0.06, roughness=0.56)

    add_uv("Engineer_Torso", coll, navy, (0, 0, 0.82), (0.30, 0.20, 0.36))
    add_cube("Engineer_Chest_Armor", coll, blue, (0, -0.186, 0.88), (0.36, 0.055, 0.25), 0.05)
    add_cube("Engineer_Chest_Badge", coll, gold, (0, -0.221, 0.90), (0.09, 0.014, 0.065), 0.012)
    add_cube("Engineer_Belt", coll, dark, (0, 0, 0.53), (0.57, 0.39, 0.11), 0.035)
    add_cube("Engineer_Backpack", coll, navy, (0, 0.225, 0.85), (0.32, 0.16, 0.42), 0.05)
    add_cube("Engineer_Pack_Panel", coll, gold, (0, 0.313, 0.89), (0.19, 0.018, 0.12), 0.018)
    add_uv("Engineer_Helmet", coll, gold, (0, 0, 1.36), (0.245, 0.225, 0.25))
    add_uv("Engineer_Visor", coll, glass, (0, -0.184, 1.365), (0.183, 0.056, 0.105))
    add_curve("Engineer_Visor_Rim", coll, steel,
              [(-0.19, -0.194, 1.36), (-0.14, -0.224, 1.46), (0, -0.239, 1.49),
               (0.14, -0.224, 1.46), (0.19, -0.194, 1.36)], 0.012, 12)
    for side, label in [(-1, "L"), (1, "R")]:
        add_uv("Engineer_Shoulder_" + label, coll, blue, (side * 0.34, 0, 1.03), (0.16, 0.19, 0.16))
        add_uv("Engineer_Glove_" + label, coll, dark, (side * 0.43, -0.015, 0.61), (0.11, 0.11, 0.10))
        add_uv("Engineer_Boot_" + label, coll, dark, (side * 0.17, -0.02, 0.12), (0.15, 0.23, 0.12))
        add_cube("Engineer_Leg_" + label, coll, blue, (side * 0.17, 0.0, 0.31), (0.19, 0.21, 0.36), 0.06)
        arm = add_uv("Engineer_Arm_" + label, coll, navy, (side * 0.38, 0.0, 0.81), (0.105, 0.12, 0.27))
        arm.rotation_euler[1] = side * -0.16
        add_cube("Engineer_Forearm_Guard_" + label, coll, gold, (side * 0.42, -0.04, 0.70), (0.13, 0.14, 0.08), 0.025)
    add_cylinder("Engineer_Utility_Collar", coll, steel, (0, 0, 1.16), 0.24, 0.055, 48, 0.01)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "engineer-premium.glb")
    return coll


def make_meat_tree(out_dir):
    coll = collection("Dori_Meat_Tree")
    root = empty_root("Meat_Tree_Root", coll)
    bark = make_material("Tree | warm bark", (0.25, 0.13, 0.07), roughness=0.92)
    bark_light = make_material("Tree | bark ridges", (0.42, 0.24, 0.11), roughness=0.9)
    leaf_a = make_material("Tree | deep leaf", (0.13, 0.34, 0.19), roughness=0.83)
    leaf_b = make_material("Tree | fresh leaf", (0.27, 0.52, 0.25), roughness=0.78)
    gold = make_material("Tree | fruit collar", (0.85, 0.50, 0.10), metallic=0.24, roughness=0.36)
    meat = make_material("Tree | Dori meat pod", (0.70, 0.31, 0.20), roughness=0.62, subsurface=0.05)
    meat_cream = make_material("Tree | pod fat detail", (0.93, 0.79, 0.63), roughness=0.8)
    add_cylinder("Tree_Trunk", coll, bark, (0, 0, 0.63), 0.105, 1.26, 24, 0.018)
    for index, angle in enumerate([-2.2, -1.1, -0.1, 0.85, 2.0]):
        x = math.cos(angle) * 0.21
        y = math.sin(angle) * 0.13
        z = 1.16 + 0.12 * math.sin(angle * 2)
        add_curve("Tree_Branch_%02d" % index, coll, bark_light,
                  [(0, 0, 0.82), (x * 0.48, y * 0.48, 1.02), (x, y, z)],
                  0.032, 12)
    for index, (x, y, z, scale) in enumerate([
        (-0.34, 0.02, 1.35, 0.35), (0.28, 0.04, 1.39, 0.36),
        (0, -0.18, 1.49, 0.40), (0, 0.18, 1.52, 0.38),
        (-0.18, 0.06, 1.75, 0.31), (0.20, -0.03, 1.74, 0.33)
    ]):
        add_uv("Tree_Canopy_%02d" % index, coll,
               leaf_a if index % 2 else leaf_b, (x, y, z),
               (scale, scale * 0.82, scale * 0.68), 32, 20)
    # Timed collectible pods are visually readable and individually named.
    for index, (x, y, z) in enumerate([
        (-0.29, -0.17, 1.18), (0.28, -0.13, 1.26), (-0.06, -0.24, 1.48),
        (0.17, 0.12, 1.46), (-0.22, 0.16, 1.58), (0.0, -0.06, 1.80)
    ]):
        pod = add_uv("Tree_Dori_Meat_Pod_%02d" % index, coll, meat,
                     (x, y, z), (0.052, 0.042, 0.070), 32, 20)
        add_cylinder("Tree_Pod_Stem_%02d" % index, coll, bark_light,
                     (x, y, z + 0.075), 0.008, 0.045, 12, 0.002)
        add_uv("Tree_Pod_Fat_%02d" % index, coll, meat_cream,
               (x, y - 0.038, z + 0.006), (0.022, 0.006, 0.011), 20, 12)
    add_cylinder("Tree_Collector_Collar", coll, gold, (0, 0, 0.18), 0.16, 0.07, 48, 0.008)
    add_cylinder("Tree_Planter_Base", coll, bark, (0, 0, 0.04), 0.22, 0.08, 48, 0.012)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "meat-tree-premium.glb")
    return coll


def make_crystal(out_dir):
    coll = collection("Dorониum_Crystal")
    root = empty_root("Doronium_Crystal_Root", coll)
    cyan = make_material("Doronium | ion blue crystal", (0.05, 0.64, 0.79), metallic=0.30,
                         roughness=0.18, coat=0.8, emission=(0.03, 0.42, 0.56), emission_strength=0.34)
    pale = make_material("Doronium | bright facets", (0.47, 0.92, 0.96), metallic=0.16,
                         roughness=0.16, coat=0.9, emission=(0.12, 0.55, 0.68), emission_strength=0.5)
    gold = make_material("Doronium | containment brass", (0.78, 0.48, 0.13), metallic=0.84, roughness=0.23)
    dark = make_material("Doronium | graphite base", (0.07, 0.15, 0.20), metallic=0.68, roughness=0.32)
    # Custom faceted hexagonal crystal, tapering to a sharp tip.
    sides = 8
    levels = [(0.06, 0.055), (0.15, 0.092), (0.40, 0.072), (0.58, 0.0)]
    verts = []
    for z, radius in levels:
        for i in range(sides):
            angle = (2 * math.pi * i / sides) + (0.13 if len(verts) else 0)
            verts.append((math.cos(angle) * radius, math.sin(angle) * radius, z))
    faces = []
    for lev in range(len(levels) - 1):
        for i in range(sides):
            a = lev * sides + i
            b = lev * sides + (i + 1) % sides
            c = (lev + 1) * sides + (i + 1) % sides
            d = (lev + 1) * sides + i
            faces.append((a, b, c, d))
    faces.append(tuple(range(sides - 1, -1, -1)))
    mesh = bpy.data.meshes.new("Doronium_Crystal_Faceted_Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(cyan)
    mesh.materials.append(pale)
    mesh.update()
    crystal = bpy.data.objects.new("Doronium_Prismatic_Core", mesh)
    coll.objects.link(crystal)
    for i, poly in enumerate(mesh.polygons):
        poly.material_index = 1 if i % 4 == 0 else 0
        poly.use_smooth = False
    crystal.location.z = 0.30
    add_cylinder("Doronium_Containment_Ring", coll, gold, (0, 0, 0.27), 0.145, 0.035, 64, 0.006)
    add_cylinder("Doronium_Core_Socket", coll, dark, (0, 0, 0.20), 0.11, 0.11, 48, 0.01)
    add_cylinder("Doronium_Display_Pedestal", coll, dark, (0, 0, 0.08), 0.17, 0.12, 48, 0.014)
    for angle in range(0, 360, 60):
        a = math.radians(angle)
        add_uv("Doronium_Lock_%03d" % angle, coll, gold,
               (math.cos(a) * 0.137, math.sin(a) * 0.137, 0.29),
               (0.011, 0.011, 0.028), 16, 10)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "doronium-crystal-premium.glb")
    return coll



def make_dori_meat(out_dir):
    coll = collection("Dori_Meat_Pod")
    root = empty_root("Dori_Meat_Root", coll)
    meat = make_material("Dori Meat | glazed caramel", (0.63, 0.25, 0.14), roughness=0.48, coat=0.32, subsurface=0.08)
    bone = make_material("Dori Meat | ivory ends", (0.92, 0.85, 0.72), roughness=0.76, subsurface=0.04)
    highlight = make_material("Dori Meat | glaze detail", (0.88, 0.52, 0.30), roughness=0.36, coat=0.4)
    add_uv("Dori_Meat_Heart", coll, meat, (0, 0, 0.036), (0.055, 0.041, 0.040), 40, 28)
    add_uv("Dori_Meat_Bone_Left", coll, bone, (-0.061, 0, 0.052), (0.024, 0.027, 0.023), 28, 20)
    add_uv("Dori_Meat_Bone_Right", coll, bone, (0.061, 0, 0.052), (0.024, 0.027, 0.023), 28, 20)
    add_uv("Dori_Meat_Glaze", coll, highlight, (-0.006, -0.038, 0.055), (0.028, 0.004, 0.007), 24, 12)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "dori-meat-premium.glb")
    return coll

def make_factory_press(out_dir):
    coll = collection("Doronium_Factory_Press")
    root = empty_root("Factory_Press_Root", coll)
    navy = make_material("Machine | enamel navy", (0.035, 0.12, 0.18), metallic=0.62, roughness=0.32, coat=0.35)
    blue = make_material("Machine | cobalt panels", (0.08, 0.34, 0.48), metallic=0.48, roughness=0.28, coat=0.42)
    steel = make_material("Machine | stainless steel", (0.55, 0.68, 0.72), metallic=0.88, roughness=0.22)
    dark = make_material("Machine | graphite", (0.035, 0.055, 0.065), metallic=0.56, roughness=0.38)
    amber = make_material("Machine | safety yellow", (0.98, 0.64, 0.06), metallic=0.16, roughness=0.40)
    glow = make_material("Machine | status cyan", (0.06, 0.72, 0.84), metallic=0.24, roughness=0.18,
                         emission=(0.02, 0.45, 0.60), emission_strength=0.48)
    add_cube("Press_Base_Frame", coll, navy, (0, 0, 0.18), (1.0, 0.72, 0.28), 0.075)
    add_cube("Press_Bed_Plate", coll, steel, (0, -0.05, 0.34), (0.70, 0.54, 0.07), 0.025)
    for x, side in [(-0.39, "L"), (0.39, "R")]:
        add_cube("Press_Column_" + side, coll, steel, (x, 0.03, 0.96), (0.085, 0.11, 1.20), 0.025)
        add_cube("Press_Column_Guard_" + side, coll, amber, (x, -0.04, 0.58), (0.10, 0.16, 0.36), 0.025)
        add_cylinder("Press_Column_Fastener_" + side, coll, dark, (x, -0.13, 0.75), 0.035, 0.024, 24, 0.004, (math.pi / 2, 0, 0))
    add_cube("Press_Crown", coll, navy, (0, 0.02, 1.60), (1.03, 0.34, 0.24), 0.065)
    add_cube("Press_Crown_Front", coll, blue, (0, -0.17, 1.61), (0.72, 0.035, 0.13), 0.02)
    add_cylinder("Press_Hydraulic_Ram", coll, steel, (0, 0.01, 1.15), 0.12, 0.58, 48, 0.015)
    add_cube("Press_Tool_Head", coll, blue, (0, -0.01, 0.76), (0.50, 0.43, 0.17), 0.055)
    add_cube("Press_Tool_Shoe", coll, steel, (0, -0.02, 0.65), (0.57, 0.48, 0.07), 0.025)
    add_cube("Press_Control_Console", coll, navy, (0.63, -0.25, 0.67), (0.28, 0.26, 0.53), 0.05)
    add_cube("Press_Display_Glass", coll, dark, (0.63, -0.39, 0.77), (0.21, 0.025, 0.15), 0.02)
    add_cube("Press_Display_Screen", coll, glow, (0.63, -0.407, 0.77), (0.16, 0.008, 0.09), 0.008)
    for index, col in enumerate([amber, glow, dark]):
        add_uv("Press_Control_Button_%d" % index, coll, col,
               (0.57 + index * 0.06, -0.412, 0.57), (0.018, 0.012, 0.018), 16, 10)
    # Compact infeed conveyor detail.
    add_cube("Press_Conveyor_Frame", coll, dark, (0, -0.67, 0.37), (1.20, 0.42, 0.15), 0.04)
    add_cube("Press_Conveyor_Belt", coll, navy, (0, -0.67, 0.46), (1.12, 0.34, 0.045), 0.02)
    for index in range(10):
        x = -0.48 + index * 0.107
        add_cube("Press_Belt_Rib_%02d" % index, coll, steel, (x, -0.67, 0.488),
                 (0.018, 0.29, 0.008), 0.003)
    add_cube("Press_Floor_Plate", coll, steel, (0, 0.08, 0.04), (1.16, 0.90, 0.08), 0.035)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "factory-press-premium.glb")
    return coll



def export_collection_lod(coll, root, filepath, detail_level):
    """Export a deterministic mesh LOD by removing non-silhouette assembly parts."""
    omitted = {
        0: (),
        1: ("Fastener", "Rivet", "Control_Button", "Belt_Rib", "Status_Lamp", "Gauge_Tick"),
        2: ("Fastener", "Rivet", "Control_Button", "Belt_Rib", "Status_Lamp", "Gauge_Tick",
            "Small_Panel", "Screen_Label", "Pipe_Clamp", "Guard_Bolt", "Trim_Stripe",
            "Vent_Slat", "Handrail", "Warning_Decal", "Side_Rail", "Roller",
            "Wall_Rib", "Warning_Stripe"),
    }.get(detail_level)
    if omitted is None:
        raise ValueError("unsupported factory LOD level: " + str(detail_level))
    bpy.ops.object.select_all(action="DESELECT")
    selected_count = 0
    for obj in coll.objects:
        keep = obj == root or not any(token in obj.name for token in omitted)
        obj.select_set(keep)
        selected_count += 1 if keep else 0
    if selected_count < 3:
        raise RuntimeError("LOD removed too much of the machine silhouette: " + str(filepath))
    bpy.context.view_layer.objects.active = root
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(filepath), export_format="GLB",
        use_selection=True, export_apply=True
    )
    bpy.ops.object.select_all(action="DESELECT")
    if not filepath.exists() or filepath.stat().st_size < 2048:
        raise RuntimeError("Factory LOD export failed: " + str(filepath))


def export_factory_lod_set(coll, root, out_dir, asset_name):
    export_collection(coll, root, out_dir / (asset_name + ".glb"))
    export_collection_lod(coll, root, out_dir / (asset_name + "-lod1.glb"), 1)
    export_collection_lod(coll, root, out_dir / (asset_name + "-lod2.glb"), 2)


def make_factory_machine_asset(out_dir, kind):
    """Author a reusable factory machine from named Blender meshes and export LOD0/1/2."""
    labels = {
        "conveyor": ("Container_Conveyor", "Conveyor"),
        "pump": ("Industrial_Fluid_Pump", "Pump"),
        "generator": ("Power_Generator", "Generator"),
        "warehouse": ("Factory_Warehouse", "Warehouse"),
        "furnace": ("Industrial_Furnace", "Furnace"),
    }
    if kind not in labels:
        raise ValueError("unknown factory asset kind: " + str(kind))
    collection_name, prefix = labels[kind]
    coll = collection("Doronium_" + collection_name)
    root = empty_root(prefix + "_Root", coll)
    navy = make_material(prefix + " | enamel navy", (0.035, 0.12, 0.18), metallic=0.62, roughness=0.32, coat=0.35)
    blue = make_material(prefix + " | cobalt enamel", (0.06, 0.31, 0.44), metallic=0.48, roughness=0.3, coat=0.4)
    steel = make_material(prefix + " | stainless steel", (0.55, 0.68, 0.72), metallic=0.88, roughness=0.24)
    dark = make_material(prefix + " | graphite", (0.025, 0.045, 0.055), metallic=0.52, roughness=0.4)
    amber = make_material(prefix + " | safety amber", (0.98, 0.62, 0.05), metallic=0.2, roughness=0.38)
    glow = make_material(prefix + " | status cyan", (0.04, 0.68, 0.82), metallic=0.24, roughness=0.18,
                         emission=(0.02, 0.38, 0.5), emission_strength=0.4)

    add_cube(prefix + "_Foundation", coll, navy, (0, 0, 0.12), (1.35, 1.05, 0.20), 0.065)
    add_cube(prefix + "_Service_Panel", coll, blue, (0, -0.535, 0.55), (0.56, 0.045, 0.58), 0.035)
    add_cube(prefix + "_Screen", coll, dark, (0.0, -0.565, 0.70), (0.30, 0.015, 0.13), 0.018)
    add_cube(prefix + "_Small_Panel", coll, glow, (0.0, -0.577, 0.70), (0.22, 0.006, 0.07), 0.008)
    for index, material in enumerate((amber, glow, dark)):
        add_uv(prefix + "_Control_Button_%02d" % index, coll, material,
               (-0.18 + index * 0.18, -0.58, 0.48), (0.025, 0.014, 0.025), 16, 10)

    if kind == "conveyor":
        add_cube(prefix + "_Belt_Frame", coll, dark, (0, 0.02, 0.35), (1.55, 0.58, 0.22), 0.045)
        add_cube(prefix + "_Belt_Surface", coll, navy, (0, 0.02, 0.48), (1.45, 0.50, 0.055), 0.02)
        for index in range(9):
            x = -0.64 + index * 0.16
            add_cube(prefix + "_Belt_Rib_%02d" % index, coll, steel, (x, 0.02, 0.512),
                     (0.018, 0.44, 0.009), 0.003)
        for x in (-0.72, 0.72):
            add_cylinder(prefix + "_Roller_" + str(x), coll, steel, (x, 0.02, 0.35), 0.09, 0.62, 32, 0.008, (math.pi / 2, 0, 0))
        for side in (-1, 1):
            add_cube(prefix + "_Side_Rail_" + str(side), coll, amber, (0, side * 0.30, 0.56), (1.48, 0.035, 0.10), 0.012)
    elif kind == "pump":
        add_cylinder(prefix + "_Pump_Housing", coll, blue, (0, 0.06, 0.68), 0.34, 0.58, 48, 0.025)
        add_cylinder(prefix + "_Impeller_Cover", coll, steel, (0, -0.245, 0.68), 0.25, 0.06, 48, 0.012, (math.pi / 2, 0, 0))
        add_cylinder(prefix + "_Suction_Flange", coll, amber, (-0.42, 0.06, 0.54), 0.16, 0.24, 32, 0.012, (0, math.pi / 2, 0))
        add_cylinder(prefix + "_Discharge_Flange", coll, steel, (0.02, 0.06, 1.05), 0.14, 0.26, 32, 0.012)
        add_curve(prefix + "_Pipe_Run", coll, steel, [(-0.53, 0.06, 0.54), (-0.70, 0.06, 0.54), (-0.70, 0.06, 0.82)], 0.055, 12)
        add_cylinder(prefix + "_Motor", coll, navy, (0.40, 0.06, 0.68), 0.20, 0.54, 32, 0.012, (0, math.pi / 2, 0))
        for index in range(6):
            add_cube(prefix + "_Vent_Slat_%02d" % index, coll, steel,
                     (0.40, -0.15, 0.54 + index * 0.055), (0.32, 0.018, 0.012), 0.004)
    elif kind == "generator":
        add_cube(prefix + "_Enclosure", coll, blue, (0, 0.08, 0.68), (0.90, 0.70, 0.90), 0.075)
        add_cube(prefix + "_Alternator_Cover", coll, navy, (0, 0.08, 1.16), (0.62, 0.56, 0.16), 0.045)
        add_cylinder(prefix + "_Rotor", coll, steel, (0, 0.08, 1.32), 0.16, 0.23, 48, 0.016)
        add_cylinder(prefix + "_Exhaust", coll, dark, (0.30, 0.25, 1.38), 0.075, 0.48, 24, 0.01)
        add_cone(prefix + "_Exhaust_Cap", coll, steel, (0.30, 0.25, 1.64), 0.11, 0.13, 0.06, 24, bevel=0.008)
        for index in range(4):
            add_cube(prefix + "_Vent_Slat_%02d" % index, coll, steel,
                     (-0.47, -0.10, 0.48 + index * 0.13), (0.018, 0.34, 0.055), 0.008)
    elif kind == "warehouse":
        add_cube(prefix + "_Building_Body", coll, blue, (0, 0.02, 0.72), (1.42, 1.0, 1.25), 0.045)
        add_cube(prefix + "_Roof", coll, navy, (0, 0.02, 1.38), (1.52, 1.12, 0.13), 0.035)
        add_cube(prefix + "_Loading_Door", coll, dark, (0, -0.515, 0.62), (0.55, 0.035, 0.94), 0.025)
        for side in (-1, 1):
            add_cube(prefix + "_Warning_Stripe_" + str(side), coll, amber, (side * 0.47, -0.54, 0.62), (0.055, 0.014, 0.84), 0.008)
        for index in range(4):
            add_cube(prefix + "_Wall_Rib_%02d" % index, coll, steel,
                     (-0.60 + index * 0.40, -0.52, 0.78), (0.018, 0.014, 0.80), 0.004)
    else:  # furnace
        add_cube(prefix + "_Thermal_Chamber", coll, dark, (0, 0.10, 0.78), (1.0, 0.82, 1.18), 0.085)
        add_cube(prefix + "_Hot_Door_Frame", coll, steel, (0, -0.335, 0.76), (0.66, 0.045, 0.70), 0.035)
        add_cube(prefix + "_Hot_Door_Glass", coll, glow, (0, -0.365, 0.76), (0.46, 0.018, 0.46), 0.025)
        add_cylinder(prefix + "_Exhaust_Stack", coll, steel, (0.34, 0.22, 1.50), 0.10, 0.44, 24, 0.012)
        add_cube(prefix + "_Heat_Shield", coll, amber, (-0.54, 0.10, 0.72), (0.055, 0.62, 0.92), 0.012)
        for index in range(6):
            add_cube(prefix + "_Vent_Slat_%02d" % index, coll, steel,
                     (0.0, -0.42, 1.14 - index * 0.13), (0.30, 0.018, 0.018), 0.004)

    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    asset_name = "factory-" + kind + "-premium"
    export_factory_lod_set(coll, root, out_dir, asset_name)
    return coll

def make_boat(out_dir):
    coll = collection("Dori_Sailer_Boat")
    root = empty_root("Boat_Root", coll)
    wood = make_material("Boat | warm walnut", (0.26, 0.12, 0.055), roughness=0.72)
    deck = make_material("Boat | honey teak", (0.62, 0.35, 0.13), roughness=0.68)
    trim = make_material("Boat | brass trim", (0.72, 0.46, 0.16), metallic=0.78, roughness=0.24)
    sail = make_material("Boat | ivory sailcloth", (0.93, 0.89, 0.76), roughness=0.88)
    navy = make_material("Boat | navy details", (0.045, 0.12, 0.19), roughness=0.48)
    # Bow and stern are rounded, with a raised gunwale and deck.
    add_cube("Boat_Hull_Core", coll, wood, (0, 0, 0.25), (1.35, 3.2, 0.46), 0.18)
    for y, name, rot in [(-1.55, "Bow", (math.pi / 2, 0, 0)), (1.55, "Stern", (math.pi / 2, 0, math.pi))]:
        add_cone("Boat_" + name + "_Point", coll, wood, (0, y, 0.25), 0.32, 0.015, 0.62, 4, rot, 0.025)
    add_cube("Boat_Deck", coll, deck, (0, 0, 0.51), (1.23, 2.92, 0.12), 0.09)
    for side in [-1, 1]:
        add_cube("Boat_Gunwale_" + str(side), coll, trim, (side * 0.62, 0, 0.65), (0.08, 2.95, 0.18), 0.035)
    add_cube("Boat_Cabin", coll, navy, (0, 0.72, 0.84), (0.58, 0.62, 0.56), 0.10)
    add_cube("Boat_Cabin_Window", coll, sail, (0, 0.39, 0.96), (0.30, 0.025, 0.16), 0.045)
    add_cylinder("Boat_Mast", coll, wood, (0, -0.25, 1.65), 0.043, 2.15, 20, 0.008)
    add_cube("Boat_Yardarm", coll, trim, (0, -0.25, 2.48), (1.32, 0.055, 0.055), 0.02)
    # Two gently curved cloth panels with a physically simple double-sided mesh.
    for name, xside, ztop, zbottom, width in [("Main", 1, 2.38, 1.14, 0.64), ("Fore", -1, 1.97, 1.16, 0.49)]:
        x0 = 0.06 if xside > 0 else -0.05
        y0 = -0.26 + (0.20 if xside < 0 else 0.0)
        verts = [
            (x0, y0, ztop), (x0 + xside * width, y0 + 0.035, ztop - 0.18),
            (x0 + xside * width * 0.94, y0 + 0.09, zbottom + 0.05),
            (x0, y0 + 0.08, zbottom)
        ]
        mesh = bpy.data.meshes.new("Boat_Sail_" + name + "_Mesh")
        mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
        mesh.materials.append(sail)
        mesh.update()
        ob = bpy.data.objects.new("Boat_Sail_" + name, mesh)
        coll.objects.link(ob)
        ob.modifiers.new("Sail thickness", "SOLIDIFY").thickness = 0.008
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / "boat-premium.glb")
    return coll


def make_coin(out_dir):
    coll = collection("Rockey_Gold_Coin")
    root = empty_root("Coin_Root", coll)
    gold = make_material("Coin | royal gold", (0.92, 0.60, 0.12), metallic=0.88, roughness=0.20, coat=0.55)
    pale = make_material("Coin | polished rim", (1.0, 0.79, 0.33), metallic=0.82, roughness=0.18)
    dark = make_material("Coin | inset", (0.33, 0.18, 0.045), metallic=0.84, roughness=0.28)
    add_cylinder("Coin_Core", coll, gold, (0, 0, 0), 0.10, 0.014, 96, 0.003, (math.pi / 2, 0, 0))
    add_cylinder("Coin_Inset_Front", coll, dark, (0, -0.009, 0), 0.079, 0.003, 96, 0.001, (math.pi / 2, 0, 0))
    add_cylinder("Coin_Inset_Back", coll, dark, (0, 0.009, 0), 0.079, 0.003, 96, 0.001, (math.pi / 2, 0, 0))
    add_cylinder("Coin_Face_Raised", coll, gold, (0, -0.012, 0), 0.067, 0.002, 96, 0.001, (math.pi / 2, 0, 0))
    add_cylinder("Coin_Back_Raised", coll, gold, (0, 0.012, 0), 0.067, 0.002, 96, 0.001, (math.pi / 2, 0, 0))
    # The coin's raised paw is a deliberate site motif, not a generic currency glyph.
    add_uv("Coin_Paw_Pad", coll, pale, (0, -0.015, -0.008), (0.021, 0.004, 0.019), 24, 16)
    for index, (x, z) in enumerate([(-0.025, 0.020), (-0.008, 0.031), (0.012, 0.031), (0.028, 0.018)]):
        add_uv("Coin_Paw_Toe_%d" % index, coll, pale, (x, -0.015, z), (0.009, 0.003, 0.010), 16, 10)
    add_cylinder("Coin_Edge_Inner", coll, pale, (0, 0, 0), 0.096, 0.021, 96, 0.001, (math.pi / 2, 0, 0))
    for index in range(48):
        a = index * math.tau / 48
        add_uv("Coin_Edge_Dot_%02d" % index, coll, pale,
               (math.cos(a) * 0.096, -0.011, math.sin(a) * 0.096),
               (0.002, 0.002, 0.002), 8, 6)
    export_collection(coll, root, out_dir / "coin-premium.glb")
    return coll


def lathe_mesh(name, coll, material, profile, segments=64):
    verts = []
    faces = []
    for radius, z in profile:
        for i in range(segments):
            a = i * math.tau / segments
            verts.append((math.cos(a) * radius, math.sin(a) * radius, z))
    for row in range(len(profile) - 1):
        for i in range(segments):
            a = row * segments + i
            b = row * segments + (i + 1) % segments
            c = (row + 1) * segments + (i + 1) % segments
            d = (row + 1) * segments + i
            faces.append((a, b, c, d))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple((len(profile) - 1) * segments + i for i in range(segments)))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    shade_smooth(obj)
    return obj


def make_chess_piece(kind, side, out_dir):
    coll = collection("Rockey_Chess_%s_%s" % (kind.title(), side.title()))
    root = empty_root("Chess_%s_%s_Root" % (kind.title(), side.title()), coll)
    if side == "white":
        body = make_material("Chess | ivory porcelain", (0.88, 0.84, 0.72), metallic=0.14, roughness=0.24, coat=0.62)
        trim = make_material("Chess | champagne metal", (0.70, 0.48, 0.18), metallic=0.85, roughness=0.19)
        accent = make_material("Chess | warm white", (0.97, 0.93, 0.84), metallic=0.08, roughness=0.22, coat=0.7)
    else:
        body = make_material("Chess | obsidian", (0.018, 0.032, 0.048), metallic=0.42, roughness=0.22, coat=0.62)
        trim = make_material("Chess | antique brass", (0.58, 0.34, 0.10), metallic=0.9, roughness=0.18)
        accent = make_material("Chess | blue steel", (0.13, 0.25, 0.31), metallic=0.76, roughness=0.20)
    profile = [
        (0.30, 0.00), (0.34, 0.035), (0.34, 0.075), (0.27, 0.11),
        (0.22, 0.15), (0.20, 0.20), (0.24, 0.25), (0.20, 0.30),
        (0.13, 0.35), (0.12, 0.40)
    ]
    if kind == "pawn":
        profile += [(0.12, 0.46), (0.15, 0.50), (0.12, 0.55)]
    elif kind == "rook":
        profile += [(0.18, 0.44), (0.21, 0.49), (0.21, 0.70)]
    elif kind == "bishop":
        profile += [(0.12, 0.45), (0.18, 0.57), (0.14, 0.70), (0.08, 0.84), (0.015, 0.97)]
    elif kind == "knight":
        profile += [(0.17, 0.46), (0.19, 0.55)]
    elif kind == "queen":
        profile += [(0.15, 0.47), (0.23, 0.54), (0.23, 0.60), (0.18, 0.66), (0.10, 0.73)]
    else:
        profile += [(0.14, 0.48), (0.22, 0.56), (0.24, 0.62), (0.17, 0.69), (0.10, 0.74)]
    lathe_mesh("Chess_%s_Body" % kind.title(), coll, body, profile, 72)
    for z, radius in [(0.08, 0.33), (0.26, 0.22), (0.39, 0.13)]:
        add_cylinder("Chess_%s_Trim_%02d" % (kind.title(), int(z * 100)), coll, trim,
                     (0, 0, z), radius, 0.016, 64, 0.003)
    if kind == "pawn":
        add_uv("Chess_Pawn_Orb", coll, accent, (0, 0, 0.64), (0.13, 0.13, 0.13), 48, 32)
    elif kind == "rook":
        add_cylinder("Chess_Rook_Crown", coll, trim, (0, 0, 0.73), 0.23, 0.09, 64, 0.01)
        for i in range(8):
            a = i * math.tau / 8
            add_cube("Chess_Rook_Crenel_%02d" % i, coll, accent,
                     (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.80),
                     (0.085, 0.085, 0.10), 0.018)
    elif kind == "bishop":
        add_uv("Chess_Bishop_Orb", coll, trim, (0, 0, 0.90), (0.035, 0.035, 0.055), 24, 16)
        add_curve("Chess_Bishop_Slit", coll, trim,
                  [(0.0, -0.082, 0.84), (0.035, -0.074, 0.90), (0.0, -0.05, 0.97)],
                  0.009, 10)
    elif kind == "knight":
        # A distinct horse profile, with a swept mane and muzzle, instead of a pawn-like silhouette.
        add_uv("Chess_Knight_Head", coll, accent, (0, -0.03, 0.69), (0.14, 0.14, 0.20), 40, 28,
               (math.radians(-13), 0, math.radians(-10)))
        add_uv("Chess_Knight_Muzzle", coll, body, (0, -0.16, 0.66), (0.09, 0.11, 0.075), 32, 20)
        add_cone("Chess_Knight_Ear_L", coll, body, (-0.075, -0.02, 0.85), 0.055, 0.008, 0.17, 24, (math.radians(6), 0, math.radians(-12)), 0.01)
        add_cone("Chess_Knight_Ear_R", coll, body, (0.075, -0.02, 0.85), 0.055, 0.008, 0.17, 24, (math.radians(6), 0, math.radians(12)), 0.01)
        add_curve("Chess_Knight_Mane", coll, trim,
                  [(-0.11, 0.04, 0.74), (-0.14, 0.08, 0.82), (-0.08, 0.10, 0.90),
                   (0.0, 0.11, 0.94), (0.10, 0.08, 0.86)], 0.025, 12)
        add_uv("Chess_Knight_Eye", coll, trim, (0.065, -0.157, 0.74), (0.012, 0.006, 0.012), 16, 10)
    elif kind == "queen":
        add_uv("Chess_Queen_Crown_Gem", coll, accent, (0, 0, 0.81), (0.055, 0.055, 0.07), 32, 20)
        for i in range(8):
            a = i * math.tau / 8
            add_uv("Chess_Queen_Crown_Pearl_%02d" % i, coll, trim,
                   (math.cos(a) * 0.16, math.sin(a) * 0.16, 0.77),
                   (0.035, 0.035, 0.055), 20, 12)
    elif kind == "king":
        add_cylinder("Chess_King_Crown", coll, trim, (0, 0, 0.77), 0.16, 0.055, 56, 0.008)
        add_cube("Chess_King_Cross_Vertical", coll, accent, (0, 0, 0.91), (0.065, 0.065, 0.27), 0.018)
        add_cube("Chess_King_Cross_Horizontal", coll, accent, (0, 0, 0.98), (0.22, 0.065, 0.065), 0.018)
        add_uv("Chess_King_Crown_Gem", coll, trim, (0, -0.037, 0.81), (0.045, 0.028, 0.045), 24, 16)
    for obj in list(coll.objects):
        if obj != root:
            parent_keep_transform(obj, root)
    export_collection(coll, root, out_dir / ("chess-%s-%s-premium.glb" % (kind, side)))
    return coll


def ensure_gltf_exporter():
    if hasattr(bpy.ops.export_scene, "gltf"):
        return
    try:
        bpy.ops.preferences.addon_enable(module="io_scene_gltf2")
    except Exception as exc:
        raise RuntimeError("The bundled Blender glTF exporter could not be enabled: " + str(exc))
    if not hasattr(bpy.ops.export_scene, "gltf"):
        raise RuntimeError("Blender's glTF 2.0 exporter is unavailable")


def export_collection(coll, root, filepath):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in coll.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=True,
        export_apply=True
    )
    bpy.ops.object.select_all(action="DESELECT")
    if not filepath.exists() or filepath.stat().st_size < 4096:
        raise RuntimeError("GLB export did not produce a valid-sized file: " + str(filepath))


def make_preview(coll, root, path):
    scene = bpy.context.scene
    preview = collection("Dori_Studio_Preview")
    world = bpy.data.worlds.new("Dori_Preview_World")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.035, 0.055, 0.085, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.22
    scene.world = world

    floor_mat = make_material(
        "Preview | midnight slate studio floor",
        (0.025, 0.040, 0.065),
        metallic=0.12, roughness=0.84
    )
    bpy.ops.mesh.primitive_plane_add(size=0.72, location=(0, 0, -0.004))
    floor = move_to_collection(bpy.context.object, preview)
    floor.name = "Preview_Ground_Plane"
    assign(floor, floor_mat)

    cam_data = bpy.data.cameras.new("Dori_Preview_Camera")
    cam = bpy.data.objects.new("Dori_Preview_Camera", cam_data)
    preview.objects.link(cam)
    cam.location = (0.25, -0.52, 0.255)
    target = Vector((0, 0, 0.085))
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 0.275
    scene.camera = cam
    for name, loc, energy, size, color in [
        ("Key", (-0.32, -0.38, 0.45), 5, 0.38, (1.0, 0.95, 0.88)),
        ("Fill", (0.32, -0.25, 0.24), 2, 0.34, (0.78, 0.88, 1.0)),
        ("Rim", (0.08, 0.25, 0.35), 3, 0.28, (0.42, 0.78, 1.0))
    ]:
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.shape = "DISK"
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        preview.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.09)) - lo.location).to_track_quat("-Z", "Y").to_euler()

    # CPU Cycles produces a deterministic headless review preview without
    # requiring a GPU/EGL context on the GitHub runner.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -0.35
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    args = parse_args()
    out_dir = Path(args.output_dir).resolve()
    preview_dir = Path(args.preview_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    preview_dir.mkdir(parents=True, exist_ok=True)
    clear_scene()
    ensure_gltf_exporter()
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0

    dori = make_dori(out_dir)
    make_preview(dori, None, preview_dir / "dori-plush-premium.png")
    make_engineer(out_dir)
    make_meat_tree(out_dir)
    make_crystal(out_dir)
    make_dori_meat(out_dir)
    make_factory_press(out_dir)
    make_factory_machine_asset(out_dir, "conveyor")
    make_factory_machine_asset(out_dir, "pump")
    make_factory_machine_asset(out_dir, "generator")
    make_factory_machine_asset(out_dir, "warehouse")
    make_factory_machine_asset(out_dir, "furnace")
    # Save a factory-only editable source scene before adding unrelated Dori universe assets.
    bpy.ops.wm.save_as_mainfile(filepath=str(preview_dir / "Doronium_Factory_Assets_Source.blend"))
    make_boat(out_dir)
    make_coin(out_dir)
    for kind in ["king", "queen", "rook", "bishop", "knight", "pawn"]:
        for side in ["white", "black"]:
            make_chess_piece(kind, side, out_dir)

    # Preserve a complete editable authoring scene in the workflow artifact.
    source_scene = preview_dir / "Dori_Universe_Blender_Source.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(source_scene))
    print("BLENDER_GLB_ASSET_BUILD_OK")
    print("Blender version:", bpy.app.version_string)
    print("GLB count:", len(list(out_dir.glob("*.glb"))))
    print("Output:", out_dir)


if __name__ == "__main__":
    main()
