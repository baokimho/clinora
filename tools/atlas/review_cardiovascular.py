"""Render mapped Cardiovascular candidates and source-based visual comparisons."""

import argparse
import csv
import json
import struct
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_cardiovascular import load_reviewed_candidates
from export_baseline import (
    COLLECTIONS, SOURCE_DIGEST, SOURCE_VERSION, digest, evaluate_layer, inventory, object_record,
)
from validate_baseline import require

REGIONS = {
    "head-neck": {"head", "neck"},
    "thorax": {"thorax"},
    "abdomen": {"abdomen"},
    "pelvis": {"pelvic window"},
    "upper-limbs": {"upper limb"},
    "hands": {"upper limb"},
    "lower-limbs": {"lower limb"},
    "feet": {"lower limb"},
}
VIEWS = {
    "front": Vector((0, -1, 0)),
    "back": Vector((0, 1, 0)),
    "left": Vector((1, 0, 0)),
    "right": Vector((-1, 0, 0)),
    "oblique": Vector((1, -1, 0.65)).normalized(),
}
REGION_ANCHORS = {
    "hands": ("3d metacarpal bone.r.002", "3d metacarpal bone.r"),
    "feet": ("Calcaneus.l", "Calcaneus.r"),
}
GROUP_COLORS = {
    "heart": (0.66, 0.20, 0.17, 1),
    "arteries": (0.72, 0.18, 0.14, 1),
    "veins": (0.14, 0.34, 0.66, 1),
    "context": (0.58, 0.61, 0.64, 1),
    "neutral": (0.62, 0.48, 0.34, 1),
}


def read_glb_json(path):
    data = path.read_bytes()
    require(data[:4] == b"glTF" and struct.unpack_from("<I", data, 4)[0] == 2,
            f"Invalid GLB header: {path.name}")
    json_length, chunk_type = struct.unpack_from("<II", data, 12)
    require(chunk_type == 0x4E4F534A and 20 + json_length <= len(data),
            f"Invalid GLB JSON chunk: {path.name}")
    return json.loads(data[20:20 + json_length])


def scene_inventory(scene):
    paths, root_groups, objects = defaultdict(list), defaultdict(set), defaultdict(set)
    for collection, path in inventory(scene.collection):
        if len(path) < 2:
            continue
        root = path[1]
        for obj in collection.objects:
            paths[obj].append(path)
            root_groups[obj].add(root)
            if root in COLLECTIONS.values():
                objects[root].add(obj)
    return paths, {obj: sorted(names) for obj, names in root_groups.items()}, objects


def evaluate_source_layer(layer, objects, paths, root_groups, source_scene):
    require(objects, f"Source collection is empty: {layer}")
    report = {"root_collection": COLLECTIONS[layer]}
    records = {obj: object_record(obj, paths, root_groups) for obj in objects}
    bpy.context.window.scene = source_scene
    export_scene, _ = evaluate_layer(layer, sorted(objects, key=lambda obj: obj.name),
                                     records, source_scene, report, {}, {})
    nodes = {
        record["source_name"]: export_scene.objects[record["node"]]
        for record in report["records"] if record.get("node")
    }
    return export_scene, nodes, report


def diagnostic_material(name, color):
    material = bpy.data.materials.new(name)
    material.diffuse_color = color
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = 0.68
    shader.inputs["Metallic"].default_value = 0
    return material


def assign_diagnostic_material(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)


def assign_candidate_group_materials(candidate_by_ref, ref_group, materials):
    assigned = {}
    for ref, obj in candidate_by_ref.items():
        group = ref_group[ref]
        mesh_id = obj.data.as_pointer()
        require(mesh_id not in assigned or assigned[mesh_id] == group,
                f"A shared candidate mesh crosses logical groups: {obj.name}")
        if mesh_id not in assigned:
            assign_diagnostic_material(obj, materials[group])
            assigned[mesh_id] = group


def assign_uniform_material(objects, material):
    assigned = set()
    for obj in objects:
        mesh_id = obj.data.as_pointer()
        if mesh_id not in assigned:
            assign_diagnostic_material(obj, material)
            assigned.add(mesh_id)


def link_reference_objects(objects, scene, material):
    linked = {}
    assigned_meshes = set()
    for source_name, source in objects.items():
        scene.collection.objects.link(source)
        mesh_id = source.data.as_pointer()
        if mesh_id not in assigned_meshes:
            assign_diagnostic_material(source, material)
            assigned_meshes.add(mesh_id)
        source.hide_render = True
        source.hide_viewport = False
        linked[source_name] = source
    return linked


def object_corners(obj):
    return [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]


def bounds_center(objects):
    corners = [point for obj in objects for point in object_corners(obj)]
    require(corners, "Cannot frame an empty diagnostic selection")
    minimum = Vector(tuple(min(point[i] for point in corners) for i in range(3)))
    maximum = Vector(tuple(max(point[i] for point in corners) for i in range(3)))
    return (minimum + maximum) / 2


def camera_frame(scene, objects, direction, anchors=()):
    frame_objects = list(anchors) if anchors else list(objects)
    require(frame_objects, "Cannot frame an empty diagnostic selection")
    center = bounds_center(frame_objects)
    rotation = (-direction).to_track_quat("-Z", "Y")
    right = rotation @ Vector((1, 0, 0))
    up = rotation @ Vector((0, 1, 0))
    corners = [point for obj in frame_objects for point in object_corners(obj)]
    projected_x = [point.dot(right) for point in corners]
    projected_y = [point.dot(up) for point in corners]
    width = max(projected_x) - min(projected_x)
    height = max(projected_y) - min(projected_y)
    aspect = scene.render.resolution_x / scene.render.resolution_y
    scale = max(width, height * aspect, 0.22)
    scale *= 2.5 if anchors else 1.16

    camera = scene.camera
    camera.location = center + direction.normalized() * 5
    camera.rotation_euler = rotation.to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = scale
    camera.data.clip_start = 0.01
    camera.data.clip_end = 100
    return center, rotation


def set_diagnostic_lighting(scene, center, rotation):
    direction = rotation @ Vector((0, 0, 1))
    right = rotation @ Vector((1, 0, 0))
    up = rotation @ Vector((0, 1, 0))
    positions = (
        (center + direction * 2.8 + right * 1.3 + up * 1.4, 420, 2.2),
        (center + direction * 2.1 - right * 1.8 + up * 0.2, 150, 2.8),
        (center - direction * 2.2 + up * 1.7, 260, 2.4),
    )
    lights = [obj for obj in scene.objects if obj.type == "LIGHT"]
    for light, (location, energy, size) in zip(lights, positions):
        light.location = location
        light.data.energy = energy
        light.data.shape = "DISK"
        light.data.size = size
        light.rotation_euler = (center - location).to_track_quat("-Z", "Y").to_euler()


def render_selection(scene, all_model_objects, visible_objects, path, view="front", anchors=()):
    visible = set(visible_objects)
    require(visible, f"No geometry selected for {path.name}")
    for obj in all_model_objects:
        obj.hide_render = obj not in visible
    direction = VIEWS[view]
    center, rotation = camera_frame(scene, visible, direction, anchors)
    set_diagnostic_lighting(scene, center, rotation)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    return {"file": path.name, "visible_objects": len(visible), "view": view}


def render_pair(scene, all_model_objects, before, after, before_path, after_path,
                neutral_material, anchors=(), frame_objects=()):
    union = list(frame_objects) if frame_objects else [*before, *after]
    require(before and after, f"Before/after comparison has an empty side: {before_path.stem}")
    assign_uniform_material(after, neutral_material)
    center, rotation = camera_frame(scene, union, VIEWS["front"], anchors)
    set_diagnostic_lighting(scene, center, rotation)
    results = []
    for objects, path in ((before, before_path), (after, after_path)):
        visible = set(objects)
        for obj in all_model_objects:
            obj.hide_render = obj not in visible
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        results.append({"file": path.name, "visible_objects": len(visible), "view": "front"})
    return results


def rows_for_regions(rows, labels):
    wanted = {label.casefold() for label in labels}
    return [
        row for row in rows
        if wanted.intersection({item.strip().casefold() for item in row["spatial_regions"].split("/")})
    ]


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Checksum-pinned original Blender source")
    parser.add_argument("--inspection", type=Path, required=True, help="Directory containing the reviewed CSV")
    parser.add_argument("--candidate", type=Path, required=True, help="Accepted candidate export directory")
    parser.add_argument("--output", type=Path, required=True, help="New working directory for review renders")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

    require(bpy.app.background and bpy.app.version[:2] == (5, 3)
            and "--factory-startup" in sys.argv and "--disable-autoexec" in sys.argv,
            "Run Blender 5.3 in background with --factory-startup --disable-autoexec")
    root = Path(__file__).resolve().parents[2] / "Clinora-Assets"
    source = args.input.resolve(strict=True)
    inspection = args.inspection.resolve(strict=True)
    candidate = args.candidate.resolve(strict=True)
    output = args.output.resolve()
    config_path = Path(__file__).with_name("cardiovascular-allowlist.json")
    config = json.loads(config_path.read_text(encoding="utf-8"))
    csv_path = inspection / "cardiovascular-placements.csv"
    require(source.is_relative_to(root / "originals"), "Source must stay under Clinora-Assets/originals")
    require(inspection.is_relative_to(root / "working"), "Inspection must stay under Clinora-Assets/working")
    require(candidate.is_relative_to(root / "exports"), "Candidate must stay under Clinora-Assets/exports")
    require(output.is_relative_to(root / "working") and not output.exists(),
            "Review output must be a new directory under Clinora-Assets/working")
    require(bpy.app.version_string.startswith("5.3.1"), "Diagnostic renders require Blender 5.3.1")
    source_sha = digest(source)
    require(source_sha == SOURCE_DIGEST == config["source_sha256"], "Unexpected Blender source revision")
    reviewed = load_reviewed_candidates(csv_path, config)
    csv_sha = digest(csv_path)

    with csv_path.open(encoding="utf-8-sig", newline="") as stream:
        all_rows = list(csv.DictReader(stream))
    rows_by_ref = {row["source_ref"]: row for row in all_rows}
    require(len(rows_by_ref) == len(all_rows), "Inspection source references are not unique")

    manifest = json.loads((candidate / "asset-manifest.json").read_text(encoding="utf-8"))
    mapping = json.loads((candidate / "selection-mapping.json").read_text(encoding="utf-8"))
    require(manifest["source_sha256"] == source_sha
            and manifest["inspection_csv_sha256"] == csv_sha
            and manifest["allowlist_sha256"] == digest(config_path)
            and mapping["source_sha256"] == source_sha,
            "Candidate provenance does not match the reviewed source and inspection")
    require(mapping["groups"] == {
        "heart": [row["source_ref"] for row in reviewed["heart"]],
        "arteries": [row["source_ref"] for row in reviewed["arteries"]],
        "veins": [row["source_ref"] for row in reviewed["veins"]],
    }, "Candidate selection mapping differs from the approved group membership")

    group_refs = {group: set(refs) for group, refs in mapping["groups"].items()}
    require(len(group_refs["heart"]) == 19 and len(group_refs["arteries"]) == 283
            and len(group_refs["veins"]) == 131, "Unexpected candidate placement groups")
    require(not group_refs["arteries"].intersection(group_refs["veins"]),
            "A vascular placement has more than one owner")
    require(set().union(*group_refs.values()) == set(mapping["source_objects"]),
            "Candidate selection mapping has missing or unowned placements")

    asset_files = {"heart": "heart.glb", "vascular-network": "vascular-network.glb"}
    glb_documents = {}
    for asset, filename in asset_files.items():
        asset_path = candidate / filename
        asset_info = manifest["assets"][asset]
        require(asset_info["file"] == filename and digest(asset_path) == asset_info["sha256"],
                f"Candidate checksum mismatch: {filename}")
        glb_documents[asset] = read_glb_json(asset_path)
    candidate_hashes = {filename: digest(candidate / filename) for filename in asset_files.values()}

    node_owner = {}
    node_group = {}
    ref_group = {}
    for group, refs in group_refs.items():
        asset = "heart" if group == "heart" else "vascular-network"
        for ref in refs:
            require(ref in rows_by_ref, f"Selection mapping references unknown inspection row: {ref}")
            entry = mapping["source_objects"][ref]
            require(len(entry["nodes"]) == 1, f"Expected one mapped node for {ref}")
            node = entry["nodes"][0]
            require(node["asset"] == asset_files[asset] and node["layer"] == asset,
                    f"Unexpected mapping ownership for {ref}")
            require(node["asset_revision"] == manifest["assets"][asset]["sha256"],
                    f"Stale mapping revision for {ref}")
            require(node["node_name"] not in node_owner, f"Duplicate GLB node mapping: {node['node_name']}")
            node_owner[node["node_name"]] = ref
            node_group[node["node_name"]] = group
            ref_group[ref] = group

    for asset, filename in asset_files.items():
        expected_names = {
            node["node_name"]
            for entry in mapping["source_objects"].values()
            for node in entry["nodes"] if node["asset"] == filename
        }
        actual_names = {node["name"] for node in glb_documents[asset]["nodes"] if node.get("name")}
        require(actual_names == expected_names, f"GLB nodes do not match selection mapping: {filename}")
        require(len(actual_names) == manifest["assets"][asset]["placements"],
                f"Unexpected node count in {filename}")
        mesh_groups = defaultdict(set)
        for node in glb_documents[asset]["nodes"]:
            if "mesh" in node:
                mesh_groups[node["mesh"]].add(node_group[node["name"]])
        require(all(len(groups) == 1 for groups in mesh_groups.values()),
                f"A shared GLB mesh crosses logical groups in {filename}")

    require(bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
            == {"FINISHED"}, "Could not load the checksum-verified Blender source")
    require("Scene" in bpy.data.scenes, "Missing source scene")
    source_scene = bpy.data.scenes["Scene"]
    bpy.context.window.scene = source_scene
    paths, root_groups, layer_objects = scene_inventory(source_scene)
    cardio_objects = layer_objects[COLLECTIONS["cardiovascular-system"]]
    skeletal_objects = layer_objects[COLLECTIONS["skeletal-system"]]
    require(cardio_objects and skeletal_objects, "Missing source cardiovascular or skeletal collection")
    output.mkdir(parents=True)

    cardio_scene, cardio_reference, cardio_report = evaluate_source_layer(
        "cardiovascular-system", cardio_objects, paths, root_groups, source_scene
    )
    skeletal_scene, skeletal_reference, skeletal_report = evaluate_source_layer(
        "skeletal-system", skeletal_objects, paths, root_groups, source_scene
    )
    visceral_config = json.loads(Path(__file__).with_name("visceral-allowlist.json").read_text(encoding="utf-8"))
    visceral_names = {
        name
        for layer in visceral_config["layers"].values()
        for name in layer["objects"]
    }
    visceral_objects = {
        obj for obj in layer_objects[COLLECTIONS["visceral-systems"]]
        if obj.name in visceral_names
    }
    require({obj.name for obj in visceral_objects} == visceral_names,
            "A reviewed visceral overlay object is missing from the Blender source")
    visceral_scene, visceral_reference, visceral_report = evaluate_source_layer(
        "visceral-systems", visceral_objects, paths, root_groups, source_scene
    )
    require(cardio_reference and skeletal_reference and visceral_reference,
            "A source-reference layer produced no surface geometry")
    for obj in cardio_scene.objects:
        obj.name = f"source_reference_{obj.name}"

    window = bpy.context.window
    scene = bpy.data.scenes.new("Cardiovascular technical visual review")
    window.scene = scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.eevee.taa_render_samples = 24
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -0.5
    scene.world = bpy.data.worlds.new("Cardiovascular diagnostic world")
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = (0.025, 0.035, 0.055, 1)
    background.inputs["Strength"].default_value = 0.18

    materials = {
        name: diagnostic_material(f"Diagnostic {name}", color)
        for name, color in GROUP_COLORS.items()
    }
    camera_data = bpy.data.cameras.new("Cardiovascular diagnostic camera")
    camera = bpy.data.objects.new("Cardiovascular diagnostic camera", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    for name in ("Key", "Fill", "Rim"):
        light_data = bpy.data.lights.new(f"Diagnostic {name}", "AREA")
        light = bpy.data.objects.new(f"Diagnostic {name}", light_data)
        scene.collection.objects.link(light)

    candidate_by_ref = {}
    candidate_by_source = {}
    imported_candidate_objects = []
    for asset, filename in asset_files.items():
        before = set(bpy.data.objects)
        require(bpy.ops.import_scene.gltf(filepath=str(candidate / filename),
                                           merge_vertices=False) == {"FINISHED"},
                f"Could not import candidate GLB: {filename}")
        imported = [obj for obj in bpy.data.objects if obj not in before and obj.type == "MESH"]
        expected_names = {
            node["node_name"]
            for entry in mapping["source_objects"].values()
            for node in entry["nodes"] if node["asset"] == filename
        }
        imported_by_name = {obj.name: obj for obj in imported}
        require(set(imported_by_name) == expected_names,
                f"Blender-imported node names differ from {filename}")
        imported_candidate_objects.extend(imported)

    for ref, entry in mapping["source_objects"].items():
        node = entry["nodes"][0]
        obj = next(obj for obj in imported_candidate_objects if obj.name == node["node_name"])
        obj.hide_render = True
        candidate_by_ref[ref] = obj
        candidate_by_source[entry["source_object"]] = obj
    require(len(candidate_by_ref) == 433 and len(candidate_by_source) == 433,
            "Imported candidate does not contain 433 uniquely mapped placements")
    assign_candidate_group_materials(candidate_by_ref, ref_group, materials)

    cardio_source = link_reference_objects(cardio_reference, scene, materials["neutral"])
    skeletal_source = link_reference_objects(skeletal_reference, scene, materials["context"])
    visceral_source = link_reference_objects(visceral_reference, scene, materials["context"])
    aggregate_curve_names = ("Vascular system-blue", "Vascular system-red")
    aggregate_curve_objects = [
        cardio_source[name] for name in aggregate_curve_names if name in cardio_source
    ]
    require(len(aggregate_curve_objects) == 2,
            "The reviewed aggregate vessel curves did not produce source-reference surfaces")
    all_model_objects = [
        *imported_candidate_objects, *cardio_source.values(),
        *skeletal_source.values(), *visceral_source.values(),
    ]
    for obj in all_model_objects:
        obj.hide_render = True

    all_candidates = set().union(*group_refs.values())
    network_refs = group_refs["arteries"] | group_refs["veins"]
    visibility_scenarios = (
        ("heart-only", group_refs["heart"], "heart-only-front.png"),
        ("arteries-only", group_refs["arteries"], "arteries-only-front.png"),
        ("veins-only", group_refs["veins"], "veins-only-front.png"),
        ("arteries-plus-veins", network_refs, "vascular-combined-front.png"),
        ("heart-plus-arteries", group_refs["heart"] | group_refs["arteries"],
         "visibility-heart-plus-arteries-front.png"),
        ("heart-plus-veins", group_refs["heart"] | group_refs["veins"],
         "visibility-heart-plus-veins-front.png"),
        ("heart-plus-arteries-plus-veins", all_candidates, "cardiovascular-all-front.png"),
    )
    visibility_results = []
    render_results = {}
    for label, refs, filename in visibility_scenarios:
        objects = [candidate_by_ref[ref] for ref in sorted(refs)]
        require(len(objects) == len(refs), f"Logical visibility selection is incomplete: {label}")
        rendered = render_selection(scene, all_model_objects, objects, output / filename)
        require(rendered["visible_objects"] == len(refs), f"Logical visibility count mismatch: {label}")
        visibility_results.append({
            "scenario": label, "placements": len(refs),
            "source_refs": len(refs), "ownership_source": "selection-mapping.json",
            "render": filename,
        })
        render_results[filename] = rendered

    heart_objects = [candidate_by_ref[ref] for ref in sorted(group_refs["heart"])]
    for view in ("back", "left", "right", "oblique"):
        filename = f"heart-only-{view}.png"
        render_results[filename] = render_selection(
            scene, all_model_objects, heart_objects, output / filename, view
        )
    coronary_refs = {
        row["source_ref"] for row in reviewed["heart"]
        if "Coronary circulation" in row["functional_tags"].split(" / ")
    }
    require(coronary_refs, "No approved coronary candidates found for close-up")
    filename = "heart-coronary-closeup.png"
    render_results[filename] = render_selection(
        scene, all_model_objects, [candidate_by_ref[ref] for ref in sorted(coronary_refs)],
        output / filename,
    )

    for group in ("arteries", "veins"):
        objects = [candidate_by_ref[ref] for ref in sorted(group_refs[group])]
        for view in ("back",):
            filename = f"{group}-only-{view}.png"
            render_results[filename] = render_selection(
                scene, all_model_objects, objects, output / filename, view
            )
    for view in ("back",):
        filename = f"vascular-combined-{view}.png"
        render_results[filename] = render_selection(
            scene, all_model_objects,
            [candidate_by_ref[ref] for ref in sorted(network_refs)], output / filename, view,
        )

    for names in REGION_ANCHORS.values():
        require(all(name in skeletal_source for name in names),
                f"Required source skeletal landmark is unavailable: {names}")
    anchors = {
        region: [skeletal_source[name] for name in names]
        for region, names in REGION_ANCHORS.items()
    }
    require(all(len(items) == 2 for items in anchors.values()),
            "Required hand or foot skeletal anchors are unavailable")
    region_views = (
        ("head-neck", {"head", "neck"}),
        ("thorax", {"thorax"}),
        ("abdomen", {"abdomen"}),
        ("pelvis", {"pelvic window"}),
        ("upper-limbs", {"upper limb"}),
        ("hands", {"upper limb"}),
        ("lower-limbs", {"lower limb"}),
        ("feet", {"lower limb"}),
    )
    before_after_pairs = []
    for region, labels in region_views:
        region_rows = rows_for_regions(all_rows, labels)
        before_names = {row["source_object"] for row in region_rows}
        region_candidate_rows = rows_for_regions(reviewed["candidates"], labels)
        after_refs = {row["source_ref"] for row in region_candidate_rows}
        before_objects = [cardio_source[name] for name in sorted(before_names)
                          if name in cardio_source]
        after_objects = [candidate_by_ref[ref] for ref in sorted(after_refs)]
        frame_objects = [*before_objects, *after_objects]
        before_objects = list(dict.fromkeys([*before_objects, *aggregate_curve_objects]))
        region_anchors = anchors.get(region, [])
        require(before_objects and after_objects, f"Region has no before/after geometry: {region}")
        after_name = f"candidate-after-{region}.png"
        before_name = f"source-before-{region}.png"
        region_name = f"region-{region}.png"
        assign_candidate_group_materials(candidate_by_ref, ref_group, materials)
        render_results[region_name] = render_selection(
            scene, all_model_objects, after_objects, output / region_name,
            anchors=region_anchors,
        )
        pair = render_pair(
            scene, all_model_objects, before_objects, after_objects,
            output / before_name, output / after_name, materials["neutral"],
            anchors=region_anchors, frame_objects=frame_objects,
        )
        before_after_pairs.append({
            "region": region, "inspection_region_labels": sorted(labels),
            "before_source_objects": len(before_objects),
            "aggregate_vessel_curves_in_before": len(aggregate_curve_objects),
            "after_candidate_placements": len(after_objects),
            "anchor_basis": list(REGION_ANCHORS.get(region, ())),
            "reference": "verified Blender source evaluated with export_baseline.evaluate_layer; not parent GLB",
            "renders": pair,
        })
        render_results[before_name], render_results[after_name] = pair

    source_full = list(cardio_source.values())
    candidate_full = [candidate_by_ref[ref] for ref in sorted(all_candidates)]
    before_full = "source-before-full-body.png"
    after_full = "candidate-after-full-body.png"
    full_pair = render_pair(
        scene, all_model_objects, source_full, candidate_full,
        output / before_full, output / after_full, materials["neutral"],
    )
    render_results[before_full], render_results[after_full] = full_pair
    before_after_pairs.insert(0, {
        "region": "full-body", "before_source_objects": len(source_full),
        "after_candidate_placements": len(candidate_full),
        "aggregate_vessel_curves_in_before": len(aggregate_curve_objects),
        "reference": "verified Blender source evaluated with export_baseline.evaluate_layer; not parent GLB",
        "renders": full_pair,
    })

    assign_candidate_group_materials(candidate_by_ref, ref_group, materials)
    multi_layer_scenarios = (
        ("heart-plus-skeletal", group_refs["heart"], list(skeletal_source.values())),
        ("heart-plus-respiratory", group_refs["heart"], [
            visceral_source[name]
            for name in visceral_config["layers"]["respiratory-system"]["objects"]
            if name in visceral_source
        ]),
        ("cardiovascular-plus-skeletal", all_candidates, list(skeletal_source.values())),
        ("cardiovascular-plus-respiratory", all_candidates, [
            visceral_source[name]
            for name in visceral_config["layers"]["respiratory-system"]["objects"]
            if name in visceral_source
        ]),
        ("cardiovascular-plus-digestive", all_candidates, [
            visceral_source[name]
            for name in visceral_config["layers"]["digestive-system"]["objects"]
            if name in visceral_source
        ]),
        ("cardiovascular-plus-urinary", all_candidates, [
            visceral_source[name]
            for name in visceral_config["layers"]["urinary-system"]["objects"]
            if name in visceral_source
        ]),
    )
    multi_layer_results = []
    for label, refs, context in multi_layer_scenarios:
        cardiovascular = [candidate_by_ref[ref] for ref in sorted(refs)]
        require(context, f"Missing Blender source context for {label}")
        filename = f"multilayer-{label}.png"
        render_results[filename] = render_selection(
            scene, all_model_objects, [*cardiovascular, *context], output / filename,
        )
        multi_layer_results.append({
            "scenario": label, "cardiovascular_placements": len(cardiovascular),
            "context_placements": len(context), "context_source": "verified Blender source .blend",
            "context_is_parent_glb": False, "render": filename,
        })

    curves = [
        {
            "name": obj.name, "splines": len(obj.data.splines),
            "bevel_depth_m": obj.data.bevel_depth,
        }
        for obj in sorted(cardio_objects, key=lambda item: item.name)
        if obj.type == "CURVE" and obj.name in {"Vascular system-blue", "Vascular system-red"}
    ]
    require(sum(curve["splines"] for curve in curves) == 598,
            "The two aggregate vessel curves no longer match the inspected 598-spline evidence")
    report = {
        "status": "rendered-for-visual-review",
        "source": {"file": source.name, "sha256": source_sha, "blender": bpy.app.version_string},
        "inspection_csv_sha256": csv_sha,
        "candidate": {
            "directory": candidate.name,
            "assets": manifest["assets"],
            "placement_groups": {group: len(refs) for group, refs in group_refs.items()},
            "selection_mapping_verified": True,
            "GLB_node_membership_verified": True,
        },
        "parent_glb_comparison": {
            "performed_by_this_renderer": False,
            "reference_for_before_after_and_overlays": (
                "Evaluated geometry from the checksum-verified Blender source .blend, not the parent baseline GLB."
            ),
            "direct_glb_validation_tool": "tools/atlas/validate_cardiovascular_parent.py",
        },
        "rendering": {
            "engine": "Blender EEVEE",
            "resolution": [scene.render.resolution_x, scene.render.resolution_y],
            "lighting": "Diagnostic area lighting with dark background, AgX, and depth-tested surfaces.",
            "material_note": "Diagnostic materials are assigned only to in-memory review objects; candidate GLB files are unchanged.",
            "images": sorted(render_results),
        },
        "visibility_tests": visibility_results,
        "regional_review": {
            "renders": [f"region-{name}.png" for name, _ in region_views],
            "source_before_includes_aggregate_vessel_curves": True,
            "inspection_regions": sorted({
                label for row in all_rows
                for label in (item.strip() for item in row["spatial_regions"].split("/")) if label
            }),
            "hands_feet_limit": "The inspection CSV has no separate hands or feet region labels; these views crop upper/lower-limb placements around source skeletal metacarpal/calcaneus landmarks.",
        },
        "source_reference": {
            "cardiovascular": cardio_report.get("summary"),
            "skeletal": skeletal_report.get("summary"),
            "visceral_subset": visceral_report.get("summary"),
            "aggregate_curves": curves,
        },
        "before_after": before_after_pairs,
        "multi_layer_source_overlays": multi_layer_results,
    }
    require(digest(source) == source_sha and digest(csv_path) == csv_sha,
            "Source or inspection changed during visual review")
    require(candidate_hashes == {
        filename: digest(candidate / filename) for filename in asset_files.values()
    }, "Candidate GLB changed during diagnostic rendering")
    (output / "visual-review-report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )
    print(f"ATLAS_CARDIOVASCULAR_VISUAL_REVIEW_OK {output}", flush=True)


if __name__ == "__main__":
    run()
