#!/usr/bin/env python3
"""Validate Blender-generated Doronium Factory GLB machine assets."""
from __future__ import annotations
import json
import struct
import sys
from pathlib import Path

FAMILIES = ("compressor","furnace","refinery","sorter","merger","distributor",
            "packager","conveyor","elevator","generator","battery","fusion","miner")

def read_glb(path: Path):
    raw=path.read_bytes()
    if len(raw)<20: raise ValueError("GLB is too small")
    magic,version,total=struct.unpack_from("<4sII",raw,0)
    if magic!=b"glTF" or version!=2 or total!=len(raw): raise ValueError("invalid GLB 2.0 header/length")
    offset=12; doc=None; bin_count=0
    while offset+8<=len(raw):
        size,kind=struct.unpack_from("<II",raw,offset); offset+=8
        end=offset+size
        if end>len(raw): raise ValueError("chunk exceeds declared boundary")
        chunk=raw[offset:end]; offset=end
        if kind==0x4E4F534A: doc=json.loads(chunk.decode("utf-8").rstrip(" \t\r\n\0"))
        elif kind==0x004E4942: bin_count+=1
    if doc is None or bin_count<1: raise ValueError("missing JSON or BIN chunk")
    return doc,len(raw)

def validate(root: Path,family: str):
    path=root/(family+"-v1.glb")
    if not path.is_file(): raise ValueError("asset file missing")
    doc,size=read_glb(path)
    if size>10*1024*1024: raise ValueError("asset exceeds 10 MiB")
    nodes=doc.get("nodes",[]); meshes=doc.get("meshes",[])
    materials=doc.get("materials",[]); accessors=doc.get("accessors",[])
    names=[node.get("name","") for node in nodes]
    if not nodes or not meshes: raise ValueError("nodes or meshes missing")
    if not any(n.startswith(family+"_") for n in names): raise ValueError("family node prefix missing")
    moving=[n for n in names if "_ANIM_" in n]
    if not moving: raise ValueError("animated subassembly node names missing")
    animations=doc.get("animations",[])
    if not animations: raise ValueError("GLB animation clip missing")
    animation_tracks=0
    for animation in animations:
        samplers=animation.get("samplers",[])
        channels=animation.get("channels",[])
        if not channels: raise ValueError("animation has no target channels")
        for channel in channels:
            sampler_index=channel.get("sampler")
            target=channel.get("target",{})
            node_index=target.get("node")
            path_name=target.get("path")
            if not isinstance(sampler_index,int) or sampler_index>=len(samplers):
                raise ValueError("animation channel references an invalid sampler")
            if not isinstance(node_index,int) or node_index>=len(nodes):
                raise ValueError("animation channel references an invalid node")
            if path_name not in ("translation","rotation","scale"):
                raise ValueError("unsupported Blender animation target path")
            sampler=samplers[sampler_index]
            input_index=sampler.get("input");output_index=sampler.get("output")
            if not isinstance(input_index,int) or not isinstance(output_index,int):
                raise ValueError("animation sampler is missing input/output accessors")
            input_accessor=accessors[input_index];output_accessor=accessors[output_index]
            expected_type="VEC4" if path_name=="rotation" else "VEC3"
            if input_accessor.get("type")!="SCALAR" or input_accessor.get("componentType")!=5126:
                raise ValueError("animation input must be float scalar keyframe times")
            if output_accessor.get("type")!=expected_type or output_accessor.get("componentType")!=5126:
                raise ValueError("animation output accessor has an incompatible transform type")
            if output_accessor.get("count")!=input_accessor.get("count"):
                raise ValueError("animation input and output keyframe counts differ")
            if sampler.get("interpolation","LINEAR") not in ("LINEAR","STEP"):
                raise ValueError("unsupported animation interpolation")
            animation_tracks+=1
    if animation_tracks<1: raise ValueError("GLB has no playable transform tracks")
    if len(materials)<4: raise ValueError("expected at least four PBR materials")
    images=doc.get("images",[]);textures=doc.get("textures",[])
    if not images or not textures: raise ValueError("embedded PBR texture images/textures missing")
    textured_materials=0
    for material in materials:
        pbr=material.get("pbrMetallicRoughness",{})
        if pbr.get("baseColorTexture") and pbr.get("metallicRoughnessTexture") and material.get("normalTexture"):
            textured_materials+=1
    if textured_materials<1: raise ValueError("a material must include albedo, metallic-roughness and normal textures")
    vertices=triangles=0
    texture_coordinates=0
    for mesh in meshes:
        for primitive in mesh.get("primitives",[]):
            if primitive.get("mode",4)!=4: raise ValueError("non-triangle primitive")
            attrs=primitive.get("attributes",{})
            if "POSITION" not in attrs or "NORMAL" not in attrs: raise ValueError("POSITION/NORMAL missing")
            if "TEXCOORD_0" in attrs: texture_coordinates+=1
            vertices+=accessors[attrs["POSITION"]]["count"]
            triangles+=accessors[primitive["indices"]]["count"]//3 if "indices" in primitive else accessors[attrs["POSITION"]]["count"]//3
            material_index=primitive.get("material")
            if material_index is None or material_index>=len(materials): raise ValueError("primitive material missing")
    if vertices<150 or triangles<80: raise ValueError("geometry below minimum density")
    if texture_coordinates<1: raise ValueError("no UV-mapped mesh is available for PBR textures")
    if not any("pbrMetallicRoughness" in m for m in materials): raise ValueError("PBR metallic-roughness materials missing")
    for material in materials:
        pbr=material.get("pbrMetallicRoughness",{})
        metallic=float(pbr.get("metallicFactor",0)); rough=float(pbr.get("roughnessFactor",1))
        if not 0<=metallic<=1 or not 0<=rough<=1: raise ValueError("invalid PBR metallic/roughness values")
    return {"family":family,"bytes":size,"nodes":len(nodes),"meshes":len(meshes),
            "materials":len(materials),"images":len(images),"textures":len(textures),
            "texturedMaterials":textured_materials,"uvMeshes":texture_coordinates,
            "vertices":vertices,"triangles":triangles,
            "animatedNodes":len(moving),"animationClips":len(doc["animations"])}

def main():
    root=Path(sys.argv[1] if len(sys.argv)>1 else "doronium-factory/assets/models/machines")
    manifest_path=root/"manifest.json"
    if not manifest_path.is_file(): raise SystemExit("FACTORY_GLB_FAIL: manifest missing")
    manifest=json.loads(manifest_path.read_text(encoding="utf-8"))
    declared={asset.get("family"):asset for asset in manifest.get("assets",[])}
    results=[]; failures=[]
    for family in FAMILIES:
        try:
            if family not in declared: raise ValueError("manifest family missing")
            result=validate(root,family)
            if declared[family].get("file")!=family+"-v1.glb": raise ValueError("manifest file mismatch")
            if not declared[family].get("types"): raise ValueError("catalogue type mapping missing")
            if not declared[family].get("animationTargets"): raise ValueError("animation target manifest missing")
            results.append(result)
        except Exception as error: failures.append(family+": "+str(error))
    for item in results: print("[FACTORY_GLB_PASS] "+json.dumps(item,sort_keys=True))
    if failures:
        for failure in failures: print("[FACTORY_GLB_FAIL] "+failure,file=sys.stderr)
        raise SystemExit(1)
    print("DORONIUM_FACTORY_GLB_VALIDATION_PASSED: "+str(len(results))+" assets")

if __name__=="__main__": main()
