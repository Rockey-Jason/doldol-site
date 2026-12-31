"""Generate original Blender industrial machinery for Doronium Factory.
Run: blender --background --factory-startup --python scripts/blender/build-doronium-factory-assets.py
"""
import json, math, os
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "doronium-factory/assets/models/machines"
SOURCE = ROOT / "doronium-factory/assets/source/machines"
PREVIEWS = ROOT / ".artifacts/previews"
BLEND = SOURCE / "Doronium_Factory_Industrial_Assets.blend"
for folder in (OUT, SOURCE, PREVIEWS):
    folder.mkdir(parents=True, exist_ok=True)

TYPE_MAP = {
 "compressor":["catalog_compressor","catalog_high_pressure_compressor","catalog_ultra_compressor","catalog_doronium_compressor"],



 "merger":["catalog_merger"],


 "elevator":["catalog_item_elevator","catalog_water_elevator","catalog_maglev_elevator"],


 "fusion":["catalog_doronium_fusion"],
 "miner":["catalog_auto_miner","catalog_carbon_extractor","catalog_resource_copier","catalog_dori_harvester"],
 "packager":["catalog_packager_1","catalog_packager_2","catalog_packager_3","catalog_shipping_center","catalog_auto_crafter"],
 "battery":["catalog_energy_battery","catalog_large_energy_battery","catalog_transformer","catalog_control_computer"],
 "refinery":["catalog_refinery","catalog_rolling_mill","catalog_oil_drill","catalog_rapid_cooler"],
 "conveyor":["catalog_maglev_conveyor","catalog_wood_bridge","catalog_iron_bridge","catalog_concrete_bridge"],
 "generator":["catalog_solar_panel","catalog_wind_turbine","catalog_thermal_generator","catalog_doronium_generator","catalog_air_conditioner","catalog_fan"],
 "furnace":["catalog_furnace","catalog_electric_furnace","catalog_doronium_furnace","catalog_auto_furnace","catalog_auto_electric_furnace","catalog_heater"],
 "sorter":["catalog_sorter","catalog_quality_checker","catalog_auto_quality_checker","catalog_shape_converter"],
 "distributor":["catalog_distributor","catalog_magnetic_inserter","catalog_item_copier"]
}
FAMILIES = tuple(TYPE_MAP)
MATS = {}
ACTIVE = None
TEXTURE_IMAGES = {}

def generated_surface_image(name, rgba, roughness, style, kind, size=128):
    key=(name,style,kind,size)
    if key in TEXTURE_IMAGES:
        return TEXTURE_IMAGES[key]
    pixels=[]
    seed=sum(ord(char) for char in name)%997
    def noise_at(px,py):
        value=math.sin((px+seed*.37)*127.1+(py+seed*.19)*311.7)*43758.5453
        return value-math.floor(value)
    def height_at(px,py):
        n=noise_at(px,py)
        if style in ("steel","brass"):
            return math.sin(py*1.7+n*.8)*.038+(n-.5)*.018
        if style=="rubber":
            return math.sin(px*math.tau/13+py*.12)*.055+(n-.5)*.026
        if style=="paint":
            return (n-.5)*.022+math.sin(px*.09+py*.05)*.007
        if style=="ceramic":
            return (n-.5)*.09+math.sin(px*.18)*.025
        return (n-.5)*.04
    for y in range(size):
        for x in range(size):
            n=noise_at(x,y)
            h=height_at(x,y)
            if style in ("steel","brass"):
                grain=math.sin(y*1.65+n*.65)
                factor=.88+n*.12+grain*.025
            elif style=="rubber":
                ridge=math.sin(x*math.tau/13+y*.12)
                factor=.78+n*.12+ridge*.12
            elif style=="paint":
                factor=.93+n*.07+(.035 if n>.985 else 0)
            elif style=="ceramic":
                factor=.82+n*.18+math.sin(x*.11+y*.07)*.035
            else:
                factor=.86+n*.14+h*.45
            if kind=="color":
                pixels.extend((max(0,min(1,rgba[0]*factor)),max(0,min(1,rgba[1]*factor)),max(0,min(1,rgba[2]*factor)),1.0))
            elif kind=="roughness":
                rough=roughness+(n-.5)*.12+(h*.2)
                pixels.extend((max(.04,min(1,rough)),)*3+(1.0,))
            else:
                dx=(height_at(x+1,y)-height_at(x-1,y))*2.0
                dy=(height_at(x,y+1)-height_at(x,y-1))*2.0
                nx,ny,nz=-dx,-dy,1.0
                length=math.sqrt(nx*nx+ny*ny+nz*nz)
                pixels.extend((nx/length*.5+.5,ny/length*.5+.5,nz/length*.5+.5,1.0))
    image=bpy.data.images.new(name+" | "+kind,size,size,alpha=False,float_buffer=False)
    image.pixels.foreach_set(pixels)
    if kind!="color":
        image.colorspace_settings.name="Non-Color"
    image.pack()
    TEXTURE_IMAGES[key]=image
    return image

def attach_pbr_surface_maps(material,rgba,roughness,style):
    shader=material.node_tree.nodes.get("Principled BSDF")
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    color_image=generated_surface_image(material.name,rgba,roughness,style,"color")
    rough_image=generated_surface_image(material.name,rgba,roughness,style,"roughness")
    normal_image=generated_surface_image(material.name,rgba,roughness,style,"normal")
    color_node=nodes.new("ShaderNodeTexImage");color_node.name=material.name+" | Albedo";color_node.image=color_image
    rough_node=nodes.new("ShaderNodeTexImage");rough_node.name=material.name+" | Roughness";rough_node.image=rough_image
    normal_node=nodes.new("ShaderNodeTexImage");normal_node.name=material.name+" | Normal";normal_node.image=normal_image
    for node in (color_node,rough_node,normal_node):
        node.interpolation="Linear";node.extension="REPEAT"
    links.new(color_node.outputs["Color"],shader.inputs["Base Color"])
    links.new(rough_node.outputs["Color"],shader.inputs["Roughness"])
    normal_map=nodes.new("ShaderNodeNormalMap");normal_map.inputs["Strength"].default_value=.24 if style in ("steel","brass","rubber") else .14
    links.new(normal_node.outputs["Color"],normal_map.inputs["Color"])
    links.new(normal_map.outputs["Normal"],shader.inputs["Normal"])

def mat(name, rgba, metal=0.0, rough=.5, emission=None, strength=0.0, transmission=0.0, texture_style=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgba, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*rgba, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if "Transmission Weight" in p.inputs: p.inputs["Transmission Weight"].default_value = transmission
    if emission:
        socket = p.inputs.get("Emission Color") or p.inputs.get("Emission")
        if socket: socket.default_value = (*emission, 1)
        if "Emission Strength" in p.inputs: p.inputs["Emission Strength"].default_value = strength
    if texture_style:
        attach_pbr_surface_maps(m,rgba,rough,texture_style)
    MATS[name] = m
    return m

STEEL=mat("DF PBR Brushed Steel",(0.48,.57,.61),.86,.27,texture_style="steel")
PAINT=mat("DF PBR Navy Enamel",(.025,.085,.125),.62,.31,texture_style="paint")
DARK=mat("DF PBR Graphite",(.035,.047,.055),.32,.62,texture_style="graphite")
RUBBER=mat("DF PBR Conveyor Rubber",(.012,.019,.022),.02,.91,texture_style="rubber")
BRASS=mat("DF PBR Safety Brass",(.82,.49,.12),.78,.24,texture_style="brass")
GLASS=mat("DF PBR Reinforced Glass",(.28,.66,.76),.1,.13,transmission=.7)
CYAN=mat("DF PBR Doronium Cyan",(.02,.38,.56),.22,.2,(.015,.55,.9),2.8)
RED=mat("DF PBR Furnace Orange",(.7,.055,.012),.12,.25,(1,.12,.018),2.2)
GREEN=mat("DF PBR Status Green",(.025,.34,.19),.12,.28,(.02,.62,.27),1.2)
CERAMIC=mat("DF PBR Refractory Ceramic",(.31,.35,.37),.08,.84,texture_style="ceramic")
CRYSTAL=mat("DF PBR Infinity Crystal",(.035,.42,.65),.08,.13,(.02,.42,.95),3.8,.18)
WHITE=mat("DF PBR Marking White",(.82,.88,.86),.12,.38)

def link(obj):
    for c in list(obj.users_collection): c.objects.unlink(obj)
    ACTIVE.objects.link(obj)
    return obj

def box(name, loc, dim, material, bevel=.045):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=link(bpy.context.object); o.name=name; o.dimensions=dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    if bevel:
        b=o.modifiers.new("Machined bevel","BEVEL"); b.width=bevel; b.segments=3
        o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return o

def cyl(name, loc, radius, depth, material, axis="Z", vertices=40):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o=link(bpy.context.object); o.name=name
    if axis=="X": o.rotation_euler[1]=math.pi/2
    if axis=="Y": o.rotation_euler[0]=math.pi/2
    o.data.materials.append(material)
    b=o.modifiers.new("Machined rim","BEVEL"); b.width=.025; b.segments=2
    o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return o

def pipe(name, points, radius=.065, material=STEEL):
    c=bpy.data.curves.new(name,"CURVE"); c.dimensions="3D"; c.bevel_depth=radius; c.bevel_resolution=3
    s=c.splines.new("BEZIER"); s.bezier_points.add(len(points)-1)
    for p, co in zip(s.bezier_points,points):
        p.co=co; p.handle_left_type="AUTO"; p.handle_right_type="AUTO"
    o=bpy.data.objects.new(name,c); ACTIVE.objects.link(o); o.data.materials.append(material)
    return o

def torus(name,loc,major,minor,material,axis="Z",major_segments=48,minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=major_segments,minor_segments=minor_segments,location=loc)
    o=link(bpy.context.object);o.name=name
    if axis=="X":o.rotation_euler[1]=math.pi/2
    elif axis=="Y":o.rotation_euler[0]=math.pi/2
    o.data.materials.append(material)
    for poly in o.data.polygons:poly.use_smooth=True
    return o

def bolt_ring(name,center,ring_radius,count=8,bolt_radius=.055,depth=.085,axis="X",material=BRASS):
    x,y,z=center
    for i in range(count):
        angle=math.tau*i/count
        if axis=="X":loc=(x,y+math.cos(angle)*ring_radius,z+math.sin(angle)*ring_radius)
        elif axis=="Y":loc=(x+math.cos(angle)*ring_radius,y,z+math.sin(angle)*ring_radius)
        else:loc=(x+math.cos(angle)*ring_radius,y+math.sin(angle)*ring_radius,z)
        cyl(name+"_Bolt_%02d"%i,loc,bolt_radius,depth,material,axis,6)

def vent_grille(name,center,width,height,material=DARK,slat_material=STEEL,slats=7):
    x,y,z=center
    box(name+"_Recess",(x,y,z),(width,.09,height),material,.035)
    for i in range(slats):
        zz=z-height*.38+i*(height*.76/max(1,slats-1))
        box(name+"_Cooling_Louver_%02d"%i,(x,y-.065,zz),(width*.86,.055,.035),slat_material,.012)
    for side in (-1,1):
        for vertical in (-1,1):
            cyl(name+"_Fastener",(x+side*width*.42,y-.09,z+vertical*height*.4),.035,.035,BRASS,"Y",6)

def access_hatch(name,center,width=.72,height=.9):
    x,y,z=center
    box(name+"_Raised_Door",(x,y,z),(width,.1,height),PAINT,.055)
    box(name+"_Door_Inner",(x,y-.06,z),(width*.78,.025,height*.78),DARK,.025)
    for side in (-1,1):
        for vertical in (-1,1):
            cyl(name+"_Corner_Bolt",(x+side*width*.41,y-.085,z+vertical*height*.4),.035,.035,BRASS,"Y",6)
    for i in range(2):
        cyl(name+"_Hinge_%d"%i,(x-width*.5-.035,y,z-height*.28+i*height*.56),.07,.16,STEEL,"Z",16)
    box(name+"_Handle",(x+width*.28,y-.13,z),(width*.06,.06,.2),BRASS,.02)

def pipe_flange(name,center,radius=.22,axis="X",material=BRASS):
    cyl(name+"_Neck",center,radius*.74,.16,STEEL,axis,32)
    cyl(name+"_Flange_Plate",center,radius,.11,material,axis,40)
    bolt_ring(name,center,radius*.78,8,.035,.07,axis,STEEL)

def guard_rail(name,points,material=BRASS,radius=.045):
    for index,(start,end) in enumerate(zip(points,points[1:])):
        pipe(name+"_Rail_%d"%index,[start,end],radius,material)
    for index,(x,y,z) in enumerate(points):
        cyl(name+"_Post_Foot_%d"%index,(x,y,z-.11),.09,.09,STEEL,"Z",20)

def animate(obj, mode="rotate"):
    if mode=="rotate":
        obj.rotation_euler[2]=0; obj.keyframe_insert(data_path="rotation_euler",frame=1)
        obj.rotation_euler[2]=math.tau; obj.keyframe_insert(data_path="rotation_euler",frame=31)
    else:
        initial=obj.location.z
        obj.location.z=initial-.18; obj.keyframe_insert(data_path="location",frame=1)
        obj.location.z=initial+.18; obj.keyframe_insert(data_path="location",frame=16)
        obj.location.z=initial-.18; obj.keyframe_insert(data_path="location",frame=31)
    if obj.animation_data and obj.animation_data.action:
        obj.animation_data.action.name=obj.name+" | Factory Cycle"

def skid(f):
    # Open welded channel skid with visible cross-members, feet and service rails.
    box(f+"_Base_Service_Plate",(0,0,.31),(4.45,2.9,.12),DARK,.035)
    for x in (-2.18,2.18):
        box(f+"_Welded_Longitudinal_Channel",(x,0,.12),(.2,3.18,.3),PAINT,.035)
    for y in (-1.48,0,1.48):
        box(f+"_Welded_Cross_Member",(0,y,.12),(4.35,.18,.3),STEEL,.028)
    for x in (-1.88,1.88):
        for y in (-1.18,1.18):
            cyl(f+"_Rubber_Vibration_Mount",(x,y,-.08),.16,.26,RUBBER)
            cyl(f+"_Steel_Foot_Washer",(x,y,.075),.22,.07,STEEL)
            cyl(f+"_Anchor_Bolt",(x,y,.13),.075,.085,BRASS,"Z",6)
    for x in (-2.2,2.2):
        box(f+"_Yellow_Safety_Rail",(x,0,.47),(.1,3.05,.13),BRASS,.018)

def motor(f, loc=(-1,-1,1.15)):
    x,y,z=loc
    cyl(f+"_Electric_Motor_Stator",(x,y,z),.43,1.15,PAINT,"X",48)
    for i in range(10):
        cyl(f+"_Motor_Cooling_Fin",(x-.5+i*.11,y,z),.49,.035,STEEL,"X",40)
    cyl(f+"_Motor_End_Bell",(x-.62,y,z),.37,.17,DARK,"X",40)
    cyl(f+"_Motor_Fan_Cover",(x-.73,y,z),.3,.06,BRASS,"X",32)
    for i in range(6):
        angle=math.tau*i/6
        pipe(f+"_Motor_Fan_Grille_Rib",[(x-.77,y+math.cos(angle)*.09,z+math.sin(angle)*.09),(x-.77,y+math.cos(angle)*.26,z+math.sin(angle)*.26)],.018,STEEL)
    box(f+"_Motor_Terminal_Box",(x-.12,y-.48,z+.34),(.32,.27,.27),DARK,.04)
    shaft=cyl(f+"_ANIM_motor_shaft",(x+.72,y,z),.13,.35,STEEL,"X",32)
    animate(shaft,"rotate")

def gauge(f, x, y, z):
    cyl(f+"_Gauge_Bezel",(x,y,z),.3,.12,BRASS,"Y")
    cyl(f+"_Gauge_Face",(x,y-.08,z),.245,.035,WHITE,"Y")
    cyl(f+"_Gauge_Glass",(x,y-.11,z),.215,.018,GLASS,"Y")
    needle=box(f+"_ANIM_gauge_needle",(x,y-.14,z+.035),(.025,.025,.19),RED,.004)
    animate(needle,"rotate")

def panel(f, x=-1.48, y=-1.73, z=1.18):
    # Compact side-mounted cabinet: keep the primary machine silhouette unobstructed.
    box(f+"_Control_Cabinet",(x,y,z),(.88,.24,1.34),PAINT,.065)
    box(f+"_Cabinet_Door_Frame",(x,y-.135,z),(.72,.035,1.12),BRASS,.022)
    box(f+"_HMI_Display",(x,y-.16,z+.28),(.59,.035,.34),CYAN,.018)
    box(f+"_Emergency_Stop_Guard",(x+.25,y-.2,z-.3),(.16,.08,.16),BRASS,.02)
    cyl(f+"_Emergency_Stop",(x+.25,y-.25,z-.3),.07,.07,RED,"Y",20)
    for i,m in enumerate((GREEN,BRASS,RED)):
        cyl(f+"_Status_Lamp",(x-.24+i*.22,y-.2,z-.39),.05,.045,m,"Y",20)
    for i in range(4):
        cyl(f+"_Cabinet_Fixing_Bolt_%d"%i,(x+(-.34 if i%2==0 else .34),y-.16,z+(-.52 if i<2 else .52)),.025,.035,STEEL,"Y",6)

def belt(f, length=3.5, width=1.65):
    box(f+"_Conveyor_Rubber_Belt",(0,0,.95),(width,length,.16),RUBBER,.025)
    for side in (-1,1):
        box(f+"_Conveyor_Side_Rail",(side*(width/2+.08),0,1.22),(.13,length,.5),PAINT,.025)
        box(f+"_Yellow_Safety_Edge",(side*(width/2+.08),0,1.49),(.16,length,.06),BRASS,.01)
    count=9
    for i in range(count):
        y=-length/2+(i+.5)*length/count
        roller=cyl(f+"_ANIM_roller_{i}",(0,y,1.04),.09,width,STEEL,"X",16)
        animate(roller,"rotate")

def build(f):
    skid(f)
    if f=="compressor":
        cyl(f+"_Pressure_Vessel",(0,.15,1.75),.84,2.55,STEEL,"X",64)
        for x in (-1.3,1.3):
            cyl(f+"_Vessel_Flange",(x,.15,1.75),.98,.15,BRASS,"X",48)
            bolt_ring(f+"_Vessel_Flange_Bolt_Ring",(x,.15,1.75),.86,12,.052,.085,"X",STEEL)
        for x in (-.9,.9):
            box(f+"_Pressure_Vessel_Saddle_Foot",(x,.15,.78),(.72,1.05,.2),DARK,.045)
            box(f+"_Pressure_Vessel_Saddle_Riser",(x,.15,1.04),(.22,.95,.42),STEEL,.035)
            torus(f+"_Vessel_Support_Clamp",(x,.15,1.68),.88,.055,BRASS,"X")
        motor(f,(-.4,-1.05,1.2))
        piston=cyl(f+"_ANIM_compression_piston",(0,.15,3.0),.13,.9,CYAN)
        animate(piston,"slide")
        cyl(f+"_Pressure_Relief_Valve_Base",(0,.15,2.62),.2,.22,BRASS,"Z",32)
        cyl(f+"_Pressure_Relief_Valve_Body",(0,.15,2.82),.105,.28,STEEL,"Z",24)
        torus(f+"_Pressure_Relief_Valve_Handwheel",(0,.15,3.0),.19,.025,BRASS,"Z")
        access_hatch(f+"_Service_Hatch",(.15,-.68,1.75),.62,.64)
        for x in (-.9,.9):
            pipe_flange(f+"_Instrument_Connection",(x,-.73,2.48),.16,"Y",BRASS)
        pipe(f+"_Intake_Pipe",[(-1.3,-.5,1.8),(-1.8,-.5,1.8),(-1.8,-.5,2.55),(-1.1,-.5,2.55)])
        pipe(f+"_High_Pressure_Line",[(1.2,.7,1.8),(1.8,.7,1.8),(1.8,.7,2.65),(1.2,.7,2.65)],.08,BRASS)
        pipe_flange(f+"_Intake_Flange",(-1.3,-.5,1.8),.19,"Y",BRASS)
        pipe_flange(f+"_Outlet_Flange",(1.8,.7,2.65),.19,"Y",BRASS)
        gauge(f,1.3,-.75,2.5); gauge(f,-1.3,-.75,2.5)
        vent_grille(f+"_Motor_Cooling_Grille",(-.42,-1.67,1.23),.62,.62,DARK,STEEL,8)
        panel(f)
    elif f=="furnace":
        box(f+"_Refractory_Brick_Housing",(0,0,1.85),(3.7,2.8,2.6),CERAMIC,.14)
        box(f+"_Navy_Outer_Casing",(0,.1,1.9),(3.4,2.55,2.45),PAINT,.1)
        box(f+"_Hot_Chamber",(0,-1.25,1.95),(2.1,.08,1.35),RED,.025)
        box(f+"_Viewing_Glass",(0,-1.32,1.95),(1.6,.035,.92),GLASS,.025)
        shutter=box(f+"_ANIM_furnace_shutter",(0,-1.42,1.25),(1.9,.11,.2),BRASS,.02); animate(shutter,"slide")
        bolt_ring(f+"_Viewing_Port_Fasteners",(0,-1.39,1.95),.68,12,.042,.07,"Y",BRASS)
        for x in (-1.2,1.2):
            pipe(f+"_Cooling_Pipe",[(x,.6,.9),(x,.75,1.6),(x,.75,2.65),(x*.7,.75,3.0)],.055,CYAN)
            pipe_flange(f+"_Cooling_Pipe_Flange",(x,.6,1.0),.15,"Y",BRASS)
            for hinge_z in (1.05,2.55):
                cyl(f+"_Service_Door_Hinge",(x*1.28,-1.34,hinge_z),.075,.22,STEEL,"Z",20)
        access_hatch(f+"_Burner_Service_Door",(1.14,-1.37,1.68),.54,.78)
        vent_grille(f+"_Forced_Air_Intake",(-1.15,-1.4,1.0),.54,.38,DARK,STEEL,6)
        cyl(f+"_Exhaust_Stack",(0,.8,3.25),.22,.7,STEEL)
        torus(f+"_Exhaust_Stack_Collar",(0,.8,3.05),.24,.045,BRASS,"Z")
        cyl(f+"_Exhaust_Rain_Cap",(0,.8,3.65),.31,.08,DARK,"Z",32)
        panel(f)
    elif f=="refinery":
        for i,x in enumerate((-1.25,0,1.25)):
            h=2.2 if i!=1 else 2.9
            radius=.36 if i!=1 else .44
            cyl(f+"_Distillation_Tower",(x,.1,.65+h/2),radius,h,GLASS if i==1 else STEEL, "Z",64)
            cyl(f+"_Tower_Cap",(x,.1,.65+h),radius+.06,.13,BRASS,"Z",48)
            cyl(f+"_Tower_Base_Flange",(x,.1,.72),radius+.08,.13,BRASS,"Z",48)
            bolt_ring(f+"_Tower_Base_Bolts",(x,.1,.73),radius*.86,10,.035,.06,"Z",STEEL)
            for z in (1.1,1.8,2.5):
                if z<.65+h-.15:
                    torus(f+"_Tower_Stiffening_Ring",(x,.1,z),radius+.025,.045,BRASS,"Z")
                    for angle_index in range(8):
                        angle=math.tau*angle_index/8
                        cyl(f+"_Tower_Band_Bolt",(x+math.cos(angle)*(radius+.03),.1+math.sin(angle)*(radius+.03),z),.028,.04,STEEL,"Z",6)
        pipe(f+"_Overhead_Manifold",[(-1.5,.1,2.8),(-1.5,.1,3.25),(1.5,.1,3.25),(1.5,.1,2.6)],.08,STEEL)
        pipe(f+"_Tower_Transfer_Line",[(-1.25,.0,1.1),(-.65,-.5,1.1),(.65,-.5,1.1),(1.25,0,1.1)],.075,BRASS)
        for x in (-1.25,0,1.25):
            cyl(f+"_Tower_Valve_Body",(x,-.62,1.1),.15,.22,BRASS,"Y",24)
            torus(f+"_Tower_Valve_Handwheel",(x,-.78,1.1),.16,.025,STEEL,"Y")
        guard_rail(f+"_Distillation_Service_Catwalk",[(-1.7,.72,2.1),(-.6,.72,2.1),(.6,.72,2.1),(1.7,.72,2.1)],BRASS,.035)
        pipe_flange(f+"_Manifold_Left_Joint",(-1.5,.1,3.25),.16,"Y",BRASS)
        pipe_flange(f+"_Manifold_Right_Joint",(1.5,.1,3.25),.16,"Y",BRASS)
        motor(f,(-1.25,-1.05,1.0)); gauge(f,1.3,-.72,2.0)
        vent_grille(f+"_Pump_Cooling_Grille",(-1.8,-1.55,1.2),.45,.5,DARK,STEEL,7)
        panel(f)
    elif f=="sorter":
        belt(f,3.6,1.8)
        for x in (-.95,.95):
            box(f+"_Optical_Scanner_Foot",(x,.15,1.15),(.42,.42,.16),DARK,.035)
            box(f+"_Optical_Scanner_Post",(x,.15,2.1),(.2,.25,2.2),PAINT,.035)
            box(f+"_Laser_Sensor",(x,.02,2.1),(.12,.08,.65),CYAN,.02)
            cyl(f+"_Photoelectric_Lens",(x,-.035,2.1),.105,.045,GLASS,"Y",32)
        box(f+"_Scanner_Crossbeam",(0,.15,3.25),(2.25,.32,.25),BRASS,.04)
        for x in (-.6,0,.6):
            box(f+"_Line_Scan_Camera",(x,-.08,3.04),(.24,.28,.23),DARK,.03)
            cyl(f+"_Scan_Emitter",(x,-.24,2.91),.055,.04,CYAN,"Y",24)
        for x in (-1.02,1.02):
            vent_grille(f+"_Sensor_Cabinet_Grille",(x,.32,1.6),.25,.38,DARK,STEEL,5)
        arm=box(f+"_ANIM_sorting_diverter",(0,.7,1.65),(.12,1.2,.95),CYAN,.025)
        for x in (-.45,.45):
            pipe(f+"_Pneumatic_Diverter_Line",[(x,-.2,1.85),(x,-.2,2.35),(x,.35,2.35)],.035,BRASS)
        access_hatch(f+"_Electronics_Service_Hatch",(-1.1,-1.25,1.6),.45,.6)
        animate(arm,"rotate"); panel(f)
    elif f=="merger":
        for x in (-.8,.8):
            box(f+"_Dual_Feed_Belt",(x,0,.95),(.72,3.5,.15),RUBBER)
            for i in range(8): cyl(f+"_Feed_Roller",(x,-1.55+i*.44,1.08),.11,.68,STEEL,"X",16)
        box(f+"_Merge_Chute",(0,1.25,.72),(1.8,1.3,.48),BRASS,.08)
        for x in (-.52,.52):
            pipe(f+"_Merge_Guide_Rail",[(x,.1,1.18),(x*.55,1.4,1.18),(0,2.0,1.18)],.055,STEEL)
            pipe_flange(f+"_Feed_Belt_Drive_Flange",(x,-1.55,1.08),.14,"X",BRASS)
        gate=box(f+"_ANIM_merger_gate",(0,.4,1.35),(.15,.9,1.1),CYAN,.025)
        for x in (-.8,.8):
            box(f+"_Merger_Frame_Post",(x,.2,1.75),(.14,.16,1.9),PAINT,.025)
        box(f+"_Merger_Frame_Crossbar",(0,.2,2.65),(1.75,.16,.14),BRASS,.02)
        animate(gate,"rotate"); panel(f)
    elif f=="distributor":
        cyl(f+"_Turntable_Base",(0,0,1.05),1.3,.2,DARK)
        table=cyl(f+"_ANIM_rotating_table",(0,0,1.2),1.08,.15,STEEL)
        animate(table,"rotate")
        bolt_ring(f+"_Turntable_Bearing_Bolts",(0,0,1.17),1.18,16,.045,.08,"Z",BRASS)
        torus(f+"_Turntable_Bearing_Race",(0,0,1.3),.92,.07,STEEL,"Z")
        for i in range(4):
            a=i*math.pi/2
            box(f+"_Radial_Guide",(math.cos(a)*.55,math.sin(a)*.55,1.38),(.12,1.1,.1),CYAN if i%2 else BRASS,.02)
            x,z=math.cos(a)*1.05,math.sin(a)*1.05
            box(f+"_Output_Chute",(x,z,1.2),(.64,.82,.32),PAINT,.05)
            pipe_flange(f+"_Output_Port_Flange",(x,z,1.25),.15,"Z",BRASS)
        torus(f+"_Rotary_Actuator_Ring",(0,0,1.58),.72,.035,CYAN,"Z")
        panel(f)
    elif f=="packager":
        belt(f,3.5,1.8)
        for x in (-.95,.95): box(f+"_Wrap_Frame_Post",(x,.15,2.15),(.16,.22,2.35),PAINT)
        box(f+"_Wrap_Frame_Beam",(0,.15,3.32),(2.05,.22,.2),BRASS)
        reel=cyl(f+"_ANIM_film_reel",(0,-.35,2.8),.43,.22,BRASS,"X")
        bolt_ring(f+"_Film_Reel_Hub_Fasteners",(0,-.35,2.8),.31,8,.035,.065,"X",STEEL)
        torus(f+"_Film_Reel_Rim",(0,-.35,2.8),.44,.045,STEEL,"X")
        animate(reel,"rotate")
        for x in (-.95,.95):
            cyl(f+"_Pneumatic_Press_Cylinder",(x,.25,2.35),.14,.8,STEEL,"Z",32)
            rod=cyl(f+"_ANIM_packaging_press_rod",(x,.25,2.12),.055,.56,BRASS,"Z",24)
            animate(rod,"slide")
            box(f+"_Safety_Guard_Glass",(x,.25,1.78),(.08,1.1,1.25),GLASS,.02)
        for y in (-1.05,.95):
            cyl(f+"_Film_Guide_Roller",(0,y,2.02),.12,1.55,STEEL,"X",32)
        press=box(f+"_ANIM_packaging_press",(0,.3,2.45),(.82,.7,.22),CYAN,.03)
        animate(press,"slide")
        vent_grille(f+"_Packaging_Drive_Grille",(.95,-1.35,1.2),.36,.46,DARK,STEEL,6)
        panel(f)
    elif f=="conveyor":
        belt(f,4.2,1.9)
        for x in (-1.05,1.05):
            for y in (-1.5,0,1.5):
                cyl(f+"_Maglev_Emitter",(x,y,.92),.18,.25,CYAN,"Y",32)
                torus(f+"_Emitter_Insulation_Ring",(x,y,.92),.2,.028,BRASS,"Y")
        box(f+"_Magnetic_Track",(0,0,.7),(.12,3.9,.18),BRASS)
        for x in (-1.05,1.05):
            box(f+"_Conveyor_Main_Rail",(x,0,1.23),(.16,4.35,.38),PAINT,.04)
            for y in (-1.8,1.8):
                box(f+"_Conveyor_Anchor_Foot",(x,y,.72),(.3,.34,.24),DARK,.03)
        for y in (-1.75,-.6,.6,1.75):
            box(f+"_Cross_Tie",(0,y,.72),(2.25,.12,.22),STEEL,.02)
        motor(f,(0,-2.0,1.1))
    elif f=="elevator":
        for x in (-1,1):
            for y in (-1,1):
                box(f+"_Lift_Guide_Rail",(x,y,2.25),(.14,.14,3.6),STEEL,.025)
                box(f+"_Guide_Rail_Foot",(x,y,.58),(.32,.32,.18),DARK,.03)
                for z in (1.2,2.1,3.0):
                    box(f+"_Guide_Rail_Bracket",(x*.88,y, z),(.34,.16,.11),BRASS,.02)
        platform=box(f+"_ANIM_lift_platform",(0,0,1.0),(1.7,1.7,.2),PAINT,.04)
        box(f+"_Lift_Pallet_Top",(0,0,1.13),(1.55,1.55,.08),STEEL,.025)
        for x in (-.7,.7):
            cyl(f+"_Lift_Pulley",(x,1,3.85),.28,.18,BRASS,"X",32)
            torus(f+"_Lift_Pulley_Groove",(x,1,3.85),.22,.025,DARK,"X")
        for z in (1.1,3.25):
            box(f+"_Landing_Gate_Header",(0,-1.2,z),(2.35,.13,.14),BRASS,.02)
        for x in (-.8,.8):
            pipe(f+"_Lift_Safety_Cable",[(x,1.15,.45),(x,1.15,3.9)],.045,STEEL)
        animate(platform,"slide"); panel(f)
    elif f=="generator":
        box(f+"_Generator_Casing",(0,0,1.5),(3.5,2.5,1.8),PAINT,.12)
        cyl(f+"_Alternator_Stator",(0,0,1.65),.88,2.65,STEEL,"X",56)
        rotor=cyl(f+"_ANIM_generator_rotor",(0,0,1.65),.63,1.85,BRASS,"X",48)
        for x in (-.98,.98):
            cyl(f+"_Alternator_End_Bell",(x,0,1.65),.82,.18,DARK,"X",48)
            bolt_ring(f+"_Alternator_End_Bell_Bolts",(x,0,1.65),.71,12,.042,.075,"X",BRASS)
        torus(f+"_Stator_Winding_Ring",(0,0,1.65),.83,.07,CYAN,"X")
        for x in (-.65,.65):
            box(f+"_Generator_Cooling_Duct",(x,-1.25,1.35),(.72,.3,.92),DARK,.05)
            vent_grille(f+"_Generator_Cooling_Louvers",(x,-1.42,1.35),.58,.68,DARK,STEEL,9)
        box(f+"_High_Voltage_Terminal_Box",(1.2,.9,2.15),(.62,.55,.48),DARK,.05)
        for i in range(3):
            cyl(f+"_Cable_Gland",(1.0+i*.18,.9,1.88),.055,.12,BRASS,"Z",16)
        animate(rotor,"rotate")
        motor(f,(-.3,-1.05,1.2)); panel(f)
    elif f=="battery":
        for i,x in enumerate((-1.05,0,1.05)):
            box(f+"_Battery_Cabinet",(x,0,1.45),(.88,2.3,2.2),PAINT,.1)
            for j in range(4): box(f+"_Battery_Module",(x,-1.18,.8+j*.37),(.64,.07,.25),STEEL,.02)
            box(f+"_Charge_Level",(x,-1.24,2.12),(.48,.04,.09),CYAN,.01)
            cyl(f+"_Positive_Terminal",(x-.2,-.12,2.65),.09,.2,RED)
            cyl(f+"_Negative_Terminal",(x+.2,-.12,2.65),.09,.2,DARK)
        pipe(f+"_Copper_Busbar",[(-1,.55,2.8),(0,.75,3),(1,.55,2.8)],.07,BRASS)
        rotor=cyl(f+"_ANIM_battery_cooling_fan",(0,.75,2.9),.32,.14,CYAN,"Z",32)
        animate(rotor,"rotate")
        panel(f)
    elif f=="fusion":
        cyl(f+"_Containment_Base",(0,0,1),1.4,.25,DARK)
        cyl(f+"_Containment_Shell",(0,0,2.0),1.05,2.1,PAINT,"Z",64)
        cyl(f+"_Reinforced_Glass_Chamber",(0,0,2.0),.84,2.0,GLASS,"Z",64)
        core=cyl(f+"_ANIM_infinity_crystal_core",(0,0,2.0),.58,.95,CRYSTAL,"Z",8)
        animate(core,"slide")
        for i in range(3):
            ring=torus(f+"_ANIM_energy_ring",(0,0,2),1.35+i*.12,.035,CYAN if i%2==0 else BRASS,"X")
            animate(ring,"rotate")
        bolt_ring(f+"_Containment_Base_Fasteners",(0,0,1.14),1.25,16,.045,.08,"Z",BRASS)
        torus(f+"_Lower_Containment_Seal",(0,0,1.27),1.08,.075,STEEL,"Z")
        torus(f+"_Upper_Containment_Seal",(0,0,2.92),1.08,.075,BRASS,"Z")
        for angle_index in range(8):
            a=math.tau*angle_index/8
            x,y=math.cos(a)*1.16,math.sin(a)*1.16
            box(f+"_Containment_Cage_Pylon",(x,y,2.0),(.12,.12,2.35),PAINT,.025)
            cyl(f+"_Containment_Pylon_Cap",(x,y,3.18),.1,.16,BRASS,"Z",24)
        for x in (-1.2,1.2):
            pipe(f+"_Containment_Pylon",[(x,-.6,.8),(x*1.15,-.6,1.7),(x,-.6,3.35)],.07,BRASS)
        panel(f)
    elif f=="miner":
        box(f+"_Excavator_Chassis",(0,0,1.05),(3.6,2.7,1.1),PAINT,.12)
        for x in (-1.1,1.1):
            box(f+"_Crawler_Track_Frame",(x,0,.52),(.42,2.95,.38),DARK,.08)
            for y in (-1.05,0,1.05):
                cyl(f+"_Tracked_Wheel",(x,y,.62),.28,.22,STEEL,"X",32)
                torus(f+"_Track_Wheel_Rim",(x,y,.62),.21,.035,BRASS,"X")
            for tread_index in range(13):
                y=-1.35+tread_index*.225
                box(f+"_Crawler_Tread_Pad",(x,y,.34),(.48,.16,.12),STEEL,.025)
        drill=cyl(f+"_ANIM_mining_drill",(0,-.3,1.65),.3,.95,BRASS,"Y",16)
        torus(f+"_Drill_Collar",(0,-.3,1.65),.34,.08,STEEL,"Y")
        for i in range(8):
            angle=math.tau*i/8
            cyl(f+"_Drill_Cutting_Tooth",(math.cos(angle)*.27,-.81,1.65+math.sin(angle)*.27),.07,.18,CYAN,"Y",6)
        animate(drill,"rotate")
        pipe(f+"_Ore_Transfer_Chute",[(.85,.1,1.1),(1.3,.1,.9),(1.7,.1,.9)],.11,STEEL)
        pipe_flange(f+"_Chute_Flange",(1.65,.1,.9),.2,"Y",BRASS)
        access_hatch(f+"_Hydraulic_Service_Hatch",(-.95,-1.39,1.25),.58,.56)
        vent_grille(f+"_Hydraulic_Cooling_Vents",(1.0,-1.39,1.25),.55,.55,DARK,STEEL,7)
        belt(f,2.4,1.2); panel(f)

def setup_scene():
    scene=bpy.context.scene
    scene.render.engine="BLENDER_EEVEE"
    scene.render.resolution_x=800; scene.render.resolution_y=600; scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.view_settings.view_transform="AgX"
    world=bpy.data.worlds.new("DF Studio World") if not bpy.data.worlds else bpy.data.worlds[0]
    scene.world=world; world.use_nodes=True
    world.node_tree.nodes["Background"].inputs["Color"].default_value=(.19,.23,.27,1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value=.6
    camera_data=bpy.data.cameras.new("DF Asset Preview Camera")
    camera=bpy.data.objects.new("DF Asset Preview Camera",camera_data); scene.collection.objects.link(camera)
    camera.location=(7,-9,6.8); target=Vector((0,0,1.5))
    camera.rotation_euler=(target-Vector(camera.location)).to_track_quat("-Z","Y").to_euler()
    camera_data.type="ORTHO"; camera_data.ortho_scale=7.8; scene.camera=camera
    for name,loc,power,size,color in [
      ("DF Key Light",(1,-5,8),1700,5,(.82,.91,1)),
      ("DF Warm Rim",(-5,2,5),1300,4,(1,.68,.38)),
      ("DF Cool Fill",(5,4,4),900,3.5,(.32,.72,1))
    ]:
        ld=bpy.data.lights.new(name,"AREA"); ld.energy=power; ld.shape="DISK"; ld.size=size; ld.color=color
        lo=bpy.data.objects.new(name,ld); scene.collection.objects.link(lo); lo.location=loc
        lo.rotation_euler=(target-Vector(loc)).to_track_quat("-Z","Y").to_euler()

def main():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    scene=bpy.context.scene; setup_scene(); scene.frame_start=1; scene.frame_end=31
    built=[]
    for family in FAMILIES:
        global ACTIVE
        ACTIVE=bpy.data.collections.new("DF_FACTORY_"+family.upper()+"_V1")
        scene.collection.children.link(ACTIVE)
        build(family); bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        for obj in ACTIVE.objects: obj.select_set(True)
        bpy.context.view_layer.objects.active=next((o for o in ACTIVE.objects if "_ANIM_" in o.name),next(iter(ACTIVE.objects)))
        scene.frame_set(1)
        path=OUT/(family+"-v1.glb")
        bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",use_selection=True,
            export_animations=True,export_apply=True,export_texcoords=True,export_normals=True,
            export_materials="EXPORT",export_image_format="AUTO")
        if not path.is_file() or path.stat().st_size<2048: raise RuntimeError("GLB export failed: "+str(path))
        hidden=[]
        for coll in scene.collection.children:
            if coll==ACTIVE: continue
            for obj in coll.objects:
                hidden.append((obj,obj.hide_render)); obj.hide_render=True
        scene.render.filepath=str(PREVIEWS/("doronium-"+family+".png"))
        bpy.ops.render.render(write_still=True)
        for obj,value in hidden: obj.hide_render=value
        parts=sorted(o.name for o in ACTIVE.objects)
        built.append({"family":family,"file":path.name,"types":TYPE_MAP[family],"parts":parts,
            "animationTargets":[n for n in parts if "_ANIM_" in n],"bytes":path.stat().st_size,
            "source":"Blender-authored original project asset","license":"Original project asset; no third-party model"})
        print("[FACTORY_GLB] "+family+" "+str(path.stat().st_size)+" bytes")
    manifest={"schemaVersion":1,"assetSet":"doronium-factory-industrial-machines",
        "generator":"scripts/blender/build-doronium-factory-assets.py","blenderVersion":bpy.app.version_string,
        "coordinateSystem":"glTF 2.0 / Y-up","materials":sorted(MATS),
        "textureSets":[{"material":key[0],"style":key[1],"map":key[2],"size":key[3]} for key in sorted(TEXTURE_IMAGES)],
        "assets":built,
        "notes":["Each machine family contains Blender-authored PBR albedo, roughness and normal textures.",
        "Separate named mechanical subassemblies export native glTF animation clips.",
        "Simulation and save data remain independent of GLB models.",
        "The procedural Three.js renderer remains the distance and device-tier LOD fallback."]}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    scene.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    print("DORONIUM_FACTORY_GLB_BUILD_PASSED="+str(len(built)))
    print("DORONIUM_FACTORY_BLEND_SOURCE="+str(BLEND))

if __name__=="__main__": main()
