"""Generate the first Blender-authored Doronium Factory industrial machine asset.

Run in Blender 4.2+:
  blender --background --python create_industrial_compressor.py

The script creates a self-contained collection and exports an animated GLB.
It does not modify gameplay data or existing scene collections.
"""
import bpy
import math
import os
from mathutils import Vector

ROOT = os.path.abspath(os.environ.get("DORONIUM_ASSET_OUTPUT", os.path.join(os.path.dirname(__file__), "../../assets/models/machines")))
os.makedirs(ROOT, exist_ok=True)
GLB_PATH = os.path.join(ROOT, "industrial-compressor-v1.glb")
COLLECTION_NAME = "DF_ASSET_industrial_compressor_v1"

# Replace only this generator's own collection when rerun.
old = bpy.data.collections.get(COLLECTION_NAME)
if old:
    for obj in list(old.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(old)
collection = bpy.data.collections.new(COLLECTION_NAME)
bpy.context.scene.collection.children.link(collection)

def link(obj):
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    collection.objects.link(obj)
    return obj

def mat(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, 1)
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = roughness
    if emission:
        bs.inputs["Emission Color"].default_value = (*emission, 1)
        bs.inputs["Emission Strength"].default_value = emission_strength
    return m

STEEL = mat("DF Brushed Stainless Steel", (0.42, 0.52, 0.56), .82, .28)
FRAME = mat("DF Navy Enamel", (0.035, 0.12, 0.17), .55, .3)
DARK = mat("DF Graphite Rubber", (0.025, 0.035, 0.04), .05, .82)
GOLD = mat("DF Safety Brass", (0.82, 0.48, 0.11), .72, .24)
GLASS = mat("DF Gauge Glass", (.35, .72, .78), .18, .12)
CYAN = mat("DF Doronium Signal", (.015, .48, .68), .25, .2, (.02, .45, .8), 2.4)
WHITE = mat("DF Markings", (.82, .88, .86), .15, .38)
RED = mat("DF Warning", (.72, .07, .045), .25, .35)

def bevel(obj, width=.08, segments=3):
    mod = obj.modifiers.new("Machined edge highlights", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod = obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    return obj

def cube(name, loc, scale, material, bevel_width=.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = link(bpy.context.object)
    o.name = name
    o.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    if bevel_width:
        bevel(o, bevel_width)
    return o

def cylinder(name, loc, radius, depth, material, axis="Z", vertices=48, bevel_width=.04):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o = link(bpy.context.object)
    o.name = name
    if axis == "X":
        o.rotation_euler[1] = math.pi / 2
    elif axis == "Y":
        o.rotation_euler[0] = math.pi / 2
    o.data.materials.append(material)
    if bevel_width:
        bevel(o, bevel_width, 2)
    return o

def pipe(name, points, radius, material):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 16
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points)-1)
    for bp, p in zip(spline.bezier_points, points):
        bp.co = p
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj

# Skid base and vibration isolators.
cube("Base | welded skid", (0, 0, .55), (4.8, 3.2, .48), FRAME, .16)
for x in (-1.85, 1.85):
    for y in (-1.12, 1.12):
        cylinder("Rubber vibration mount", (x, y, .18), .22, .32, DARK)
        cylinder("Mount steel washer", (x, y, .34), .25, .08, STEEL)

# Main pressure vessel, end caps, ribs and bolted service flange.
cylinder("Pressure vessel | shell", (0, 0, 2.35), 1.12, 2.65, STEEL, "X")
for x in (-1.36, 1.36):
    cylinder("Pressure vessel | end flange", (x, 0, 2.35), 1.25, .22, GOLD, "X")
    cylinder("Flange inset", (x*1.02, 0, 2.35), 1.08, .1, FRAME, "X")
    for i in range(12):
        a = i*math.tau/12
        cylinder("Flange bolt", (x*1.04, math.cos(a)*1.15, 2.35+math.sin(a)*1.15), .065, .12, STEEL, "X", 16, .015)

# Reinforced support saddles and top service platform.
for x in (-.92, .92):
    cube("Vessel saddle", (x, 0, 1.35), (.36, 2.55, .9), FRAME, .1)
    cube("Saddle gusset", (x, -.82, 1.48), (.5, .18, .6), GOLD, .04)
cube("Upper service deck", (0, 0, 3.72), (3.5, 2.5, .16), FRAME, .05)
for x in (-1.5, 1.5):
    cube("Deck guard post", (x, 0, 4.05), (.09, .09, .65), GOLD, .02)
cube("Deck safety rail", (0, 0, 4.35), (3.1, .09, .09), GOLD, .025)

# Motor housing and cooling fins.
cylinder("Electric motor stator", (0, -1.05, 1.55), .72, 1.55, FRAME, "X")
for i in range(11):
    x = -.72 + i*.14
    cylinder("Motor cooling fin", (x, -1.05, 1.55), .77, .045, STEEL, "X", 48, .012)
cylinder("Motor end cap", (.84, -1.05, 1.55), .74, .16, GOLD, "X")
cylinder("Motor shaft", (1.02, -1.05, 1.55), .18, .42, STEEL, "X")

# Transparent-looking inspection chamber with an animated internal piston rod.
cylinder("Cylinder housing", (0, 0, 4.9), .62, 1.65, FRAME, "Z")
cylinder("Cylinder cap", (0, 0, 5.78), .72, .18, GOLD, "Z")
piston = cylinder("ANIM | compressor piston rod", (0, 0, 5.05), .16, 1.35, CYAN, "Z")
piston.location.z = 5.0
for frame, z in ((1, 4.82), (16, 5.28), (31, 4.82)):
    piston.location.z = z
    piston.keyframe_insert(data_path="location", frame=frame, group="Compression stroke")
for fc in piston.animation_data.action.fcurves:
    for key in fc.keyframe_points:
        key.interpolation = "SINE"

# Pipework: suction, discharge, relief and a blue illuminated process loop.
pipe("Intake manifold", [(-1.5, -1.3, 2.2), (-2.0, -1.3, 2.2), (-2.0, -1.3, 3.1), (-1.3, -1.3, 3.1)], .11, STEEL)
pipe("High-pressure discharge", [(1.3, .65, 2.8), (2.0, .65, 2.8), (2.0, .65, 4.4), (.9, .65, 4.4)], .13, GOLD)
pipe("Doronic energy conduit", [(-.8, .9, 3.0), (-.8, 1.15, 3.65), (.8, 1.15, 3.65), (.8, .9, 3.0)], .055, CYAN)
pipe("Pressure relief line", [(0, -.9, 3.0), (0, -1.35, 3.55), (.7, -1.35, 3.55)], .07, STEEL)

# Gauge cluster: dial, bezel, glass, ticks and needle as a distinct object.
for x, y, z, label in ((1.65, -.8, 3.35, "Pressure gauge"), (-1.55, -.8, 3.35, "Temperature gauge")):
    cylinder(label+" | bezel", (x, y, z), .38, .16, GOLD, "Y")
    cylinder(label+" | dial", (x, y-.1, z), .31, .04, WHITE, "Y")
    cylinder(label+" | glass", (x, y-.13, z), .27, .025, GLASS, "Y")
    for i in range(9):
        a = math.radians(-130+i*32.5)
        cube(label+" | tick", (x+math.cos(a)*.235, y-.16, z+math.sin(a)*.235), (.035, .025, .07), FRAME, .008)
    needle = cube(label+" | needle", (x, y-.18, z+.05), (.025, .025, .34), RED, .008)
    needle.rotation.y = -.55
    needle.parent = bpy.data.objects.get(label+" | bezel")

# Safety guards, fasteners, labels and status light tower.
for x in (-2.05, 2.05):
    cube("Perimeter guard foot", (x, 0, .9), (.12, 2.7, .14), GOLD, .02)
cube("Control cabinet", (0, 1.85, 1.75), (1.45, .5, 2.25), FRAME, .12)
cube("HMI screen housing", (0, 1.57, 2.15), (.95, .12, .68), DARK, .04)
cube("HMI screen | live cyan", (0, 1.49, 2.15), (.78, .035, .5), CYAN, .025)
for i, material in enumerate((CYAN, GOLD, RED)):
    cylinder("Status stack light", (.78, 1.55, 2.45+i*.23), .105, .18, material)
for x in (-.5, 0, .5):
    cylinder("Control push button", (x, 1.48, 1.35), .09, .08, RED if x==0 else GOLD, "Y", 24, .015)

# Service panels, fasteners and yellow/black hazard stripes.
for x in (-1.7, 1.7):
    cube("Service panel", (x, -1.62, 1.2), (.7, .08, .5), STEEL, .04)
    for dx in (-.25, .25):
        for dz in (-.16, .16):
            cylinder("Panel screw", (x+dx, -1.68, 1.2+dz), .035, .025, DARK, "Y", 12, .006)
for i in range(8):
    cube("Hazard stripe", (-1.25+i*.36, -1.67, .92), (.18, .025, .09), GOLD, .008)

# Set a neutral studio lighting rig for preview and GLB material evaluation.
world = bpy.context.scene.world
if world:
    world.color = (.16, .16, .16)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.frame_start = 1
scene.frame_end = 31
scene.frame_set(1)

# Export only the generated collection, preserving all unrelated scene objects.
bpy.ops.object.select_all(action="DESELECT")
for obj in collection.objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = piston
bpy.ops.export_scene.gltf(
    filepath=GLB_PATH,
    export_format="GLB",
    use_selection=True,
    export_animations=True,
    export_apply=True,
)
print("DORONIUM_ASSET_EXPORTED=" + GLB_PATH)
print("DORONIUM_ASSET_OBJECTS=" + str(len(collection.objects)))
