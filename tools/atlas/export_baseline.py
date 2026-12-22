"""Build and validate the private Z-Anatomy 1.0 Task 15.2A baseline."""

import argparse
import hashlib
import json
import sys
import tempfile
import time
import traceback
from collections import Counter, defaultdict
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_baseline import (
    PAIR_TOLERANCE, POSITION_TOLERANCE, TRANSFORM_TOLERANCE, bounds,
    compare_landmark_layers, inspect_glb, points, require, triangles, validate_reimport,
)


SOURCE_VERSION = "Z-Anatomy 1.0"
SOURCE_DIGEST = "663dc1e7237c1781daa9e12bb29b0642e0b0496391cc946664f4cb52578f2732"
COLLECTIONS = {"body-surface": "7:Regions of human body", "skeletal-system": "1:Skeletal system"}
REFERENCES = {"body-surface": [252, 128, 282684], "skeletal-system": [437, 253, 586989]}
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


def dependencies(obj):
    return ({obj.parent} if obj.parent else set()) | {
        target for owner in [*obj.modifiers, *obj.constraints]
        for _, target in object_pointers(owner)
    }


def copy_for_evaluation(scene, objects):
    closure = set(objects)
    pending = list(objects)
    while pending:
        for dependency in dependencies(pending.pop()) - closure:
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
            # Preserve the saved world placement of hidden teeth under their source jaw.
            # Re-evaluating the parented transform after unhide moves these objects.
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
    return {
        "source_name": obj.name, "type": obj.type, "collection_paths": paths[obj],
        "source_root_collections": groups[obj], "source_mesh": obj.data.name if obj.type == "MESH" else None,
        "source_mesh_users": obj.data.users if obj.type == "MESH" else None, "materials": slots,
        "parent": obj.parent.name if obj.parent else None, "world_matrix": [list(row) for row in obj.matrix_world],
        "local_scale": list(obj.scale), "world_determinant": obj.matrix_world.to_3x3().determinant(),
        "hide_viewport": obj.hide_viewport, "hide_render": obj.hide_render, "hide_local": obj.hide_get(),
        "source_view_layer_visible": obj.visible_get(),
        "visibility_drivers": [driver.data_path for driver in obj.animation_data.drivers
                               if driver.data_path in {"hide_viewport", "hide_render"}]
                              if obj.animation_data else [],
        "modifiers": [{"name": mod.name, "type": mod.type, "viewport": mod.show_viewport,
                       "render": mod.show_render,
                       "object_dependencies": {key: target.name for key, target in object_pointers(mod)},
                       **({"preview_levels": mod.levels, "render_levels": mod.render_levels}
                          if mod.type == "SUBSURF" else {}),
                       **({"operation": mod.operation, "solver": mod.solver, "operand_type": mod.operand_type}
                          if mod.type == "BOOLEAN" else {})}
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
    report["evaluation_only"] = [{
        "source": obj.name, "type": obj.type,
        "required_by": sorted(parent.name for parent in copies if obj in dependencies(parent)),
        "status": "excluded from GLB; evaluation dependency",
    } for obj in sorted(copies.keys() - set(objects), key=lambda obj: obj.name)]

    for obj in objects:
        record = source_records[obj].copy()
        records.append(record)
        if obj.type != "MESH":
            record.update(status="unresolved", reason="Non-mesh member requires explicit review")
            continue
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
            require(all(mod.type in {"SOLIDIFY", "MIRROR", "SUBSURF", "BOOLEAN"} and
                        (mod.type != "BOOLEAN" or (mod.operand_type == "OBJECT" and mod.object))
                        for mod in clone.modifiers if mod.show_viewport), "Unsupported modifier dependency")
            key = (obj.data, tuple(record["materials"]))
            reusable = not any(mod.show_viewport for mod in clone.modifiers) and obj.data.shape_keys is None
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
            if not len(mesh.loop_triangles) and not record["base"]["triangles"]:
                record.update(status="excluded", reason="Empty source and evaluated mesh")
                continue
            require(len(mesh.loop_triangles), "Nonempty source became empty after evaluation")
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
                              "source_name": obj.name}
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
    return export, expected


def coverage(records, bindings, mapping, layer):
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
        entry["nodes"].append({"layer": layer, "node_name": name, **bindings[name]})


def preview(directory, title, projections, horizontal=0, reverse=False, crop=None):
    """Orthographic technical point projections. Keep these separate from publication renders."""
    size = 720
    colors = [(0.06, 0.46, 0.70), (0.83, 0.34, 0.09)]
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


def write_summary(path, report):
    lines = ["# Task 15.2A baseline validation", "", f"**Status:** {report['status']}", "",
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
        lines += ["## Relative landmark offsets", "", "| Landmark | Delta (m) |", "| --- | ---: |"]
        lines += [f"| {key} | {row['offset_delta_m']:.7g} |" for key, row in offsets.items()]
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
                             "components": {"body-surface": "Body regions, skin and accessories",
                                            "skeletal-system": "Bone, cartilage, ligaments and teeth"},
                             "unresolved": "Per-object upstream authorship and redistribution rights for both layers and evaluation dependencies remain unverified."},
              "coordinate_frame": {"unit": "metre", "source_up": "+Z", "glb_up": "+Y",
                                   "glb_from_source": "[x, z, -y]", "handedness": "right-handed",
                                   "origin": "original scene origin", "scale": 1},
              "evaluation_policy": "Isolated copies; render visibility switches, authored viewport subdivision levels, no export optimizations",
              "export_options": EXPORT_OPTIONS, "inspect_layers": {}}
    validation = {"status": "failed", "layers": {}, "vertex_tolerance_m": POSITION_TOLERANCE,
                  "pair_tolerance_m": PAIR_TOLERANCE, "transform_component_tolerance": TRANSFORM_TOLERANCE}
    mapping = {"mapping_version": 1, "source_asset": SOURCE_VERSION, "source_sha256": before,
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
        source_records = {obj: object_record(obj, paths, groups)
                          for obj in set().union(*layer_objects.values())}
        report["source_scene"] = original.name
        report["source_view_layer"] = bpy.context.view_layer.name
        report["frame"] = original.frame_current
        report["original_excluded_outside_target_collections"] = sorted(
            obj.name for obj in bpy.data.objects if obj not in source_records
        )
        materials, conversions = {}, {}
        report["material_conversion"] = conversions
        for layer, collection in COLLECTIONS.items():
            layer_report = {"root_collection": collection, "collections": collection_records[layer]}
            report["inspect_layers"][layer] = layer_report
            result = validation["layers"][layer] = {"status": "failed"}
            export_scene = None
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
                coverage(layer_report["records"], bindings, mapping["source_objects"], layer)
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
                    for node in list(export_scene.objects):
                        bpy.data.objects.remove(node, do_unlink=True)
                    bpy.data.scenes.remove(export_scene)
        if projections:
            previews = validation["previews"] = []
            try:
                skin = "body-surface" in projections
                if skin:
                    previews.append(preview(run_dir, "surface-front", [projections["body-surface"]]))
                if "skeletal-system" in projections:
                    bones = [projections["skeletal-system"]]
                    previews += [preview(run_dir, "skeleton-front", bones),
                                 preview(run_dir, "skeleton-side", bones, horizontal=1),
                                 preview(run_dir, "skeleton-back", bones, reverse=True)]
                if skin and "skeletal-system" in projections:
                    overlay = [projections[key] for key in COLLECTIONS]
                    previews += [preview(run_dir, "alignment-front", overlay),
                                 preview(run_dir, "alignment-knee-closeup", overlay, crop=(0, 0.20, 0.34, 0.54))]
            except Exception as error:
                validation["preview_error"] = str(error)
        require(all(r["status"] == "passed" for r in validation["layers"].values()), "One or more layers failed")
        validation["relative_landmark_offsets"] = compare_landmark_layers(validation["layers"])
        validation["status"] = "passed"
    except Exception as error:
        validation["error"] = str(error)
        traceback.print_exc()
    finally:
        after = digest(source)
        report["source_sha256_after"] = after
        if after != before:
            validation.update(status="failed", error="Source digest changed")
        write_json(candidate / "export-report.json", report)
        write_json(candidate / "selection-mapping.json", mapping)
        write_json(candidate / "validation-report.json", validation)
        write_summary(candidate / "validation-report.md", validation)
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
