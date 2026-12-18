"""Build the curated, mobile-sized anatomical GLB from Z-Anatomy's Startup.blend.

Usage:
  Blender -b --factory-startup --python scripts/anatomy/build_anatomy_asset.py -- \
      <Startup.blend> <public/models/anatomy.glb> <public/models/anatomy-manifest.json>

Source: Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D.
The source scene is opened read-only and is never saved. Selected structures
are grouped, decimated, re-materialed, centered and exported to GLB.
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
from datetime import datetime, timezone

import bpy
from mathutils import Vector

SIDE_SUFFIX = {"right": ".r", "left": ".l"}


def parse_args() -> tuple[str, str, str]:
    args = sys.argv[sys.argv.index("--") + 1 :]
    if len(args) != 3:
        raise SystemExit("Expected <source.blend> <output.glb> <output-manifest.json>")
    return args[0], args[1], args[2]


def make_material(name: str, color: tuple[float, float, float], roughness: float) -> bpy.types.Material:
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1.0)
    mat.roughness = roughness
    mat.metallic = 0.0
    node_tree = mat.node_tree
    if node_tree:
        principled = next((n for n in node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if principled:
            base = principled.inputs.get("Base Color")
            if base:
                base.default_value = (*color, 1.0)
            rough = principled.inputs.get("Roughness")
            if rough:
                rough.default_value = roughness
            metallic = principled.inputs.get("Metallic")
            if metallic:
                metallic.default_value = 0.0
    return mat


def build_specs() -> list[dict]:
    specs: list[dict] = []

    def add(id: str, type_: str, name: str, region: str, side: str, target: int, pattern: str, collection: str) -> None:
        specs.append(
            {
                "id": id,
                "type": type_,
                "name": name,
                "region": region,
                "side": side,
                "target": target,
                "pattern": pattern,
                "collection": collection,
            }
        )

    bone_col = "1: Skeletal system"
    muscle_col = "4: Muscular system"
    joint_col = "3: Joints"

    # ----------------------------- Skeleton -----------------------------
    add("bone_skull", "bone", "Skull", "Head", "center", 13000,
        r"(?:Frontal bone|Parietal bone\.[lr]|Occipital bone|Temporal bone\.[lr]|Sphenoid bone|Ethmoid bone|Maxilla\.[lr]|Zygomatic bone\.[lr]|Nasal bone\.[lr]|Lacrimal bone\.[lr]|Palatine bone\.[lr]|Vomer|Inferior nasal concha bone\.[lr])",
        bone_col)
    add("bone_mandible", "bone", "Mandible", "Head", "center", 4500, r"Mandible", bone_col)
    add("bone_hyoid", "bone", "Hyoid bone", "Neck", "center", 500, r"Hyoid bone", bone_col)
    add("bone_cervical_spine", "bone", "Cervical spine (C1–C7)", "Neck", "center", 5500,
        r"(?:Atlas \(C1\)|Axis \(C2\)|Vertebra C[3-7])", bone_col)
    add("bone_thoracic_spine", "bone", "Thoracic spine (T1–T12)", "Thorax", "center", 8000,
        r"Vertebra T(?:[1-9]|1[0-2])", bone_col)
    add("bone_lumbar_spine", "bone", "Lumbar spine (L1–L5)", "Lower back", "center", 5500,
        r"Vertebra L[1-5]", bone_col)
    add("bone_pelvis", "bone", "Bony pelvis", "Pelvis", "center", 6500,
        r"(?:Hip bone\.[lr]|Sacrum|Coccyx)", bone_col)
    add("bone_sternum", "bone", "Sternum", "Thorax", "center", 1800,
        r"(?:Manubrium of sternum|Body of sternum|Xiphoid process)", bone_col)
    for side in ("right", "left"):
        s = SIDE_SUFFIX[side]
        add(f"bone_ribs_{side}", "bone", f"Rib cage ({side})", "Thorax", side, 7000,
            rf"(?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth) rib\{s}|Costal cartilage of (?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) rib\{s}",
            bone_col)
        add(f"bone_clavicle_{side}", "bone", f"Clavicle ({side})", "Shoulder girdle", side, 1200,
            rf"Clavicle\{s}", bone_col)
        add(f"bone_scapula_{side}", "bone", f"Scapula ({side})", "Shoulder girdle", side, 3800,
            rf"Scapula\{s}", bone_col)
        add(f"bone_humerus_{side}", "bone", f"Humerus ({side})", "Upper arm", side, 2300,
            rf"Humerus\{s}", bone_col)
        add(f"bone_radius_{side}", "bone", f"Radius ({side})", "Forearm", side, 900,
            rf"Radius\{s}", bone_col)
        add(f"bone_ulna_{side}", "bone", f"Ulna ({side})", "Forearm", side, 1000,
            rf"Ulna\{s}", bone_col)
        add(f"bone_carpals_{side}", "bone", f"Carpal bones ({side})", "Wrist", side, 1100,
            rf"(?:Capitate|Hamate|Lunate|Pisiform|Scaphoid|Trapezium|Trapezoid|Triquetrum) bone\{s}", bone_col)
        add(f"bone_metacarpals_{side}", "bone", f"Metacarpal bones ({side})", "Hand", side, 1300,
            rf"(?:First|Second|Third|Fourth|Fifth) metacarpal bone\{s}", bone_col)
        add(f"bone_hand_phalanges_{side}", "bone", f"Finger bones ({side})", "Hand", side, 1800,
            rf"(?:Proximal|Middle|Distal) phalanx of .* finger of hand\{s}", bone_col)
        add(f"bone_femur_{side}", "bone", f"Femur ({side})", "Thigh", side, 2300,
            rf"Femur\{s}", bone_col)
        add(f"bone_patella_{side}", "bone", f"Patella ({side})", "Knee", side, 500,
            rf"Patella\{s}", bone_col)
        add(f"bone_tibia_{side}", "bone", f"Tibia ({side})", "Lower leg", side, 1300,
            rf"Tibia\{s}", bone_col)
        add(f"bone_fibula_{side}", "bone", f"Fibula ({side})", "Lower leg", side, 1000,
            rf"Fibula\{s}", bone_col)
        add(f"bone_tarsals_{side}", "bone", f"Tarsal bones ({side})", "Ankle and hindfoot", side, 1600,
            rf"(?:Talus|Calcaneus|Navicular bone|Cuboid bone|Medial cuneiform bone|Intermediate cuneiform bone|Lateral cuneiform bone|Sesamoid bones of foot)\{s}", bone_col)
        add(f"bone_metatarsals_{side}", "bone", f"Metatarsal bones ({side})", "Foot", side, 1300,
            rf"(?:First|Second|Third|Fourth|Fifth) metatarsal bone\{s}", bone_col)
        add(f"bone_foot_phalanges_{side}", "bone", f"Toe bones ({side})", "Foot", side, 1800,
            rf"(?:Proximal|Middle|Distal) phalanx of .* finger of foot\{s}", bone_col)

    # ----------------------------- Muscles ------------------------------
    muscle_specs = [
        ("deltoid", "Deltoid", "Shoulder", 1400, r"(?:Acromial|Clavicular|Scapular spinal) part of deltoid muscle"),
        ("supraspinatus", "Supraspinatus", "Shoulder", 700, r"Supraspinatus muscle"),
        ("infraspinatus", "Infraspinatus", "Shoulder", 700, r"Infraspinatus muscle"),
        ("teres-minor", "Teres minor", "Shoulder", 450, r"Teres minor muscle"),
        ("teres-major", "Teres major", "Shoulder", 550, r"Teres major muscle"),
        ("subscapularis", "Subscapularis", "Shoulder", 700, r"Subscapularis muscle"),
        ("pectoralis-major", "Pectoralis major", "Chest", 1500,
         r"(?:Clavicular head of pectoralis major muscle|Sternocostal head of pectoralis major muscle|\(Abdominal part of pectoralis major muscle\))"),
        ("pectoralis-minor", "Pectoralis minor", "Chest", 450, r"Pectoralis minor muscle"),
        ("coracobrachialis", "Coracobrachialis", "Upper arm", 450, r"Coracobrachialis muscle"),
        ("trapezius", "Trapezius", "Upper back and neck", 1700,
         r"(?:Ascending|Descending|Transverse) part of trapezius muscle"),
        ("latissimus-dorsi", "Latissimus dorsi", "Back", 1300, r"Latissimus dorsi muscle"),
        ("rhomboid-major", "Rhomboid major", "Upper back", 500, r"Rhomboid major muscle"),
        ("rhomboid-minor", "Rhomboid minor", "Upper back", 350, r"Rhomboid minor muscle"),
        ("levator-scapulae", "Levator scapulae", "Neck", 600, r"Levator scapulae"),
        ("serratus-anterior", "Serratus anterior", "Chest wall", 900, r"Serratus anterior muscle"),
        ("sternocleidomastoid", "Sternocleidomastoid", "Neck", 900, r"Sternocleidomastoid muscle"),
        ("biceps-brachii", "Biceps brachii", "Upper arm", 1100,
         r"(?:Long head of biceps brachii|Short head of biceps brachii)"),
        ("brachialis", "Brachialis", "Upper arm", 800, r"Brachialis muscle"),
        ("triceps-brachii", "Triceps brachii", "Upper arm", 1300,
         r"(?:Lateral|Long|Medial) head of triceps brachii"),
        ("brachioradialis", "Brachioradialis", "Forearm", 900, r"Brachioradialis muscle"),
        ("pronator-teres", "Pronator teres", "Forearm", 700,
         r"(?:Deep|Superficial) head of pronator teres"),
        ("pronator-quadratus", "Pronator quadratus", "Forearm", 400, r"Pronator quadratus"),
        ("supinator", "Supinator", "Forearm", 700, r"Supinator"),
        ("rectus-abdominis", "Rectus abdominis", "Abdomen", 1100, r"Rectus abdominis muscle"),
        ("external-oblique", "External abdominal oblique", "Abdomen", 1100, r"External abdominal oblique muscle"),
        ("psoas-major", "Psoas major", "Hip and lower back", 800, r"Psoas major"),
        ("iliacus", "Iliacus", "Hip", 700, r"Iliacus muscle"),
        ("gluteus-maximus", "Gluteus maximus", "Hip", 900, r"Gluteus maximus muscle"),
        ("gluteus-medius", "Gluteus medius", "Hip", 800, r"Gluteus medius muscle"),
        ("rectus-femoris", "Rectus femoris", "Thigh", 1000, r"Rectus femoris muscle"),
        ("vastus-lateralis", "Vastus lateralis", "Thigh", 1000, r"Vastus lateralis muscle"),
        ("vastus-medialis", "Vastus medialis", "Thigh", 900, r"Vastus medialis muscle"),
        ("vastus-intermedius", "Vastus intermedius", "Thigh", 900, r"Vastus intermedius muscle"),
        ("biceps-femoris", "Biceps femoris", "Thigh", 1200,
         r"(?:Long|Short) head of biceps femoris"),
        ("semitendinosus", "Semitendinosus", "Thigh", 800, r"Semitendinosus muscle"),
        ("semimembranosus", "Semimembranosus", "Thigh", 1100, r"Semimembranosus muscle"),
        ("sartorius", "Sartorius", "Thigh", 900, r"Sartorius muscle"),
        ("tensor-fasciae-latae", "Tensor fasciae latae", "Hip", 500, r"Tensor fasciae latae"),
        ("gastrocnemius", "Gastrocnemius", "Lower leg", 1300,
         r"(?:Lateral|Medial) head of gastrocnemius"),
        ("soleus", "Soleus", "Lower leg", 1000, r"Soleus muscle"),
        ("tibialis-anterior", "Tibialis anterior", "Lower leg", 800, r"Tibialis anterior muscle"),
    ]
    for base, name, region, target, pattern in muscle_specs:
        for side in ("right", "left"):
            add(
                f"muscle_{base}_{side}",
                "muscle",
                f"{name} ({side})",
                region,
                side,
                target,
                pattern + re.escape(SIDE_SUFFIX[side]) + "$",
                muscle_col,
            )

    # -------------------------- Ligaments / tendons --------------------------
    ligament_specs = [
        ("acl", "Anterior cruciate ligament", "Knee", 900, r"Anterior cruciate ligament"),
        ("pcl", "Posterior cruciate ligament", "Knee", 700, r"Posterior cruciate ligament"),
        ("tibial-collateral", "Tibial collateral ligament", "Knee", 300,
         r"(?:Superficial|Deep) part of tibial collateral ligament"),
        ("fibular-collateral", "Fibular collateral ligament", "Knee", 200, r"Fibular collateral ligament"),
        ("iliofemoral", "Iliofemoral ligament", "Hip", 300,
         r"(?:Descending|Transverse) part of iliofemoral ligament"),
        ("annular-radius", "Annular ligament of radius", "Elbow", 300, r"Annular ligament of radius"),
        ("glenohumeral", "Glenohumeral ligaments", "Shoulder", 500,
         r"(?:(?:Inferior|Middle|Superior) glenohumeral ligament|Articular capsule of glenohumeral joint)"),
    ]
    for base, name, region, target, pattern in ligament_specs:
        for side in ("right", "left"):
            add(
                f"ligament_{base}_{side}",
                "ligament",
                f"{name} ({side})",
                region,
                side,
                target,
                pattern + re.escape(SIDE_SUFFIX[side]) + "$",
                joint_col,
            )
    for side in ("right", "left"):
        add(
            f"tendon_calcaneal_{side}",
            "tendon",
            f"Calcaneal tendon ({side})",
            "Ankle",
            side,
            1300,
            r"Calcaneal tendon" + re.escape(SIDE_SUFFIX[side]) + "$",
            muscle_col,
        )

    # ------------------------------- Skin -------------------------------
    # The source atlas stores the external surface as many named region patches.
    # They are grouped into articulated body segments so the external-body mode
    # moves with the rig instead of staying as one rigid shell.
    add("skin_torso_head", "skin", "Body surface — head, neck & trunk", "Head, neck and trunk", "center", 9500, "__SKIN__", "9: Regions of human body")
    skin_segments = [
        ("upper_arm", "Upper arm", 1150, 1400),
        ("forearm", "Forearm", 1250, 1500),
        ("hand", "Hand", 1550, 1750),
        ("thigh", "Thigh", 1650, 1950),
        ("lower_leg", "Lower leg", 1550, 1850),
        ("foot", "Foot", 1350, 1500),
    ]
    for base, label, target, _unused in skin_segments:
        for side in ("right", "left"):
            add(
                f"skin_{base}_{side}",
                "skin",
                f"Body surface — {label.lower()} ({side})",
                label,
                side,
                target,
                "__SKIN__",
                "9: Regions of human body",
            )

    return specs


def classify_skin_patch(name: str) -> str:
    """Group a Z-Anatomy body-surface patch into an articulated skin segment."""
    side = "left" if name.endswith(".l") else "right" if name.endswith(".r") else "center"
    low = re.sub(r"\.[lr]$", "", name).lower()

    def has(*words: str) -> bool:
        return any(word in low for word in words)

    if side != "center":
        if has("foot", "toe", "hallucial", "heel", "sole", "metatarsal"):
            return f"skin_foot_{side}"
        if has("digit", "hand", "palm", "wrist", "radial foveola"):
            return f"skin_hand_{side}"
        if has("forearm", "elbow", "cubital fossa"):
            return f"skin_forearm_{side}"
        if has("region of arm", "deltoid region", "bicipital groove"):
            return f"skin_upper_arm_{side}"
        if has("region of leg", "knee", "popliteal", "ankle", "malleolus", "retromalleolar"):
            return f"skin_lower_leg_{side}"
        if has("thigh", "femoral triangle"):
            return f"skin_thigh_{side}"
    return "skin_torso_head"


def main() -> None:
    source_path, output_glb, output_manifest = parse_args()
    bpy.ops.wm.open_mainfile(filepath=source_path)
    print("Source opened; indexing meshes...", flush=True)

    specs = build_specs()
    all_meshes = [obj for obj in bpy.data.objects if obj.type == "MESH" and len(obj.data.polygons) > 0]
    by_collection: dict[str, list[bpy.types.Object]] = {}
    for obj in all_meshes:
        for collection in obj.users_collection:
            by_collection.setdefault(collection.name, []).append(obj)

    skin_objects = [
        obj
        for obj in by_collection.get("9: Regions of human body", [])
        if any(mat and mat.name.startswith("Skin") for mat in obj.data.materials)
    ]
    skin_buckets: dict[str, list[bpy.types.Object]] = {}
    for obj in skin_objects:
        skin_buckets.setdefault(classify_skin_patch(obj.name), []).append(obj)
    print(
        f"Indexed {len(all_meshes)} source meshes; {len(skin_objects)} skin patches across {len(skin_buckets)} segments.",
        flush=True,
    )

    selected: dict[str, list[bpy.types.Object]] = {}
    used_names: set[str] = set()
    missing: list[str] = []
    for spec in specs:
        if spec["pattern"] == "__SKIN__":
            matches = [
                obj for obj in skin_buckets.get(spec["id"], []) if obj.name not in used_names
            ]
        else:
            regex = re.compile(rf"^(?:{spec['pattern']})$")
            matches = [
                obj
                for obj in by_collection.get(spec["collection"], [])
                if obj.name not in used_names and regex.match(obj.name)
            ]
        if not matches:
            missing.append(spec["id"])
            continue
        for obj in matches:
            used_names.add(obj.name)
        selected[spec["id"]] = matches
    print(
        f"Matched {len(selected)}/{len(specs)} structures ({len(used_names)} source meshes); missing: {missing}",
        flush=True,
    )

    source_objects: dict[str, bpy.types.Object] = {}
    for group in selected.values():
        for obj in group:
            source_objects[obj.name] = obj

    # Build clean evaluated copies in a dedicated collection linked to the current scene.
    # Unrelated scene objects stay untouched and are never exported.
    print("Baking evaluated source meshes...", flush=True)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    export_collection = bpy.data.collections.new("AnatomyExport")
    bpy.context.scene.collection.children.link(export_collection)
    source_to_copy: dict[bpy.types.Object, bpy.types.Object] = {}
    for index, obj in enumerate(source_objects.values()):
        evaluated = obj.evaluated_get(depsgraph)
        mesh_copy = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=False, depsgraph=depsgraph)
        copy = bpy.data.objects.new(f"src_{index:04d}", mesh_copy)
        copy.matrix_world = obj.matrix_world.copy()
        export_collection.objects.link(copy)
        source_to_copy[obj] = copy
        if index % 100 == 0:
            print(f"  baked {index}/{len(source_objects)}", flush=True)

    # Hide all original collections from the view layer so they cannot be selected.
    for child in bpy.context.scene.collection.children:
        if child != export_collection:
            child.hide_viewport = True
            child.hide_render = True
    bpy.context.view_layer.update()

    materials = {
        "bone": make_material("M_Bone", (0.84, 0.81, 0.72), 0.55),
        "muscle": make_material("M_Muscle", (0.56, 0.17, 0.16), 0.62),
        "skin": make_material("M_Skin", (0.79, 0.64, 0.54), 0.68),
        "ligament": make_material("M_Ligament", (0.78, 0.72, 0.58), 0.55),
        "tendon": make_material("M_Tendon", (0.82, 0.78, 0.66), 0.52),
    }

    def select_only(obj: bpy.types.Object) -> None:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

    built: list[dict] = []
    for spec in specs:
        group = selected.get(spec["id"])
        if not group:
            continue
        copies = [source_to_copy[obj] for obj in group]
        bpy.ops.object.select_all(action="DESELECT")
        for obj in copies:
            obj.hide_set(False)
            obj.select_set(True)
        active = copies[0]
        bpy.context.view_layer.objects.active = active
        if len(copies) > 1:
            bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = spec["id"]
        joined.data.name = spec["id"]

        select_only(joined)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        joined.data.materials.clear()
        joined.data.materials.append(materials[spec["type"]])
        for polygon in joined.data.polygons:
            polygon.material_index = 0

        before = len(joined.data.polygons)
        if before > spec["target"]:
            ratio = max(0.02, spec["target"] / before)
            modifier = joined.modifiers.new(name="Decimate", type="DECIMATE")
            modifier.decimate_type = "COLLAPSE"
            modifier.ratio = ratio
            modifier.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=modifier.name)

        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(48))
        except Exception:
            try:
                bpy.ops.object.shade_auto_smooth(angle=math.radians(48))
            except Exception:
                bpy.ops.object.shade_smooth()

        built.append(
            {
                "spec": spec,
                "objectName": joined.name,
                "sourceObjects": [obj.name for obj in group],
                "sourcePolygons": before,
            }
        )
        print(f"  {spec['id']}: {before} -> {len(joined.data.polygons)} polygons ({len(group)} source meshes)", flush=True)

    def built_object(item: dict) -> bpy.types.Object:
        return bpy.data.objects[item["objectName"]]

    # Center vertically (Blender Z-up) at mid-height.
    min_z = min((built_object(item).matrix_world @ Vector(corner)).z for item in built for corner in built_object(item).bound_box)
    max_z = max((built_object(item).matrix_world @ Vector(corner)).z for item in built for corner in built_object(item).bound_box)
    center_z = (min_z + max_z) / 2.0
    for item in built:
        obj = built_object(item)
        for vertex in obj.data.vertices:
            vertex.co.z -= center_z
        obj.data.update()

    # Final manifest with glTF-style bounds (x, y=up, z=front).
    structures_manifest = []
    total_triangles = 0
    for item in built:
        obj = built_object(item)
        spec = item["spec"]
        corners = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
        min_x = min(c.x for c in corners)
        max_x = max(c.x for c in corners)
        min_y = min(c.z for c in corners)  # Blender Z -> glTF Y
        max_y = max(c.z for c in corners)
        min_z2 = min(-c.y for c in corners)  # Blender -Y -> glTF Z
        max_z2 = max(-c.y for c in corners)
        triangles = len(obj.data.polygons)
        total_triangles += triangles
        structures_manifest.append(
            {
                "id": spec["id"],
                "type": spec["type"],
                "name": spec["name"],
                "region": spec["region"],
                "side": spec["side"],
                "triangles": triangles,
                "sourcePolygons": item["sourcePolygons"],
                "sourceObjects": item["sourceObjects"],
                "bbox": {
                    "min": [round(min_x, 4), round(min_y, 4), round(min_z2, 4)],
                    "max": [round(max_x, 4), round(max_y, 4), round(max_z2, 4)],
                },
            }
        )

    # Export only the curated meshes.
    print("Built objects:", [(item["objectName"], bpy.data.objects.get(item["objectName"]) is not None) for item in built], flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    for item in built:
        built_object(item).select_set(True)
    bpy.context.view_layer.objects.active = built_object(built[0])
    os.makedirs(os.path.dirname(output_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=output_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_extras=False,
        export_draco_mesh_compression_enable=False,
    )

    manifest = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "asset": os.path.basename(output_glb),
        "source": {
            "name": "Z-Anatomy human anatomy model (derived from BodyParts3D)",
            "repository": "https://github.com/Z-Anatomy/Models-of-human-anatomy",
            "zenodo": "https://zenodo.org/records/4953712",
            "bodyparts3d": "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
            "authors": "Kousaku Okubo (BodyParts3D); Gauthier Kervyn, Marcin Zielinski and contributors (Z-Anatomy)",
            "license": "CC BY-SA 4.0",
        },
        "modifications": "Grouped, decimated, re-materialed, centered, and exported to GLB for web display.",
        "coordinateSystem": {
            "up": "+Y",
            "front": "+Z",
            "units": "meters",
            "note": "Blender Z-up/-Y-front converted to glTF Y-up/+Z-front.",
        },
        "totalTriangles": total_triangles,
        "totalStructures": len(structures_manifest),
        "missingStructures": missing,
        "structures": structures_manifest,
    }
    os.makedirs(os.path.dirname(output_manifest), exist_ok=True)
    with open(output_manifest, "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=1)

    size_mb = os.path.getsize(output_glb) / (1024 * 1024)
    print(f"Wrote {output_glb} ({size_mb:.2f} MB, {total_triangles} triangles, {len(structures_manifest)} structures)", flush=True)


if __name__ == "__main__":
    main()


if __name__ == "__main__":
    main()
