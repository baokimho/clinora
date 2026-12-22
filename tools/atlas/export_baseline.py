"""Build and validate private Z-Anatomy 1.0 anatomical layer baselines."""

import argparse
import hashlib
import json
import sys
import tempfile
import time
import traceback
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_baseline import (
    PAIR_TOLERANCE, POSITION_TOLERANCE, TRANSFORM_TOLERANCE, bounds,
    compare_landmark_layers, inspect_glb, points, read_reference_layer, require, validate_reimport,
)


SOURCE_VERSION = "Z-Anatomy 1.0"
SOURCE_DIGEST = "663dc1e7237c1781daa9e12bb29b0642e0b0496391cc946664f4cb52578f2732"
SURFACE_LAYERS = ("body-surface", "skeletal-system")
MUSCULAR_LAYERS = ("muscular-system", "muscular-insertions")
SYSTEM_LAYERS = ("cardiovascular-system", "nervous-system", "visceral-systems")
COLLECTIONS = {
    "body-surface": "7:Regions of human body", "skeletal-system": "1:Skeletal system",
    "muscular-system": "3:Muscular system", "muscular-insertions": "2:Muscular insertions",
    "cardiovascular-system": "4:Cardiovascular system", "nervous-system": "5:Nervous system",
    "visceral-systems": "6:Visceral systems",
}
REFERENCES = {
    "body-surface": [252, 128, 282684], "skeletal-system": [437, 253, 586989],
    "muscular-system": [447, 232, 3720426], "muscular-insertions": [441, 221, 42520],
    "cardiovascular-system": [469, 285, 1239586], "nervous-system": [129, 73, 532315],
    "visceral-systems": [87, 83, 364255],
}
COMPONENTS = {
    "body-surface": "Body regions, skin and accessories",
    "skeletal-system": "Bone, cartilage, ligaments and teeth",
    "muscular-system": "Muscles and anatomical objects shared with other source collections",
    "muscular-insertions": "Muscle attachments on source skeletal structures",
    "cardiovascular-system": "Vascular meshes, source vessel splines and heart geometry",
    "nervous-system": "Nervous-system meshes and source nerve splines",
    "visceral-systems": "Source visceral organs and associated geometry",
}
SIDES = {"left": "l", "right": "r"}
LANDMARKS = {
    "body-surface": {
        "head": ["Frontal region.l", "Frontal region.r"], "pelvis": ["Hip region.l", "Hip region.r"],
        **{f"{side}-{key}": [f"{name}.{suffix}"] for side, suffix in SIDES.items()
           for key, name in {"shoulder": "Deltoid region", "hand": "Palm",
                             "knee": "Anterior region of knee", "foot": "Heel region"}.items()},
    },
    "skeletal-system": {
        "head": ["Frontal bone"], "pelvis": ["Sacrum"],
        "left-shoulder": ["Scapula.r.029"], "right-shoulder": ["Scapula.r"],
        "left-hand": ["3d metacarpal bone.r.002"], "right-hand": ["3d metacarpal bone.r"],
        **{f"{side}-{key}": [f"{name}.{suffix}"] for side, suffix in SIDES.items()
           for key, name in {"knee": "Patella", "foot": "Calcaneus"}.items()},
    },
    "muscular-system": {
        region: [name] for region, name in {
            "head": "Temporalis muscle.l", "neck": "Sternocleidomastoid muscle.l",
            "left-shoulder": "Acromial part of deltoid muscle.l",
            "upper-arm": "Long head of biceps brachii muscle.l",
            "forearm": "Brachioradialis muscle.l", "left-hand": "Opponens pollicis muscle.l",
            "chest": "Clavicular head of pectoralis major muscle.l", "back": "Latissimus dorsi muscle.l",
            "pelvis": "Gluteus maximus muscle.l", "thigh": "Rectus femoris muscle.l",
            "left-knee": "Vastus medialis muscle.l", "lower-leg": "Tibialis anterior muscle.l",
            "left-foot": "Abductor hallucis.l",
        }.items()
    },
    "muscular-insertions": {
        region: [name] for region, name in {
            "neck": "Sternocleidomastoid muscle-Clavicular insertion.l",
            "left-shoulder": "Acromial head of deltoid muscle-Scapular insertion.l",
            "upper-arm": "Deltoid muscle-Humeral insertion.l",
            "forearm": "Biceps brachii muscle-Radial insertion.l",
            "chest": "Pectoralis major muscle-Clavicular insertion.l", "back": "Latissimus dorsi-Iliac insertion.l",
            "pelvis": "Gluteus maximus muscle-Iliac insertion.l", "thigh": "Gluteus maximus ending on gluteal surface.l",
            "left-knee": "Origin of vastus medialis.l", "lower-leg": "Tibialis anterior on lateral surface of tibia.l",
            "left-foot": "Abductor hallucis on proximal phalanx of 1st finger.l",
        }.items()
    },
    "cardiovascular-system": {
        "head": ["Middle cerebral artery.l"], "neck": ["Internal carotid artery.l"],
        "upper-arm": ["Brachial artery.l"], "forearm": ["Radial artery.l"],
        "chest": ["Heart"], "thigh": ["Femoral artery.l"], "lower-leg": ["Anterior tibial artery.l"],
        "left-foot": ["Medial plantar artery.l"],
    },
    "nervous-system": {
        "head": ["Cerebellum.l.001"], "neck": ["Superior trunk of brachial plexus.r"],
        "right-shoulder": ["Suprascapular nerve.r"], "upper-arm": ["Radial nerve.r"],
        "forearm": ["Deep branch of radial nerve.r"], "right-hand": ["Dorsal digital branches of ulnar nerve.r"],
        "chest": ["Lateral pectoral nerve.r"], "pelvis": ["Lumbal plexus.r"],
        "lower-leg": ["Lumbal plexus.r.001"],
    },
    "visceral-systems": {
        "chest": ["Superior lobe of left lung"], "abdomen": ["Kidney.l", "Stomach.001"],
        "pelvis": ["Urinary bladder"],
    },
}
EXPORT_OPTIONS = {
    "export_format": "GLB", "use_selection": False, "use_active_scene": True,
    "export_yup": True, "export_normals": True, "export_materials": "EXPORT",
    "export_apply": False, "export_animations": False, "export_extras": False,
    "export_cameras": False, "export_lights": False,
    "export_draco_mesh_compression_enable": False, "export_meshopt_compression_enable": False,
}


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def inventory(collection, parents=()):
    path = (*parents, collection.name)
    yield collection, path
    for child in collection.children:
        yield from inventory(child, path)


def mesh_stats(mesh):
    return {"vertices": len(mesh.vertices), "polygons": len(mesh.polygons),
            "triangles": len(mesh.loop_triangles)}


def object_pointers(owner):
    for prop in owner.bl_rna.properties:
        if prop.type == "POINTER" and isinstance(value := getattr(owner, prop.identifier), bpy.types.Object):
            yield prop.identifier, value


def dependencies(obj, *, include_parent=True):
    return ({obj.parent} if include_parent and obj.parent else set()) | {
        target for owner in [*obj.modifiers, *obj.constraints]
        for _, target in object_pointers(owner)
    }


def copy_for_evaluation(scene, objects):
    closure = set(objects)
    pending = list(objects)
    while pending:
        for dependency in dependencies(pending.pop(), include_parent=False) - closure:
            closure.add(dependency)
            pending.append(dependency)

    copies = {}
    for obj in sorted(closure, key=lambda obj: obj.name):
        clone = obj.copy()
        scene.collection.objects.link(clone)
        clone.driver_remove("hide_viewport")
        clone.hide_viewport = False
        clone.hide_set(False, view_layer=scene.view_layers[0])
        copies[obj] = clone
    for obj, clone in copies.items():
        if obj.parent:
            # Bake the saved parented pose, including hidden teeth and muscle attachments.
            clone.parent = None
            clone.matrix_world = obj.matrix_world.copy()
        for modifier in clone.modifiers:
            # The baseline includes the materialized render switches at authored preview subdivision levels.
            modifier.show_viewport = modifier.show_render
        for owner in [*clone.modifiers, *clone.constraints]:
            for slot, target in object_pointers(owner):
                setattr(owner, slot, copies[target])
    return copies


def file_record(path):
    size = path.stat().st_size
    return {"file": path.name, "bytes": size, "MiB": size / (1024 * 1024), "sha256": digest(path)}


def object_record(obj, paths, groups):
    slots = [slot.material.name if slot.material else None for slot in obj.material_slots]
    curve = {}
    if obj.type == "CURVE":
        data = obj.data
        splines = []
        for spline in data.splines:
            controls = spline.bezier_points if spline.type == "BEZIER" else spline.points
            radii = [p.radius for p in controls]
            splines.append({"type": spline.type, "control_points": len(controls),
                            "radius_range": [min(radii), max(radii)] if radii else None,
                            "cyclic": spline.use_cyclic_u})
        curve = {"source_curve": data.name, "bevel_depth_m": data.bevel_depth,
                 "bevel_resolution": data.bevel_resolution, "resolution_u": data.resolution_u,
                 "bevel_mode": data.bevel_mode, "cap_ends": data.use_fill_caps, "splines": splines,
                 "taper_object": data.taper_object.name if data.taper_object else None,
                 "bevel_object": data.bevel_object.name if data.bevel_object else None}
    return {
        "source_name": obj.name, "type": obj.type, "collection_paths": paths[obj],
        "source_root_collections": groups[obj], "source_mesh": obj.data.name if obj.type == "MESH" else None,
        "source_mesh_users": obj.data.users if obj.type == "MESH" else None, "materials": slots,
        **({"curve": curve} if curve else {}),
        "parent": obj.parent.name if obj.parent else None, "world_matrix": [list(row) for row in obj.matrix_world],
        "local_scale": list(obj.scale), "world_determinant": obj.matrix_world.to_3x3().determinant(),
        "hide_viewport": obj.hide_viewport, "hide_render": obj.hide_render, "hide_local": obj.hide_get(),
        "source_view_layer_visible": obj.visible_get(),
        "shape_keys": bool(obj.data.shape_keys) if obj.type == "MESH" else False,
        "constraints": [constraint.type for constraint in obj.constraints],
        "visibility_drivers": [driver.data_path for driver in obj.animation_data.drivers
                               if driver.data_path in {"hide_viewport", "hide_render"}]
                              if obj.animation_data else [],
        "modifiers": [{"name": mod.name, "type": mod.type, "viewport": mod.show_viewport,
                       "render": mod.show_render,
                       "object_dependencies": {key: target.name for key, target in object_pointers(mod)},
                       **({"preview_levels": mod.levels, "render_levels": mod.render_levels}
                          if mod.type == "SUBSURF" else {}),
                       **({"thickness": mod.thickness, "offset": mod.offset}
                          if mod.type == "SOLIDIFY" else {}),
                       **({"operation": mod.operation, "solver": mod.solver, "operand_type": mod.operand_type}
                          if mod.type == "BOOLEAN" else {}),
                       **({"node_group": mod.node_group.name,
                           "nodes": sorted(node.bl_idname for node in mod.node_group.nodes)}
                          if mod.type == "NODES" and mod.node_group else {})}
                      for mod in obj.modifiers],
    }


def material_counts(mesh):
    return Counter(mesh.materials[tri.material_index].name if tri.material_index < len(mesh.materials)
                   and mesh.materials[tri.material_index] else None for tri in mesh.loop_triangles)


def glb_material(source, materials, conversions):
    if source is None:
        return None
    if source.name not in materials:
        material = bpy.data.materials.new(f"Atlas {source.name}")
        material.use_nodes = True
        material.diffuse_color = source.diffuse_color
        shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
        source_nodes = list(source.node_tree.nodes) if source.node_tree else []
        original = next((node for node in source_nodes if node.type == "BSDF_PRINCIPLED"), None)
        shader.inputs["Base Color"].default_value = source.diffuse_color
        values = {}
        if original:
            for name in ("Base Color", "Metallic", "Roughness", "Alpha", "IOR",
                         "Transmission Weight"):
                slot = original.inputs.get(name)
                if slot and not slot.is_linked:
                    shader.inputs[name].default_value = slot.default_value
                    values[name] = (list(slot.default_value) if name == "Base Color" else slot.default_value)
        materials[source.name] = material
        conversions[source.name] = {
            "export_material": material.name, "source_node_types": sorted(node.type for node in source_nodes),
            "copied_unlinked_principled_values": values,
            "limits": "Fresh glTF-compatible PBR material. Linked/procedural effects and Blender-only shader nodes omitted.",
        }
    return materials[source.name]


def evaluate_layer(layer, objects, source_records, source_scene, report, materials, conversions):
    evaluation = bpy.data.scenes.new(f"Atlas evaluation {layer}")
    evaluation.unit_settings.system = "METRIC"
    evaluation.unit_settings.scale_length = 1
    copies = copy_for_evaluation(evaluation, objects)
    evaluation.frame_set(source_scene.frame_current)
    bpy.context.window.scene = evaluation
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()

    export = bpy.data.scenes.new(f"Atlas baseline {layer}")
    export.unit_settings.system = "METRIC"
    export.unit_settings.scale_length = 1
    expected, cache = {}, {}
    used_meshes = set()
    report["records"] = records = []
    dependency_users = defaultdict(list)
    for obj in copies:
        for target in dependencies(obj, include_parent=False):
            dependency_users[target].append(obj.name)
    report["evaluation_only"] = [{
        "source": obj.name, "type": obj.type,
        "required_by": sorted(dependency_users[obj]),
        "status": "excluded from GLB; evaluation dependency",
    } for obj in sorted(copies.keys() - set(objects), key=lambda obj: obj.name)]
    parents = defaultdict(list)
    for obj in objects:
        if obj.parent and obj.parent not in objects:
            parents[obj.parent.name].append(obj.name)
    report["baked_parent_references"] = dict(sorted(parents.items()))

    for obj in objects:
        record = source_records[obj].copy()
        records.append(record)
        if obj.type not in {"MESH", "CURVE"}:
            if layer == "muscular-insertions" and obj.type == "CAMERA":
                record.update(status="excluded", reason="Source camera, not anatomical geometry")
            elif layer == "cardiovascular-system" and obj.type == "EMPTY" and obj.instance_type == "NONE":
                record.update(status="excluded", reason="Non-instancing source empty without surface geometry")
            else:
                record.update(status="unresolved", reason="Non-mesh member requires explicit review")
            continue
        if obj.type == "MESH":
            record["base"] = mesh_stats(obj.data)
            record["base_zero_area_polygons"] = sum(poly.area == 0 for poly in obj.data.polygons)
            used_meshes.add(obj.data)
        try:
            clone = copies[obj]
            evaluated = clone.evaluated_get(graph)
            matrix = evaluated.matrix_world.copy()
            require(np.max(abs(np.asarray(matrix) - np.asarray(obj.matrix_world))) <= TRANSFORM_TOLERANCE,
                    "Temporary graph changed source world transform")
            require(abs(matrix.to_3x3().determinant()) > 1e-12, "Singular world transform")
            require(not clone.instance_collection, "Collection instance needs explicit review")
            if obj.type == "CURVE":
                require(not (clone.data.bevel_object or clone.data.taper_object),
                        "Curve bevel/taper dependency requires explicit evaluation")
            allowed = {"SOLIDIFY", "MIRROR", "SUBSURF", "BOOLEAN"}
            if layer == "nervous-system" and obj.name == "Optic chiasm.l.001":
                allowed.add("NODES")  # Inspected Auto Smooth group has no object/collection dependencies.
            require(all(mod.type in allowed and
                        (mod.type != "BOOLEAN" or (mod.operand_type == "OBJECT" and mod.object))
                        for mod in clone.modifiers if mod.show_viewport), "Unsupported modifier dependency")
            key = (obj.data, tuple(record["materials"]))
            reusable = (obj.type == "MESH" and not any(mod.show_viewport for mod in clone.modifiers)
                        and obj.data.shape_keys is None)
            mesh = cache.get(key) if reusable else None
            if mesh is None:
                mesh = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=graph)
                mesh.name = f"Atlas {layer} {obj.name}"
                for i, slot in enumerate(evaluated.material_slots):
                    if i < len(mesh.materials):
                        mesh.materials[i] = glb_material(slot.material, materials, conversions)
                if reusable:
                    cache[key] = mesh
            record["evaluated"] = mesh_stats(mesh)
            if obj.type == "CURVE" and len(mesh.vertices):
                record["curve"]["evaluated_world_bounds_m"] = bounds(points(mesh, matrix))
            if obj.name == "BezierCurve.132" and obj.type == "CURVE" and not len(mesh.loop_triangles):
                record.update(status="excluded", reason="Unlabelled surface-free source path; anatomical role unverified")
                bpy.data.meshes.remove(mesh)
                continue
            if obj.type == "MESH" and not len(mesh.loop_triangles) and not record["base"]["triangles"]:
                record.update(status="excluded", reason="Empty source and evaluated mesh")
                continue
            require(len(mesh.loop_triangles), "Source produced no evaluated surface geometry")
            name = "atlas_" + hashlib.sha256(obj.name.encode("utf-8")).hexdigest()[:24]
            require(name not in expected, "Duplicate technical node name")
            node = bpy.data.objects.new(name, mesh)
            require(node.name == name, "Technical node name collided with existing Blender data")
            export.collection.objects.link(node)
            node.matrix_world = matrix
            record.update(status="included", node=name,
                          evaluated_zero_area_polygons=sum(poly.area == 0 for poly in mesh.polygons),
                          evaluated_material_triangles=[{"material": mat, "triangles": n}
                                                        for mat, n in material_counts(mesh).items()])
            expected[name] = {"mesh": mesh, "matrix": matrix, "materials": material_counts(mesh),
                              "source_name": obj.name, "curve_derived": obj.type == "CURVE"}
            if obj.parent:
                parent_pose = obj.parent.matrix_world @ obj.matrix_parent_inverse @ obj.matrix_basis
                record["parent_recomposition_delta"] = float(np.max(abs(
                    np.asarray(parent_pose) - np.asarray(obj.matrix_world)
                )))
        except (RuntimeError, ValueError) as error:
            record.update(status="unresolved", reason=str(error))

    # Check active Boolean operands independently before removing the evaluation scene.
    report["boolean_checks"] = []
    for obj in objects:
        for mod in copies[obj].modifiers:
            if mod.type != "BOOLEAN" or not mod.show_viewport or not mod.object:
                continue
            evaluated = copies[obj].evaluated_get(graph)
            operand = mod.object.evaluated_get(graph)
            evaluation_count = len(evaluated.data.loop_triangles)
            cut_points = points(evaluated.data, evaluated.matrix_world)
            operand_points = points(operand.data, operand.matrix_world)
            mod.show_viewport = False
            bpy.context.view_layer.update()
            uncut = copies[obj].evaluated_get(graph)
            uncut_count = len(uncut.data.loop_triangles)
            uncut_points = points(uncut.data, uncut.matrix_world)
            mod.show_viewport = True
            bpy.context.view_layer.update()
            report["boolean_checks"].append({"object": obj.name, "operand": obj.modifiers[mod.name].object.name,
                                              "evaluated_triangles": evaluation_count,
                                              "triangles_without_boolean": uncut_count,
                                              "same_ordered_world_vertices": np.array_equal(cut_points, uncut_points),
                                              "operand_world_bounds_m": bounds(operand_points),
                                              "uncut_object_world_bounds_m": bounds(uncut_points)})

    bpy.context.window.scene = export
    for clone in copies.values():
        bpy.data.objects.remove(clone, do_unlink=True)
    bpy.data.scenes.remove(evaluation)
    report["summary"] = summary = {
        "member_objects": len(objects), "mesh_objects": sum(obj.type == "MESH" for obj in objects),
        "source_meshes": len(used_meshes), "negative_local_scale": sum(min(obj.scale) < 0 for obj in objects),
        "negative_world_determinant": sum(r["world_determinant"] < 0 for r in records),
        "statuses": dict(Counter(r["status"] for r in records)),
        "base": {key: sum(r.get("base", {}).get(key, 0) for r in records)
                 for key in ("vertices", "polygons", "triangles")},
        "evaluated": {key: sum(r.get("evaluated", {}).get(key, 0) for r in records)
                      for key in ("vertices", "polygons", "triangles")},
        "base_zero_area_polygons": sum(r.get("base_zero_area_polygons", 0) for r in records),
        "evaluated_zero_area_polygons": sum(r.get("evaluated_zero_area_polygons", 0) for r in records),
    }
    report["inspection_15_1_baseline"] = dict(zip(
        ["mesh_objects", "source_meshes", "base_triangles"], REFERENCES[layer]
    ))
    report["inspection_15_1_delta"] = dict(zip(
        ["mesh_objects", "source_meshes", "base_triangles"],
        [value - older for value, older in zip(
            [summary["mesh_objects"], summary["source_meshes"], summary["base"]["triangles"]], REFERENCES[layer]
        )],
    ))
    if layer in SYSTEM_LAYERS:
        curves = [r for r in records if "curve" in r]
        report["source_types"] = dict(Counter(r["type"] for r in records))
        report["curve_summary"] = {
            "count": len(curves), "evaluated": sum("evaluated" in r for r in curves),
            "exported": sum(r["status"] == "included" for r in curves),
            "triangles": sum(r["evaluated"]["triangles"] for r in curves if r["status"] == "included"),
        }
    return export, expected


def coverage(records, bindings, mapping, layer, asset):
    for record in records:
        name = record.get("node")
        if name is None:
            continue
        source_name = record["source_name"]
        ref = f"z-anatomy-1.0:{SOURCE_DIGEST}:{source_name}"
        laterality = {".l": "left", ".r": "right"}.get(source_name[-2:])
        entry = mapping.setdefault(ref, {
            "source_object": source_name, "source_mesh": record["source_mesh"],
            "source_collection_paths": record["collection_paths"], "layers": [],
            "anatomical_structure_id": None, "anatomical_identity_status": "unresolved",
            "laterality_hint": laterality, "laterality_basis": "unreviewed terminal source suffix" if laterality else None,
            "nodes": [],
        })
        entry["layers"].append(layer)
        if layer in SYSTEM_LAYERS:
            entry["source_object_type"] = record["type"]
            entry["source_parent"] = record["parent"]
            if "curve" in record:
                entry["source_curve"] = record["curve"]["source_curve"]
                entry["conversion"] = "Evaluated Blender curve surface to mesh"
        entry["nodes"].append({"layer": layer, "asset_revision": asset["sha256"],
                               "asset": asset["file"], "node_name": name, **bindings[name]})


def preview(directory, title, projections, horizontal=0, reverse=False, crop=None):
    """Orthographic technical point projections. Keep these separate from publication renders."""
    size = 720
    colors = [(0.06, 0.46, 0.70), (0.83, 0.34, 0.09), (0.15, 0.55, 0.18), (0.50, 0.20, 0.58),
              (0.75, 0.10, 0.13), (0.18, 0.25, 0.66), (0.50, 0.38, 0.14)]
    image = np.ones((size, size, 4), dtype=np.float32)
    x0, x1, z0, z1 = crop or (-0.91, 0.91, -0.035, 1.785)
    for coords, color in zip(projections, colors):
        x = coords[:, horizontal] * (-1 if reverse else 1)
        z = coords[:, 2]
        pixels = np.rint((x - x0) / (x1 - x0) * (size - 1)).astype(int)
        rows = np.rint((z - z0) / (z1 - z0) * (size - 1)).astype(int)
        mask = (pixels >= 0) & (pixels < size) & (rows >= 0) & (rows < size)
        image[rows[mask], pixels[mask], :3] = (
            image[rows[mask], pixels[mask], :3] * 0.18 + np.asarray(color) * 0.82
        )
    canvas = bpy.data.images.new(title, size, size, alpha=False)
    try:
        canvas.pixels.foreach_set(image.ravel())
        canvas.filepath_raw = str(directory / (title + ".png"))
        canvas.file_format = "PNG"
        canvas.save()
    finally:
        bpy.data.images.remove(canvas)
    return title + ".png"


def reference_files(directory):
    manifest = json.loads((directory / "asset-manifest.json").read_text(encoding="utf-8"))
    require(manifest["source_sha256"] == SOURCE_DIGEST and manifest["validation_status"] == "passed",
            "Reference baseline source or validation status differs")
    for file in manifest["files"]:
        current = file_record(directory / file["file"])
        require(current["sha256"] == file["sha256"] and current["bytes"] == file["bytes"],
                f"Reference checksum mismatch: {file['file']}")
    return [file_record(directory / "asset-manifest.json"), *manifest["files"]]


def validate_muscular_pairs(reference, validation, projections, mapping, report):
    old_validation = json.loads((reference / "validation-report.json").read_text(encoding="utf-8"))
    old_mapping = json.loads((reference / "selection-mapping.json").read_text(encoding="utf-8"))
    old_report = json.loads((reference / "export-report.json").read_text(encoding="utf-8"))
    landmarks = {layer: row["landmarks"] for layer, row in validation["layers"].items()}
    placements = mapping["source_objects"]
    overlaps = []
    for layer in SURFACE_LAYERS:
        path = reference / f"{layer}.glb"
        revision = digest(path)
        bindings = {}
        for ref, entry in old_mapping["source_objects"].items():
            for node in entry["nodes"]:
                if node["layer"] != layer:
                    continue
                bindings[entry["source_object"]] = node["node_name"]
                if ref in placements:
                    overlaps.append({"source_ref": ref, "source_object": entry["source_object"],
                                     "placements": [{**node, "asset": path.name, "asset_revision": revision},
                                                    *placements[ref]["nodes"]]})
        transform_records = {row["source_name"]: row["world_matrix"]
                             for row in old_report["inspect_layers"][layer]["records"]}
        landmarks[layer], projections[layer], poses = read_reference_layer(
            path, bindings, old_validation["layers"][layer]["landmarks"], transform_records
        )
        if layer == "skeletal-system":
            insertions = report["inspect_layers"]["muscular-insertions"]["records"]
            by_name = {r["source_name"]: r for r in insertions}
            attachment_points = {}
            parents = {}
            for key, rows in landmarks["muscular-insertions"].items():
                parent = by_name[rows[0]["source_object"]]["parent"]
                if parent in poses:
                    attachment_points[key] = rows
                    parents[key] = [{**poses[parent], "source_object": parent}]
            validation["attachment_to_bone_pivot_offsets"] = compare_landmark_layers(attachment_points, parents)
            validation["attachment_parent_objects"] = {key: rows[0]["source_object"] for key, rows in parents.items()}
    mapping["cross_layer_overlaps"] = overlaps
    report["cross_layer_visibility"] = (
        "Keep every placement in its asset. A future viewer should present one visible/pickable placement per "
        "overlapping source object when the geometry agrees, with independent layer ownership and lifetime."
    )
    pairs = [("body-surface", "muscular-system"), ("skeletal-system", "muscular-system"),
             MUSCULAR_LAYERS, ("skeletal-system", "muscular-insertions")]
    validation["relative_landmark_offsets"] = {
        f"{first} + {second}": compare_landmark_layers(landmarks[first], landmarks[second])
        for first, second in pairs
    }


def validate_system_pairs(references, validation, projections, mapping):
    landmarks = {layer: result["landmarks"] for layer, result in validation["layers"].items()}
    placements = defaultdict(list, {key: row["nodes"].copy() for key, row in mapping["source_objects"].items()})
    for directory, layers in zip(references, (SURFACE_LAYERS, MUSCULAR_LAYERS)):
        previous = json.loads((directory / "validation-report.json").read_bytes())
        previous_mapping = json.loads((directory / "selection-mapping.json").read_bytes())
        for layer in layers:
            path = directory / f"{layer}.glb"
            revision = digest(path)
            bindings = {}
            for ref, row in previous_mapping["source_objects"].items():
                for node in row["nodes"]:
                    if node["layer"] != layer:
                        continue
                    bindings[row["source_object"]] = node["node_name"]
                    placements[ref].append({**node, "asset": path.name, "asset_revision": revision})
            landmarks[layer], projections[layer], _ = read_reference_layer(
                path, bindings, previous["layers"][layer]["landmarks"], {}
            )
    mapping["cross_layer_overlaps"] = [
        {"source_ref": ref, "placements": nodes}
        for ref, nodes in sorted(placements.items()) if len({node["layer"] for node in nodes}) > 1
    ]
    validation["relative_landmark_offsets"] = {
        f"{a} + {b}": compare_landmark_layers(landmarks[a], landmarks[b])
        for a, b in combinations(landmarks, 2)
        if (a in SYSTEM_LAYERS or b in SYSTEM_LAYERS) and landmarks[a].keys() & landmarks[b].keys()
    }


def write_summary(path, report, task):
    lines = [f"# Task {task} baseline validation", "", f"**Status:** {report['status']}", "",
             f"- World-space vertex tolerance: {POSITION_TOLERANCE:g} m.",
             f"- Cross-layer landmark-offset tolerance: {PAIR_TOLERANCE:g} m.",
             "- Technical checks leave anatomical completeness and clinical labels unverified.", ""]
    for layer, result in report["layers"].items():
        lines += [f"## {layer}", "", f"- Status: {result['status']}."]
        if "error" in result:
            lines.append(f"- Failure: {result['error']}")
        if "selection_verified" in result:
            lines += [f"- Independent node selection: {result['selection_verified']} nodes.",
                      f"- Maximum matched mesh vertex distance: {result['max_vertex_distance_m']:.7g} m.",
                      f"- Matched oriented triangle samples: {result['oriented_samples']}."]
        lines.append("")
    if offsets := report.get("relative_landmark_offsets"):
        lines += ["## Relative landmark offsets", "", "| Landmark or layer pair | Max delta (m) |", "| --- | ---: |"]
        for key, row in offsets.items():
            delta = row["offset_delta_m"] if "offset_delta_m" in row else max(v["offset_delta_m"] for v in row.values())
            lines.append(f"| {key} | {delta:.7g} |")
    if previews := report.get("previews"):
        lines += ["", "## Local point-projection previews", "", *[f"- {p}" for p in previews]]
    if report.get("preview_error"):
        lines += ["", f"Preview limitation: {report['preview_error']}."]
    if report.get("error"):
        lines += ["", f"Run validation failure: {report['error']}."]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--working", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--layers", choices=("surface-skeleton", "muscular", "systems"), default="surface-skeleton")
    parser.add_argument("--reference-baseline", type=Path, help="Validated surface/skeleton baseline for muscular export")
    parser.add_argument("--reference-muscular", type=Path, help="Validated muscular baseline for systems export")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    require(bpy.app.background and bpy.app.version[:2] == (5, 3)
            and "--factory-startup" in sys.argv and "--disable-autoexec" in sys.argv,
            "Run Blender 5.3 in background with --factory-startup --disable-autoexec")
    root = Path(__file__).resolve().parents[2] / "Clinora-Assets"
    source = args.input.resolve(strict=True)
    working, output = args.working.resolve(), args.output.resolve()
    require(working.is_relative_to(root / "working") and output.is_relative_to(root / "exports"),
            "Working and output directories must stay under their ignored Clinora-Assets roots")
    require(not output.exists(), f"Output already exists: {output}. Choose a fresh output directory.")
    muscular = args.layers == "muscular"
    systems = args.layers == "systems"
    target_layers = SYSTEM_LAYERS if systems else MUSCULAR_LAYERS if muscular else SURFACE_LAYERS
    task = "15.2C" if systems else "15.2B" if muscular else "15.2A"
    require((muscular or systems) == (args.reference_baseline is not None),
            "Provide --reference-baseline for muscular and systems exports")
    require(systems == (args.reference_muscular is not None), "Provide --reference-muscular for systems export only")
    references = [p.resolve(strict=True) for p in (args.reference_baseline, args.reference_muscular) if p]
    for directory in references:
        require(directory.is_relative_to(root / "exports") and not output.is_relative_to(directory),
                "Use an independent output path outside the reference baseline")
    reference_before = {str(directory): reference_files(directory) for directory in references}
    before = digest(source)
    require(before == SOURCE_DIGEST, f"Unexpected original SHA-256: {before}")
    notice = source.with_name("Licence.txt")
    require(notice.is_file(), "Preserve the bundled Licence.txt next to the source")
    working.mkdir(parents=True, exist_ok=True)
    run_dir = Path(tempfile.mkdtemp(prefix="baseline-", dir=working))
    candidate = run_dir / "candidate"
    candidate.mkdir()
    print(f"ATLAS_RUN {run_dir}", flush=True)

    report = {"source_asset": SOURCE_VERSION, "source_file": source.name, "source_sha256_before": before,
              "blender": bpy.app.version_string, "tools_sha256": {
                  name: digest(Path(__file__).with_name(name))
                  for name in ("export_baseline.py", "validate_baseline.py")
              },
              "provenance": {"scope": "internal development and isolated testing only",
                             "notice": file_record(notice), "release_record": "https://zenodo.org/records/4953712",
                             "metadata_license": "CC BY 4.0", "bundled_base_notice": "BodyParts3D CC BY-SA 2.1 Japan",
                             "components": {layer: COMPONENTS[layer] for layer in target_layers},
                             "unresolved": "Per-object upstream authorship and redistribution rights for export layers and evaluation dependencies remain unverified."},
              "coordinate_frame": {"unit": "metre", "source_up": "+Z", "glb_up": "+Y",
                                   "glb_from_source": "[x, z, -y]", "handedness": "right-handed",
                                   "origin": "original scene origin", "scale": 1},
              "evaluation_policy": "Isolated copies; render visibility switches, authored viewport subdivision levels, no export optimizations",
              "export_options": EXPORT_OPTIONS, "inspect_layers": {}}
    validation = {"status": "failed", "layers": {}, "vertex_tolerance_m": POSITION_TOLERANCE,
                  "pair_tolerance_m": PAIR_TOLERANCE, "transform_component_tolerance": TRANSFORM_TOLERANCE}
    mapping = {"mapping_version": 2, "source_asset": SOURCE_VERSION, "source_sha256": before,
               "anatomical_structure_nodes": {}, "source_objects": {}}
    projections = {}
    try:
        require(bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False) == {"FINISHED"},
                "Could not load the original blend or disable embedded scripts")
        original = bpy.data.scenes["Scene"]
        bpy.context.window.scene = original
        require(original.unit_settings.system == "METRIC" and original.unit_settings.scale_length == 1,
                "Unexpected source unit convention")
        paths, groups, layer_objects = defaultdict(list), defaultdict(set), defaultdict(set)
        collection_records = defaultdict(list)
        for collection, path in inventory(original.collection):
            if len(path) < 2:
                continue
            for obj in collection.objects:
                paths[obj].append(path)
                groups[obj].add(path[1])
            for layer, expected_root in COLLECTIONS.items():
                if path[1] == expected_root:
                    layer_objects[layer].update(collection.objects)
                    collection_records[layer].append({"path": path, "object_count": len(collection.objects),
                                                      "hide_viewport": collection.hide_viewport,
                                                      "hide_render": collection.hide_render})
        groups = {obj: sorted(names) for obj, names in groups.items()}
        selected = set().union(*(layer_objects[layer] for layer in target_layers))
        source_records = {obj: object_record(obj, paths, groups) for obj in selected}
        layer_by_root = {root: layer for layer, root in COLLECTIONS.items()}
        geometry_layers = defaultdict(set)
        for layer, members in layer_objects.items():
            for obj in members:
                if obj.type == "MESH":
                    geometry_layers[obj.data.name].add(layer)
        report["shared_source_mesh_datablocks"] = {
            name: sorted(layers) for name, layers in sorted(geometry_layers.items()) if len(layers) > 1
        }
        report["shared_source_objects"] = {
            obj.name: [layer_by_root[group] for group in groups[obj] if group in layer_by_root]
            for obj in selected if len(layer_by_root.keys() & set(groups[obj])) > 1
        }
        report["source_scene"] = original.name
        report["source_view_layer"] = bpy.context.view_layer.name
        report["frame"] = original.frame_current
        report["original_excluded_outside_target_collections"] = sorted(
            obj.name for obj in bpy.data.objects if obj not in source_records
        )
        materials, conversions = {}, {}
        report["material_conversion"] = conversions
        for layer in target_layers:
            collection = COLLECTIONS[layer]
            layer_report = {"root_collection": collection, "collections": collection_records[layer]}
            report["inspect_layers"][layer] = layer_report
            result = validation["layers"][layer] = {"status": "failed"}
            export_scene, expected = None, {}
            try:
                require(collection in original.collection.children and layer_objects[layer], "Missing target collection")
                bpy.context.window.scene = original
                print(f"ATLAS_EVALUATE {layer}", flush=True)
                export_scene, expected = evaluate_layer(
                    layer, sorted(layer_objects[layer], key=lambda obj: obj.name), source_records,
                    original, layer_report, materials, conversions
                )
                write_json(candidate / "export-report.json", report)
                require(expected, "No anatomy could be evaluated for export")
                require(not layer_report["summary"]["statuses"].get("unresolved"), "Unresolved source anatomy")
                path = candidate / f"{layer}.glb"
                print(f"ATLAS_EXPORT {layer} {len(expected)} evaluated nodes", flush=True)
                start = time.perf_counter()
                require(bpy.ops.export_scene.gltf(filepath=str(path), **EXPORT_OPTIONS) == {"FINISHED"},
                        "GLB exporter did not finish")
                layer_report["output"] = {**file_record(path), "export_seconds": time.perf_counter() - start}
                bindings, counts = inspect_glb(path, expected)
                layer_report["glb"] = counts
                layer_report["runtime_external_resources"] = []
                coverage(layer_report["records"], bindings, mapping["source_objects"], layer, layer_report["output"])
                # Free the technical names for the clean reimport, but retain the detached meshes for comparison.
                for node in list(export_scene.objects):
                    bpy.data.objects.remove(node, do_unlink=True)
                per_node, landmarks, coords = validate_reimport(path, expected, LANDMARKS[layer])
                projections[layer] = coords
                result.update(status="passed", nodes=per_node, landmarks=landmarks,
                              selection_verified=len(per_node), reimport_bounds_m=bounds(coords),
                              max_vertex_distance_m=max(row["max_vertex_distance_m"] for row in per_node.values()),
                              oriented_samples=sum(row["matched_oriented_triangles"] for row in per_node.values()))
                print(f"ATLAS_LAYER_OK {layer} {counts['nodes']} nodes", flush=True)
            except Exception as error:
                result["error"] = str(error)
                traceback.print_exc()
            finally:
                bpy.context.window.scene = original
                if export_scene:
                    meshes = {item["mesh"] for item in expected.values()}
                    for node in list(export_scene.objects):
                        bpy.data.objects.remove(node, do_unlink=True)
                    bpy.data.scenes.remove(export_scene)
                    for mesh in meshes:
                        if not mesh.users:
                            bpy.data.meshes.remove(mesh)
        require(all(r["status"] == "passed" for r in validation["layers"].values()), "One or more layers failed")
        if muscular:
            validate_muscular_pairs(references[0], validation, projections, mapping, report)
        elif systems:
            validate_system_pairs(references, validation, projections, mapping)
        else:
            surface, bones = (validation["layers"][layer]["landmarks"] for layer in SURFACE_LAYERS)
            validation["relative_landmark_offsets"] = compare_landmark_layers(surface, bones)
        if projections:
            previews = validation["previews"] = []
            try:
                if systems:
                    for layer in SYSTEM_LAYERS:
                        coords = projections[layer]
                        previews += [preview(run_dir, f"{layer}-front", [coords]),
                                     preview(run_dir, f"{layer}-side", [coords], horizontal=1),
                                     preview(run_dir, f"skeleton-{layer}", [projections["skeletal-system"], coords])]
                    previews += [preview(run_dir, "seven-layer-alignment", [projections[k] for k in COLLECTIONS]),
                                 preview(run_dir, "muscular-nervous-overlay",
                                         [projections["muscular-system"], projections["nervous-system"]]),
                                 preview(run_dir, "nerve-forearm-closeup", [projections["nervous-system"]],
                                         crop=(-0.35, -0.07, 0.68, 1.13))]
                elif muscular:
                    muscle, insertions = (projections[layer] for layer in MUSCULAR_LAYERS)
                    bones = projections["skeletal-system"]
                    previews += [preview(run_dir, "muscle-front", [muscle]),
                                 preview(run_dir, "muscle-back", [muscle], reverse=True),
                                 preview(run_dir, "muscle-side", [muscle], horizontal=1),
                                 preview(run_dir, "insertions-front", [insertions]),
                                 preview(run_dir, "skeleton-muscle-overlay", [bones, muscle]),
                                 preview(run_dir, "skeleton-insertions-overlay", [bones, insertions]),
                                 preview(run_dir, "shoulder-insertions-closeup", [bones, insertions],
                                         crop=(0.04, 0.31, 1.18, 1.45))]
                else:
                    previews.append(preview(run_dir, "surface-front", [projections["body-surface"]]))
                    bones = [projections["skeletal-system"]]
                    previews += [preview(run_dir, "skeleton-front", bones),
                                 preview(run_dir, "skeleton-side", bones, horizontal=1),
                                 preview(run_dir, "skeleton-back", bones, reverse=True)]
                    overlay = [projections[key] for key in SURFACE_LAYERS]
                    previews += [preview(run_dir, "alignment-front", overlay),
                                 preview(run_dir, "alignment-knee-closeup", overlay, crop=(0, 0.20, 0.34, 0.54))]
            except Exception as error:
                validation["preview_error"] = str(error)
        validation["status"] = "passed"
    except Exception as error:
        validation["error"] = str(error)
        traceback.print_exc()
    finally:
        after = digest(source)
        report["source_sha256_after"] = after
        if after != before:
            validation.update(status="failed", error="Source digest changed")
        if references:
            try:
                require(all(reference_files(directory) == reference_before[str(directory)] for directory in references),
                        "Reference baseline changed")
                report["verified_reference_files"] = (reference_before if systems
                                                      else reference_before[str(references[0])])
            except (OSError, ValueError) as error:
                validation.update(status="failed", error=str(error))
        write_json(candidate / "export-report.json", report)
        write_json(candidate / "selection-mapping.json", mapping)
        write_json(candidate / "validation-report.json", validation)
        write_summary(candidate / "validation-report.md", validation, task)
        write_json(candidate / "asset-manifest.json", {
            "manifest_version": 1, "asset": SOURCE_VERSION, "source_sha256": before,
            "scope": report["provenance"]["scope"], "coordinate_frame": report["coordinate_frame"],
            "validation_status": validation["status"],
            "files": [file_record(file) for file in sorted(candidate.iterdir())],
        })
    require(validation["status"] == "passed", f"Baseline failed. Retained diagnostics in {candidate}")
    output.parent.mkdir(parents=True, exist_ok=True)
    # Windows directory rename fails if a competing run already installed the destination.
    require(not output.exists(), f"Output already exists: {output}. Candidate retained at {candidate}.")
    candidate.rename(output)
    print(f"ATLAS_BASELINE_OK {output}", flush=True)


if __name__ == "__main__":
    run()
