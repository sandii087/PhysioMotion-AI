"""Inspect a Z-Anatomy / BodyParts3D Blender file and write a JSON summary.

Usage:
  Blender -b --python scripts/anatomy/inspect_blend.py -- <input.blend> <output.json>

This script only reads the source scene; it never modifies the input file.
"""
from __future__ import annotations

import json
import sys
from collections import Counter, defaultdict

import bpy
from mathutils import Vector


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1 :]
    if len(args) != 2:
        raise SystemExit("Expected <input.blend> <output.json>")
    source, output = args
    bpy.ops.wm.open_mainfile(filepath=source)

    scene = bpy.context.scene
    objects = []
    type_counts = Counter()
    collection_counts = Counter()
    collection_parent = {}
    for collection in bpy.data.collections:
        for child in collection.children:
            collection_parent[child.name] = collection.name

    def collection_path(name: str) -> list[str]:
        path = [name]
        seen = {name}
        while path[-1] in collection_parent and collection_parent[path[-1]] not in seen:
            path.append(collection_parent[path[-1]])
            seen.add(path[-1])
        return list(reversed(path))

    for obj in bpy.data.objects:
        type_counts[obj.type] += 1
        for collection in obj.users_collection:
            collection_counts[collection.name] += 1

    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        world = obj.matrix_world
        corners = [world @ Vector(corner) for corner in obj.bound_box]
        xs = [point.x for point in corners]
        ys = [point.y for point in corners]
        zs = [point.z for point in corners]
        paths = [collection_path(c.name) for c in obj.users_collection]
        objects.append(
            {
                "name": obj.name,
                "data": mesh.name,
                "collections": [c.name for c in obj.users_collection],
                "collection_paths": paths,
                "top_collections": sorted({path[1] if len(path) > 1 else path[0] for path in paths}),
                "parent": obj.parent.name if obj.parent else None,
                "vertices": len(mesh.vertices),
                "polygons": len(mesh.polygons),
                "materials": [m.name for m in mesh.materials if m],
                "hide_viewport": obj.hide_viewport,
                "hide_render": obj.hide_render,
                "bbox_min": [round(min(xs), 5), round(min(ys), 5), round(min(zs), 5)],
                "bbox_max": [round(max(xs), 5), round(max(ys), 5), round(max(zs), 5)],
                "modifiers": [m.type for m in obj.modifiers],
            }
        )

    collections = []
    def walk(collection, depth=0):
        collections.append({"name": collection.name, "depth": depth, "objects": len(collection.objects)})
        for child in collection.children:
            walk(child, depth + 1)

    walk(scene.collection)

    summary = {
        "scene": scene.name,
        "object_types": dict(type_counts),
        "total_mesh_objects": len(objects),
        "total_vertices": sum(o["vertices"] for o in objects),
        "total_polygons": sum(o["polygons"] for o in objects),
        "collections": collections,
        "materials": [m.name for m in bpy.data.materials],
        "texts": [t.name for t in bpy.data.texts],
        "objects": sorted(objects, key=lambda item: item["name"]),
    }
    with open(output, "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=1)
    print(f"Wrote {output}: {len(objects)} meshes, {summary['total_polygons']} polygons")


if __name__ == "__main__":
    main()
