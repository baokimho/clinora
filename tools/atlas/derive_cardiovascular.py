"""Build private Heart and vascular-network candidates from the reviewed inspection."""

import argparse
import csv
import json
import sys
import tempfile
import time
from collections import Counter, defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_baseline import (
    COLLECTIONS, EXPORT_OPTIONS, SOURCE_DIGEST, SOURCE_VERSION, coverage, digest, evaluate_layer,
    file_record, inventory, object_record, preview, write_json,
)
from validate_baseline import inspect_glb, require, validate_reimport

LAYER = "cardiovascular-system"
LANDMARKS = {
    "heart": {"heart": ["Heart"], "coronary": ["Right coronary artery"]},
    "vascular-network": {
        "head": ["Middle cerebral artery.l"],
        "neck": ["Internal carotid artery.l"],
        "upper-limb": ["Brachial artery.l", "Radial artery.l"],
        "abdomen": ["Abdominal aorta"],
        "thigh": ["Femoral artery.l"],
        "lower-leg": ["Anterior tibial artery.l"],
        "foot": ["Medial plantar artery.l"],
    },
}
COORDINATE_FRAME = {
    "unit": "metre",
    "source_up": "+Z",
    "glb_up": "+Y",
    "glb_from_source": "[x, z, -y]",
    "handedness": "right-handed",
    "origin": "original scene origin",
    "scale": 1,
}


def load_reviewed_candidates(csv_path, config):
    require(digest(csv_path) == config["inspection_csv_sha256"], "Unexpected Cardiovascular inspection CSV")
    with csv_path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    require(len(rows) == sum(config["expected_classifications"].values()), "Unexpected inspection row count")
    require(all(row["source_object"] and row["source_ref"] for row in rows), "Incomplete inspection identity")
    require(len({row["source_object"] for row in rows}) == len(rows), "Duplicate inspection source object")
    require(len({row["source_ref"] for row in rows}) == len(rows), "Duplicate inspection source reference")

    classifications = Counter(row["classification"] for row in rows)
    require(dict(classifications) == config["expected_classifications"], "Inspection classification counts changed")
    candidates = [row for row in rows if row["classification"] == config["candidate_classification"]]
    heart_tags = set(config["heart_tags"])
    heart_rows = [
        row for row in candidates
        if heart_tags.intersection(row["functional_tags"].split(" / "))
    ]
    network_rows = [row for row in candidates if row not in heart_rows]
    group_tags = config["network_group_tags"]
    network_groups = {
        group: [row for row in network_rows if tag in row["functional_tags"].split(" / ")]
        for group, tag in group_tags.items()
    }

    expected = config["expected"]
    actual = {
        "candidate_placements": len(candidates),
        "candidate_triangles": sum(int(row["triangles"]) for row in candidates),
        "heart_placements": len(heart_rows),
        "heart_triangles": sum(int(row["triangles"]) for row in heart_rows),
        "network_placements": len(network_rows),
        "network_triangles": sum(int(row["triangles"]) for row in network_rows),
        "arteries_placements": len(network_groups["arteries"]),
        "arteries_triangles": sum(int(row["triangles"]) for row in network_groups["arteries"]),
        "veins_placements": len(network_groups["veins"]),
        "veins_triangles": sum(int(row["triangles"]) for row in network_groups["veins"]),
    }
    require(actual == expected, f"Approved candidate inventory changed: {actual}")
    artery_names = {row["source_object"] for row in network_groups["arteries"]}
    vein_names = {row["source_object"] for row in network_groups["veins"]}
    require(not artery_names.intersection(vein_names), "Ambiguous Arteries/Veins network membership")
    require(artery_names | vein_names == {row["source_object"] for row in network_rows},
            "Network group membership is incomplete")

    return {
        "candidates": candidates,
        "heart": heart_rows,
        "vascular-network": network_rows,
        "arteries": network_groups["arteries"],
        "veins": network_groups["veins"],
        "excluded": [row for row in rows if row not in candidates],
        "classifications": classifications,
        "counts": actual,
    }


def export_group(group, rows, evaluated, evaluated_nodes, export_scene, candidate_dir):
    records = {record["source_name"]: record for record in evaluated["records"]}
    by_name = {record["source_name"]: record["node"] for record in evaluated["records"]
               if record.get("node")}
    names = sorted({row["source_object"] for row in rows})
    require(names and set(names) <= by_name.keys(), f"Missing evaluated nodes for {group}")
    expected = {by_name[name]: evaluated_nodes[by_name[name]] for name in names}
    objects = [export_scene.objects[node_name] for node_name in expected]
    output = candidate_dir / f"{group}.glb"
    scene = bpy.data.scenes.new(f"Atlas cardiovascular {group}")
    window = bpy.context.window
    previous_scene = window.scene
    try:
        for obj in objects:
            export_scene.collection.objects.unlink(obj)
            scene.collection.objects.link(obj)
        window.scene = scene
        bpy.context.view_layer.update()
        start = time.perf_counter()
        require(bpy.ops.export_scene.gltf(filepath=str(output), **EXPORT_OPTIONS) == {"FINISHED"},
                f"GLB exporter failed for {group}")
        file = file_record(output)
        bindings, stats = inspect_glb(output, expected)
        require(stats["nodes"] == len(rows), f"Unexpected node count in {group}")
        expected_triangles = sum(int(row["triangles"]) for row in rows)
        require(stats["placed_triangles"] == expected_triangles,
                f"Unexpected placed triangle count in {group}: {stats['placed_triangles']}")
        original_names = {obj: obj.name for obj in objects}
        try:
            for obj in objects:
                obj.name = "Reference " + obj.name
            results, landmarks, coordinates = validate_reimport(output, expected, LANDMARKS[group])
        finally:
            for obj, name in original_names.items():
                obj.name = name
        validation = {
            "status": "passed",
            "independent_selections": len(results),
            "max_vertex_distance_m": max(row["max_vertex_distance_m"] for row in results.values()),
            "matched_oriented_triangles": sum(row["matched_oriented_triangles"] for row in results.values()),
            "landmarks": landmarks,
            "nodes": results,
            "glb": stats,
        }
        return {
            "file": file,
            "export_seconds": time.perf_counter() - start,
            "stats": stats,
            "bindings": bindings,
            "validation": validation,
            "expected": expected,
            "records": [records[name] for name in names],
            "coordinates": coordinates,
        }
    finally:
        window.scene = previous_scene
        for obj in objects:
            if obj.name not in export_scene.objects:
                export_scene.collection.objects.link(obj)
            if obj.name in scene.objects:
                scene.collection.objects.unlink(obj)
        bpy.data.scenes.remove(scene)


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def render_visual_review(files, directory):
    window = bpy.context.window
    previous_scene = window.scene
    scene = bpy.data.scenes.new("Cardiovascular candidate visual review")
    window.scene = scene
    try:
        for path in files:
            require(bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False) == {"FINISHED"},
                    f"Could not import visual-review asset: {path.name}")
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        scene.render.resolution_percentage = 100
        scene.render.film_transparent = False
        scene.world = bpy.data.worlds.new("Cardiovascular review world")
        scene.world.use_nodes = True
        background = scene.world.node_tree.nodes.get("Background")
        background.inputs["Color"].default_value = (0.055, 0.075, 0.11, 1)
        background.inputs["Strength"].default_value = 0.45

        for name, location, energy, size in (
            ("Key", (2.5, -2.8, 2.8), 1800, 3.2),
            ("Fill", (-2.8, -1.5, 1.5), 1100, 3.0),
            ("Rim", (0.0, 2.5, 2.1), 1500, 2.5),
        ):
            data = bpy.data.lights.new(name, "AREA")
            data.energy = energy
            data.shape = "DISK"
            data.size = size
            light = bpy.data.objects.new(name, data)
            scene.collection.objects.link(light)
            light.location = location
            look_at(light, (0, 0, 0.88))

        camera_data = bpy.data.cameras.new("Review camera")
        camera_data.type = "ORTHO"
        camera = bpy.data.objects.new("Review camera", camera_data)
        scene.collection.objects.link(camera)
        scene.camera = camera
        views = (
            ("cardiovascular-front.png", (0, -3.2, 0.88), (0, 0, 0.88), 2.0, 900, 1400),
            ("cardiovascular-oblique.png", (2.6, -3.2, 1.0), (0, 0, 0.88), 2.1, 1200, 1000),
            ("cardiovascular-heart-closeup.png", (0, -2.4, 1.28), (0, 0, 1.28), 0.72, 1200, 900),
            ("cardiovascular-pelvis-closeup.png", (0, -2.4, 0.84), (0, 0, 0.84), 0.7, 1200, 900),
        )
        previews = []
        for filename, location, target, scale, width, height in views:
            camera.location = location
            look_at(camera, target)
            camera_data.ortho_scale = scale
            camera_data.clip_start = 0.01
            camera_data.clip_end = 100
            scene.render.resolution_x = width
            scene.render.resolution_y = height
            scene.render.filepath = str(directory / filename)
            bpy.ops.render.render(write_still=True)
            previews.append(filename)
        return previews
    finally:
        window.scene = previous_scene
        for obj in list(scene.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.scenes.remove(scene)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Checksum-verified original Blender file")
    parser.add_argument("--inspection", type=Path, required=True, help="Directory containing the reviewed CSV")
    parser.add_argument("--working", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

    require(bpy.app.background and bpy.app.version[:2] == (5, 3)
            and "--factory-startup" in sys.argv and "--disable-autoexec" in sys.argv,
            "Run Blender 5.3 in background with --factory-startup --disable-autoexec")
    root = Path(__file__).resolve().parents[2] / "Clinora-Assets"
    source = args.input.resolve(strict=True)
    inspection = args.inspection.resolve(strict=True)
    working, output = args.working.resolve(), args.output.resolve()
    inspection_csv = inspection / "cardiovascular-placements.csv"
    allowlist_path = Path(__file__).with_name("cardiovascular-allowlist.json")
    config = json.loads(allowlist_path.read_text(encoding="utf-8"))
    require(source.is_relative_to(root / "originals"), "Read the source model only from Clinora-Assets/originals")
    require(inspection.is_relative_to(root / "working"), "Inspection evidence must stay under Clinora-Assets/working")
    require(working.is_relative_to(root / "working"), "Working output must stay under Clinora-Assets/working")
    require(output.is_relative_to(root / "exports"), "GLB output must stay under Clinora-Assets/exports")
    require(not output.exists(), f"Output already exists: {output}. Choose a fresh directory.")
    require(digest(source) == SOURCE_DIGEST == config["source_sha256"], "Unexpected original Blender source")

    reviewed = load_reviewed_candidates(inspection_csv, config)
    source_before = digest(source)
    csv_before = digest(inspection_csv)
    allowlist_digest = digest(allowlist_path)
    working.mkdir(parents=True, exist_ok=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="cardiovascular-", dir=working))
    candidate_dir = work / "candidate"
    candidate_dir.mkdir()
    print(f"ATLAS_RUN {work}", flush=True)

    licence = source.with_name("Licence.txt")
    require(licence.is_file(), "Preserve the bundled Licence.txt next to the source")
    require(bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False) == {"FINISHED"},
            "Could not load the original blend with embedded scripts disabled")
    require("Scene" in bpy.data.scenes, "Missing inspected source scene")
    original = bpy.data.scenes["Scene"]
    require(original.unit_settings.system == "METRIC" and original.unit_settings.scale_length == 1,
            "Unexpected source unit convention")

    paths, root_groups, layer_objects = defaultdict(list), defaultdict(set), set()
    collection_records = []
    expected_collection = COLLECTIONS[LAYER]
    for collection, path in inventory(original.collection):
        if len(path) < 2:
            continue
        for obj in collection.objects:
            paths[obj].append(path)
            root_groups[obj].add(path[1])
            if path[1] == expected_collection:
                layer_objects.add(obj)
        if path[1] == expected_collection:
            collection_records.append({"path": path, "object_count": len(collection.objects),
                                       "hide_viewport": collection.hide_viewport,
                                       "hide_render": collection.hide_render})
    by_name = {obj.name: obj for obj in layer_objects}
    require(len(by_name) == len(layer_objects), "Ambiguous names in the cardiovascular source collection")
    candidate_names = {row["source_object"] for row in reviewed["candidates"]}
    require(candidate_names <= by_name.keys(), "Inspection candidate is missing from the source collection")
    require(all(by_name[name].type == "MESH" for name in candidate_names),
            "The approved candidate set contains non-mesh geometry")

    selected = [by_name[name] for name in sorted(candidate_names)]
    root_groups = {obj: sorted(names) for obj, names in root_groups.items()}
    source_records = {obj: object_record(obj, paths, root_groups) for obj in selected}
    layer_report = {"root_collection": expected_collection, "collections": collection_records}
    report = {
        "source_asset": SOURCE_VERSION,
        "source_file": source.name,
        "source_sha256_before": source_before,
        "source_inspection": {
            "file": inspection_csv.name,
            "sha256": csv_before,
            "reviewed_candidate_rows": len(reviewed["candidates"]),
            "excluded_rows_by_classification": dict(reviewed["classifications"]),
            "allowlist_sha256": allowlist_digest,
        },
        "blender": bpy.app.version_string,
        "tools_sha256": {
            name: digest(Path(__file__).with_name(name))
            for name in ("derive_cardiovascular.py", "cardiovascular-allowlist.json",
                         "export_baseline.py", "validate_baseline.py")
        },
        "provenance": {
            "scope": "internal technical feasibility only",
            "approval": "Owner-approved candidate export; viewer integration and production use are not approved",
            "notice": file_record(licence),
            "source_layer": LAYER,
            "method": "Re-evaluated approved source objects with export_baseline.evaluate_layer; no source or baseline GLB was modified",
            "unresolved": "The 9 dedicated reproductive placements and 25 unresolved placements were excluded. Vascular branch identity and anatomical completeness remain unreviewed.",
        },
        "coordinate_frame": COORDINATE_FRAME,
        "export_options": EXPORT_OPTIONS,
        "candidate_inventory": reviewed["counts"],
        "excluded_placements": [
            {"source_object": row["source_object"], "source_ref": row["source_ref"],
             "classification": row["classification"], "reason": row["evidence"]}
            for row in reviewed["excluded"]
        ],
        "inspect_layers": {LAYER: layer_report},
    }
    materials, conversions = {}, {}
    layer_report["material_conversion"] = conversions
    export_scene, expected = evaluate_layer(LAYER, selected, source_records, original,
                                            layer_report, materials, conversions)
    require(len(expected) == len(reviewed["candidates"]), "Not all approved candidates evaluated")
    require(layer_report["summary"]["statuses"].get("included") == len(expected)
            and not layer_report["summary"]["statuses"].get("unresolved"),
            "An approved source placement failed evaluation")
    require(layer_report["summary"]["evaluated"]["triangles"] == reviewed["counts"]["candidate_triangles"],
            "Evaluated source triangles differ from the approved inspection")

    group_rows = {group: reviewed[group] for group in ("heart", "vascular-network")}
    exports = {
        group: export_group(group, rows, layer_report, expected, export_scene, candidate_dir)
        for group, rows in group_rows.items()
    }
    mapping = {"mapping_version": 2, "source_asset": SOURCE_VERSION, "source_sha256": source_before,
               "anatomical_structure_nodes": {}, "source_objects": {}}
    for group, result in exports.items():
        coverage(result["records"], result["bindings"], mapping["source_objects"], group, result["file"])
    mapping["groups"] = {
        "heart": [row["source_ref"] for row in reviewed["heart"]],
        "arteries": [row["source_ref"] for row in reviewed["arteries"]],
        "veins": [row["source_ref"] for row in reviewed["veins"]],
    }

    visual_review = render_visual_review(
        [candidate_dir / "heart.glb", candidate_dir / "vascular-network.glb"], work
    )
    preview(work, "cardiovascular-candidates-front", [exports["heart"]["coordinates"],
                                                       exports["vascular-network"]["coordinates"]])
    preview(work, "cardiovascular-candidates-side", [exports["heart"]["coordinates"],
                                                      exports["vascular-network"]["coordinates"]],
            horizontal=1)

    validation = {
        "status": "passed",
        "source_sha256": source_before,
        "inspection_csv_sha256": csv_before,
        "allowlist_sha256": allowlist_digest,
        "candidate_inventory": reviewed["counts"],
        "layers": {
            group: {
                "status": result["validation"]["status"],
                "placements": result["stats"]["nodes"],
                "placed_triangles": result["stats"]["placed_triangles"],
                "independent_selections": result["validation"]["independent_selections"],
                "max_vertex_distance_m": result["validation"]["max_vertex_distance_m"],
                "matched_oriented_triangles": result["validation"]["matched_oriented_triangles"],
                "landmarks": result["validation"]["landmarks"],
                "glb": result["stats"],
            }
            for group, result in exports.items()
        },
        "network_groups": {
            group: {"placements": len(rows), "triangles": sum(int(row["triangles"]) for row in rows)}
            for group, rows in (("arteries", reviewed["arteries"]), ("veins", reviewed["veins"]))
        },
        "visual_review": visual_review,
        "previews": ["cardiovascular-candidates-front.png", "cardiovascular-candidates-side.png"],
    }
    report["outputs"] = {
        group: {"asset": result["file"], "export_seconds": result["export_seconds"],
                "glb": result["stats"]}
        for group, result in exports.items()
    }
    report["visual_review"] = visual_review

    write_json(candidate_dir / "export-report.json", report)
    write_json(candidate_dir / "selection-mapping.json", mapping)
    write_json(candidate_dir / "validation-report.json", validation)
    summary = [
        "# Cardiovascular technical candidate validation", "",
        "**Status:** passed; internal feasibility only.", "",
        "| Asset/group | Placements | Triangles | Independent selections | Max vertex deviation (µm) |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for group, result in exports.items():
        row = result["validation"]
        summary.append(f"| {group} | {result['stats']['nodes']} | {result['stats']['placed_triangles']} | "
                       f"{row['independent_selections']} | {row['max_vertex_distance_m'] * 1e6:.6f} |")
    summary.extend(["", "| Network manifest group | Placements | Triangles |",
                    "| --- | ---: | ---: |"])
    for group, rows in (("Arteries", reviewed["arteries"]), ("Veins", reviewed["veins"])):
        summary.append(f"| {group} | {len(rows)} | {sum(int(row['triangles']) for row in rows)} |")
    summary.extend(["", "Visual-review images were written to the sibling working run directory:",
                    *[f"- {name}" for name in visual_review],
                    "", "No viewer integration, production release, clinical review or branch-level selection is approved."])
    (candidate_dir / "validation-report.md").write_text("\n".join(summary) + "\n", encoding="utf-8")

    asset_manifest = {
        "manifest_version": 1,
        "asset": SOURCE_VERSION,
        "source_sha256": source_before,
        "inspection_csv_sha256": csv_before,
        "allowlist_sha256": allowlist_digest,
        "scope": report["provenance"]["scope"],
        "coordinate_frame": COORDINATE_FRAME,
        "validation_status": validation["status"],
        "assets": {
            group: {
                "file": result["file"]["file"],
                "sha256": result["file"]["sha256"],
                "bytes": result["file"]["bytes"],
                "placements": result["stats"]["nodes"],
                "triangles": result["stats"]["placed_triangles"],
            }
            for group, result in exports.items()
        },
        "groups": {
            "arteries": {
                "asset": "vascular-network.glb",
                "source_objects": [row["source_object"] for row in reviewed["arteries"]],
                "placements": len(reviewed["arteries"]),
                "triangles": sum(int(row["triangles"]) for row in reviewed["arteries"]),
            },
            "veins": {
                "asset": "vascular-network.glb",
                "source_objects": [row["source_object"] for row in reviewed["veins"]],
                "placements": len(reviewed["veins"]),
                "triangles": sum(int(row["triangles"]) for row in reviewed["veins"]),
            },
        },
    }
    report["source_sha256_after"] = digest(source)
    report["inspection_csv_sha256_after"] = digest(inspection_csv)
    require(report["source_sha256_after"] == source_before, "Original Blender source changed during processing")
    require(report["inspection_csv_sha256_after"] == csv_before, "Cardiovascular inspection changed during processing")
    write_json(candidate_dir / "export-report.json", report)
    asset_manifest["files"] = [file_record(path) for path in sorted(candidate_dir.iterdir())
                               if path.name != "asset-manifest.json"]
    write_json(candidate_dir / "asset-manifest.json", asset_manifest)
    require(not output.exists(), f"Output appeared during processing: {output}")
    candidate_dir.rename(output)
    print(f"ATLAS_CARDIOVASCULAR_OK {output}", flush=True)
    print(f"ATLAS_VISUAL_REVIEW {work}", flush=True)


if __name__ == "__main__":
    run()
