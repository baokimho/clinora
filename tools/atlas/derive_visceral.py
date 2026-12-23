"""Extract reviewed, unchanged object placements from the private 15.2C visceral GLB."""

import argparse
import itertools
import json
import struct
import sys
import tempfile
from collections import Counter
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_baseline import SOURCE_DIGEST, SOURCE_VERSION, digest, file_record, preview, reference_files, write_json
from validate_baseline import (PAIR_TOLERANCE, POSITION_TOLERANCE, TRANSFORM_TOLERANCE, compare_landmark_layers,
                               glb_document, inspect_glb, read_reference_layer, require, validate_reimport)

SOURCE_LAYER = "visceral-systems"
BASELINE = "baseline-systems-confirmed"


def read_json(path):
    return json.loads(path.read_bytes())


def pack_subset(path, source, binary, node_indices):
    # This exact, flat baseline has packed accessors and plain materials. Refuse formats
    # whose dependencies or binary padding this extractor cannot account for.
    require(set(source) == {"asset", "scene", "scenes", "nodes", "meshes", "materials",
                            "accessors", "bufferViews", "buffers"}, "Unsupported source GLB resources")
    doc = {"asset": source["asset"], "scene": 0, "scenes": [{"name": path.stem, "nodes": []}]}
    sections = ("nodes", "meshes", "materials", "accessors", "bufferViews")
    indices = {section: {} for section in sections}
    payload = bytearray()
    doc.update({section: [] for section in sections})

    def keep(section, old):
        known = indices[section]
        require(type(old) is int and 0 <= old < len(source[section]), f"Invalid {section} index")
        if old in known:
            return known[old]
        item = source[section][old].copy()
        if section == "nodes":
            require(set(item) <= {"mesh", "name", "translation", "rotation", "scale", "matrix"},
                    "Unsupported source node dependency")
            item["mesh"] = keep("meshes", item["mesh"])
        elif section == "meshes":
            require(set(item) == {"name", "primitives"}, "Unsupported source mesh dependency")
            primitives = []
            for original in item["primitives"]:
                require(set(original) == {"attributes", "indices", "material"}
                        and set(original["attributes"]) == {"POSITION", "NORMAL"}, "Unsupported primitive")
                primitives.append({
                    "attributes": {name: keep("accessors", i) for name, i in original["attributes"].items()},
                    "indices": keep("accessors", original["indices"]),
                    "material": keep("materials", original["material"]),
                })
            item["primitives"] = primitives
        elif section == "materials":
            require(set(item) <= {"name", "doubleSided", "pbrMetallicRoughness"}
                    and set(item.get("pbrMetallicRoughness", {})) <=
                    {"baseColorFactor", "metallicFactor", "roughnessFactor"}, "Unsupported material resource")
        elif section == "accessors":
            require(set(item) <= {"bufferView", "componentType", "count", "type", "min", "max"}
                    and (item["type"], item["componentType"]) in
                    {("VEC3", 5126), ("SCALAR", 5123), ("SCALAR", 5125)}, "Unsupported packed accessor")
            size = 12 if item["type"] == "VEC3" else {5123: 2, 5125: 4}[item["componentType"]]
            require(item["count"] > 0 and item["count"] * size == source["bufferViews"][item["bufferView"]]["byteLength"],
                    "Buffer view contains bytes outside its accessor")
            item["bufferView"] = keep("bufferViews", item["bufferView"])
        else:
            require(set(item) == {"buffer", "byteLength", "byteOffset", "target"}
                    and item["buffer"] == 0, "Unsupported buffer view")
            start, length = item["byteOffset"], item["byteLength"]
            require(0 <= start < start + length <= len(binary), "Buffer view outside source GLB")
            payload.extend(bytes(-len(payload) % 4))
            item["byteOffset"] = len(payload)
            payload.extend(binary[start:start + length])
        known[old] = len(doc[section])
        doc[section].append(item)
        return known[old]

    doc["scenes"][0]["nodes"] = [keep("nodes", i) for i in node_indices]
    doc["buffers"] = [{"byteLength": len(payload)}]
    encoded = json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
    encoded += b" " * (-len(encoded) % 4)
    payload.extend(bytes(-len(payload) % 4))
    with path.open("xb") as file:
        file.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(encoded) + len(payload), len(encoded), b"JSON"))
        file.write(encoded)
        file.write(struct.pack("<I4s", len(payload), b"BIN\0"))
        file.write(payload)

    # The output must contain only the selected subgraph, with zero-filled alignment gaps.
    actual, data = glb_document(path)
    end = 0
    require(len(actual["accessors"]) == len(actual["bufferViews"]), "Ambiguous accessor ownership")
    for old, new in indices["bufferViews"].items():
        old_view, new_view = source["bufferViews"][old], actual["bufferViews"][new]
        start, size = new_view["byteOffset"], new_view["byteLength"]
        old_start = old_view["byteOffset"]
        require(0 <= start - end <= 3 and not any(data[end:start])
                and data[start:start + size] == binary[old_start:old_start + size], "Unexpected binary data")
        end = start + size
    require(end == len(data), "Unreferenced binary tail")


def validated_inputs(directory):
    return {name: reference_files(directory / name) for name in ("baseline", "baseline-muscular", BASELINE)}


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Checksum-verified original Blender file")
    parser.add_argument("--asset-root", type=Path, required=True, help="Z-Anatomy 1.0 exports directory")
    parser.add_argument("--working", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    root, output = args.asset_root.resolve(), args.output.resolve()
    require(output.parent == root and not output.exists(), "Output must be a new directory under the asset root")
    before = digest(args.input)
    require(before == SOURCE_DIGEST, "Unexpected Blender source revision")
    config_path = Path(__file__).with_name("visceral-allowlist.json")
    config = read_json(config_path)
    inputs = validated_inputs(root)
    require(inputs[BASELINE][0]["sha256"] == config["source_manifest_sha256"], "Unreviewed visceral manifest")
    base = root / BASELINE
    path = base / (SOURCE_LAYER + ".glb")
    doc, binary = glb_document(path)
    source_revision = digest(path)
    mapping = read_json(base / "selection-mapping.json")
    source_report = read_json(base / "export-report.json")
    source_layer = source_report["inspect_layers"][SOURCE_LAYER]
    require(not source_layer["runtime_external_resources"], "Unexpected source runtime dependency")
    records = {r["source_name"]: r for r in source_layer["records"]}
    by_name = {}
    for ref, entry in mapping["source_objects"].items():
        name = entry["source_object"]
        for node in entry["nodes"]:
            if node["layer"] == SOURCE_LAYER:
                require(name not in by_name and node["asset_revision"] == source_revision
                        and ref == f"z-anatomy-1.0:{before}:{name}", f"Ambiguous source reference: {name}")
                actual = doc["nodes"][node["node_index"]]
                require(actual["name"] == node["node_name"] == records[name]["node"]
                        and actual["mesh"] == node["mesh_index"], f"Source mapping differs: {name}")
                by_name[name] = (ref, entry, node)
    require(len(by_name) == len(doc["nodes"])
            and {row[2]["node_index"] for row in by_name.values()} == set(doc["scenes"][0]["nodes"]),
            "Incomplete source mapping")
    selected = [name for layer in config["layers"].values() for name in layer["objects"]]
    require(len(selected) == len(set(selected)) and set(selected) <= by_name.keys()
            and config["exclusions"].keys() <= by_name.keys() - set(selected), "Unknown or ambiguous allowlist entry")

    args.working.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="visceral-", dir=args.working))
    candidate = work / "candidate"
    candidate.mkdir()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    require(bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False) == {"FINISHED"},
            "Could not import approved visceral reference")
    source_objects = {obj.name: obj for obj in bpy.context.scene.objects}
    require(set(source_objects) == {v[2]["node_name"] for v in by_name.values()}, "Source import mapping differs")
    # Blender shares object names across scenes. Leave the mapped names free for reimport.
    for name, obj in source_objects.items():
        obj.name = "Reference " + name
    report = {"source_asset": SOURCE_VERSION, "source_sha256_before": before, "parent_asset": file_record(path),
              "allowlist": file_record(config_path), "coordinate_frame": source_report["coordinate_frame"],
              "provenance": source_report["provenance"], "verified_reference_files": inputs,
              "external_runtime_dependencies": [], "inspect_layers": {}}
    derived_mapping = {"mapping_version": 2, "source_asset": SOURCE_VERSION, "source_sha256": before,
                       "anatomical_structure_nodes": {}, "source_objects": {}}
    validation = {"status": "passed", "vertex_tolerance_m": POSITION_TOLERANCE,
                  "pair_tolerance_m": PAIR_TOLERANCE, "transform_component_tolerance": TRANSFORM_TOLERANCE,
                  "layers": {}, "relative_landmark_offsets": {}, "previews": []}
    landmarks, projections = {}, {}

    for layer, policy in config["layers"].items():
        names = sorted(policy["objects"], key=lambda name: by_name[name][2]["node_index"])
        output_file = candidate / (layer + ".glb")
        expected = {}
        for name in names:
            _, _, placement = by_name[name]
            record = records[name]
            require(record["status"] == "included" and record["type"] == "MESH"
                    and not record["parent"] and not record["constraints"]
                    and all(m["type"] == "SUBSURF" and not m["object_dependencies"] for m in record["modifiers"]),
                    f"Review required for source dependencies: {name}")
            obj = source_objects[placement["node_name"]]
            expected[placement["node_name"]] = {
                "source_name": name, "mesh": obj.data, "matrix": obj.matrix_world.copy(),
                "materials": Counter({m["material"]: m["triangles"] for m in record["evaluated_material_triangles"]}),
            }
        pack_subset(output_file, doc, binary, [by_name[name][2]["node_index"] for name in names])
        bindings, stats = inspect_glb(output_file, expected)
        results, landmarks[layer], projections[layer] = validate_reimport(output_file, expected, policy["landmarks"])
        file = file_record(output_file)
        validation["layers"][layer] = {"status": "passed", "selection_verified": len(results),
                                       "max_vertex_distance_m": max(r["max_vertex_distance_m"] for r in results.values()),
                                       "nodes": results, "landmarks": landmarks[layer], "glb": stats}
        report["inspect_layers"][layer] = {"members": names, "output": file, "glb": stats,
                                          "baked_source_modifiers": {name: records[name]["modifiers"]
                                                                     for name in names if records[name]["modifiers"]}}
        for name in names:
            ref, entry, parent = by_name[name]
            node_name = parent["node_name"]
            derived_mapping["source_objects"][ref] = {**entry, "layers": [layer], "parent_placement": parent,
                "nodes": [{"layer": layer, "asset_revision": file["sha256"], "asset": file["file"],
                           "node_name": node_name, **bindings[node_name]}]}

    report["excluded_placements"] = [
        {"source_ref": ref, "source_object": name, "parent_placement": node,
         "source_collection_paths": entry["source_collection_paths"],
         "reason": config["exclusions"].get(name, "Outside the reviewed object allowlists"),
         "other_layer_associations": [p for p in entry["nodes"] if p["layer"] != SOURCE_LAYER]}
        for name, (ref, entry, node) in sorted(by_name.items()) if name not in selected
    ]
    for layer, reference in config["references"].items():
        directory = root / reference["directory"]
        original = read_json(directory / "selection-mapping.json")["source_objects"]
        bindings = {entry["source_object"]: node["node_name"] for entry in original.values()
                    for node in entry["nodes"] if node["layer"] == layer}
        anchors = read_json(directory / "validation-report.json")["layers"][layer]["landmarks"]
        requested = {region: anchors[key] for region, key in reference["landmarks"].items()}
        landmarks[layer], projections[layer], _ = read_reference_layer(
            directory / (layer + ".glb"), bindings, requested, {})
    for first, second in itertools.combinations(landmarks, 2):
        if first in config["layers"]:
            validation["relative_landmark_offsets"][f"{first} / {second}"] = compare_landmark_layers(
                landmarks[first], landmarks[second])
    for label, axis, reverse, crop in (
        ("front", 0, False, (-.34, .34, .70, 1.61)),
        ("side", 1, True, (-.34, .34, .70, 1.61)),
    ):
        validation["previews"].append(preview(work, label, [projections[layer] for layer in
                                       (*config["references"], *config["layers"])], axis, reverse, crop))

    report["source_sha256_after"] = digest(args.input)
    require(report["source_sha256_after"] == before and validated_inputs(root) == inputs, "Baseline inputs changed")
    write_json(candidate / "export-report.json", report)
    write_json(candidate / "selection-mapping.json", derived_mapping)
    write_json(candidate / "validation-report.json", validation)
    summary = ["# Derived visceral validation", "", "Passed in factory-startup Blender.",
               "", "| Layer | Independent selections | Placed triangles | Max vertex deviation (µm) |",
               "| --- | ---: | ---: | ---: |"]
    for layer, entry in validation["layers"].items():
        summary.append(f"| {layer} | {entry['selection_verified']} | {entry['glb']['placed_triangles']} | "
                       f"{entry['max_vertex_distance_m'] * 1e6:.6f} |")
    offset = max(row["offset_delta_m"] for pair in validation["relative_landmark_offsets"].values()
                 for row in pair.values())
    summary.extend(["", f"Largest regional offset deviation: {offset * 1e6:.6f} µm."])
    (candidate / "validation-report.md").write_text("\n".join(summary) + "\n", encoding="utf-8")
    write_json(candidate / "asset-manifest.json", {
        "manifest_version": 1, "asset": SOURCE_VERSION, "source_sha256": before, "parent_glb_sha256": source_revision,
        "scope": report["provenance"]["scope"], "coordinate_frame": report["coordinate_frame"],
        "validation_status": validation["status"], "files": [file_record(f) for f in sorted(candidate.iterdir())],
    })
    require(not output.exists(), f"Output already exists: {output}")
    candidate.rename(output)
    print(f"ATLAS_VISCERAL_OK {output}")


if __name__ == "__main__":
    run()
