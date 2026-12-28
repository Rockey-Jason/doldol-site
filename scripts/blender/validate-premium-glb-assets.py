#!/usr/bin/env python3
"""Strict structural validation for the Blender-generated GLB library."""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

EXPECTED = [
    "dori-plush-premium.glb",
    "engineer-premium.glb",
    "meat-tree-premium.glb",
    "doronium-crystal-premium.glb",
    "dori-meat-premium.glb",
    "factory-press-premium.glb",
    "factory-conveyor-premium.glb",
    "factory-conveyor-premium-lod1.glb",
    "factory-conveyor-premium-lod2.glb",
    "factory-pump-premium.glb",
    "factory-pump-premium-lod1.glb",
    "factory-pump-premium-lod2.glb",
    "factory-generator-premium.glb",
    "factory-generator-premium-lod1.glb",
    "factory-generator-premium-lod2.glb",
    "factory-warehouse-premium.glb",
    "factory-warehouse-premium-lod1.glb",
    "factory-warehouse-premium-lod2.glb",
    "factory-furnace-premium.glb",
    "factory-furnace-premium-lod1.glb",
    "factory-furnace-premium-lod2.glb",
    "boat-premium.glb",
    "coin-premium.glb",
] + [
    f"chess-{piece}-{side}-premium.glb"
    for piece in ("king", "queen", "rook", "bishop", "knight", "pawn")
    for side in ("white", "black")
]


def read_glb(path: Path):
    raw = path.read_bytes()
    if len(raw) < 20:
        raise ValueError("file is too small to be a GLB")
    magic, version, declared_length = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF" or version != 2 or declared_length != len(raw):
        raise ValueError("invalid GLB header/version/length")
    offset = 12
    document = None
    while offset + 8 <= len(raw):
        chunk_length, chunk_type = struct.unpack_from("<II", raw, offset)
        offset += 8
        chunk = raw[offset:offset + chunk_length]
        offset += chunk_length
        if len(chunk) != chunk_length:
            raise ValueError("truncated GLB chunk")
        if chunk_type == 0x4E4F534A:
            document = json.loads(chunk.decode("utf-8").rstrip(" \t\r\n\0"))
            break
    if document is None:
        raise ValueError("missing JSON chunk")
    return document, len(raw)


def validate(path: Path):
    doc, byte_size = read_glb(path)
    nodes = doc.get("nodes", [])
    meshes = doc.get("meshes", [])
    materials = doc.get("materials", [])
    accessors = doc.get("accessors", [])
    if not nodes or not meshes:
        raise ValueError("no named scene nodes or meshes")
    if len(materials) < 2:
        raise ValueError("expected multiple PBR materials")
    names = {node.get("name", "") for node in nodes}
    vertex_count = 0
    triangle_count = 0
    for mesh in meshes:
        for primitive in mesh.get("primitives", []):
            if primitive.get("mode", 4) != 4:
                raise ValueError("non-triangle primitive found")
            attrs = primitive.get("attributes", {})
            if "POSITION" not in attrs or "NORMAL" not in attrs:
                raise ValueError("mesh primitive requires positions and normals")
            vertex_count += accessors[attrs["POSITION"]]["count"]
            if "indices" in primitive:
                triangle_count += accessors[primitive["indices"]]["count"] // 3
            else:
                triangle_count += accessors[attrs["POSITION"]]["count"] // 3
    if vertex_count < 100 or triangle_count < 50:
        raise ValueError(f"mesh too sparse: {vertex_count} verts / {triangle_count} triangles")
    if byte_size > 10 * 1024 * 1024:
        raise ValueError(f"file too large ({byte_size} bytes)")
    if path.name == "dori-plush-premium.glb":
        for required in (
            "Dori_Root_17cm", "Dori_Body_Tan", "Dori_Head",
            "Dori_Ear_Left", "Dori_Ear_Right", "Dori_Tail",
            "Dori_Leg_Front_Left", "Dori_Leg_Front_Right",
            "Dori_Leg_Back_Left", "Dori_Leg_Back_Right",
            "Dori_Chest_Cream", "Dori_Belly_Cream",
        ):
            if required not in names:
                raise ValueError(f"Dori model is missing named part: {required}")
        material_by_name = {item.get("name", ""): item for item in materials}
        for name, expected in (
            ("Dori | warm caramel plush", (0.40, 0.19, 0.08)),
            ("Dori | warm ivory plush", (0.94, 0.90, 0.82)),
            ("Dori | ivory paws", (0.97, 0.94, 0.88)),
        ):
            material = material_by_name.get(name)
            if not material:
                raise ValueError(f"Dori model is missing canonical PBR material: {name}")
            rgba = material.get("pbrMetallicRoughness", {}).get("baseColorFactor", [])
            if len(rgba) < 3 or any(abs(float(rgba[i]) - expected[i]) > 0.025 for i in range(3)):
                raise ValueError(f"Dori PBR material color drifted: {name} -> {rgba}")
        body_node = next(node for node in nodes if node.get("name") == "Dori_Body_Tan")
        if "mesh" not in body_node:
            raise ValueError("Dori's tan body node must reference an exported mesh")
    if path.name == "dori-meat-premium.glb" and "Dori_Meat_Heart" not in names:
        raise ValueError("Dori meat model is missing its named central pod")
    if path.name.startswith("chess-"):
        if not any("Chess_" in name for name in names):
            raise ValueError("chess model has no named chess parts")
    return {
        "name": path.name,
        "bytes": byte_size,
        "nodes": len(nodes),
        "meshes": len(meshes),
        "materials": len(materials),
        "vertices": vertex_count,
        "triangles": triangle_count,
    }


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "assets/models")
    failures = []
    results = []
    for name in EXPECTED:
        path = root / name
        try:
            if not path.is_file():
                raise ValueError("file does not exist")
            results.append(validate(path))
        except Exception as exc:
            failures.append(f"{name}: {exc}")

    # Each machine's LOD chain must become progressively lighter in triangle count.
    for stem in ("factory-conveyor-premium", "factory-pump-premium", "factory-generator-premium",
                 "factory-warehouse-premium", "factory-furnace-premium"):
        by_name = {row["name"]: row for row in results}
        base = by_name.get(stem + ".glb")
        lod1 = by_name.get(stem + "-lod1.glb")
        lod2 = by_name.get(stem + "-lod2.glb")
        if not base or not lod1 or not lod2:
            failures.append(stem + ": incomplete LOD chain")
            continue
        if not (base["triangles"] > lod1["triangles"] > lod2["triangles"] >= 50):
            failures.append(
                stem + ": invalid LOD triangle progression "
                + str((base["triangles"], lod1["triangles"], lod2["triangles"]))
            )

    for result in results:
        print(
            "[GLB PASS] {name}: {nodes} nodes, {meshes} meshes, "
            "{materials} materials, {vertices} vertices, {triangles} triangles, "
            "{bytes} bytes".format(**result)
        )
    if failures:
        print("\n".join("[GLB FAIL] " + failure for failure in failures), file=sys.stderr)
        raise SystemExit(1)
    print(f"BLENDER_GLB_VALIDATION_PASSED: {len(results)} assets")


if __name__ == "__main__":
    main()
