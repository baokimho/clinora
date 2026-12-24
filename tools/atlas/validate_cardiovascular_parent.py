"""Compare cardiovascular candidates with the parent GLB and viewer-layer revisions."""

import argparse
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from derive_cardiovascular import load_reviewed_candidates
from export_baseline import SOURCE_DIGEST, SOURCE_VERSION, digest
from validate_baseline import (
    PAIR_TOLERANCE, POSITION_TOLERANCE, TRANSFORM_TOLERANCE, compare_landmark_layers,
    glb_document, read_reference_layer, require,
)

PARENT_CARDIOVASCULAR_SHA256 = "6a9db3f959d2b0274db8fbe408ef447a3ccb5572f091f6e65a674e924ffbfeac"
COMPONENT_FORMATS = {
    5120: "i1",
    5121: "u1",
    5122: "<i2",
    5123: "<u2",
    5125: "<u4",
    5126: "<f4",
}
ACCESSOR_WIDTHS = {
    "SCALAR": 1,
    "VEC2": 2,
    "VEC3": 3,
    "VEC4": 4,
    "MAT2": 4,
    "MAT3": 9,
    "MAT4": 16,
}


def read_json(path):
    require(path.is_file(), f"Missing validation input: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def verify_manifest(directory):
    manifest = read_json(directory / "asset-manifest.json")
    require(manifest["source_sha256"] == SOURCE_DIGEST, f"Source revision mismatch: {directory.name}")
    require(manifest["validation_status"] == "passed", f"Unvalidated asset directory: {directory.name}")
    checked, glbs = [], {}
    filenames = set()
    for record in manifest["files"]:
        filename = record["file"]
        require(filename not in filenames, f"Duplicate manifest file entry: {directory.name}/{filename}")
        filenames.add(filename)
        path = directory / filename
        require(path.is_file(), f"Missing manifest file: {path}")
        actual_size = path.stat().st_size
        actual_sha = digest(path)
        require(actual_size == record["bytes"] and actual_sha == record["sha256"],
                f"Manifest checksum or size mismatch: {path}")
        checked.append({"file": filename, "bytes": actual_size, "sha256": actual_sha})
        if filename.lower().endswith(".glb"):
            glbs[filename] = actual_sha
    return manifest, checked, glbs


def verify_viewer_revisions(repo, asset_root, glb_hashes):
    config_path = repo / "prototypes" / "atlas" / "src" / "layers.ts"
    text = config_path.read_text(encoding="utf-8")
    pattern = re.compile(
        r"\{\s*id:\s*'([^']+)',\s*label:\s*'[^']+',\s*directory:\s*'([^']+)',"
        r"\s*defaultVisible:\s*(?:true|false),\s*revision:\s*'([0-9a-f]{64})'\s*\}",
        re.MULTILINE,
    )
    configured = {layer: (directory, revision) for layer, directory, revision in pattern.findall(text)}
    expected = {
        "muscular-system": ("baseline-muscular", "muscular-system.glb"),
        "skeletal-system": ("baseline", "skeletal-system.glb"),
        "muscular-insertions": ("baseline-muscular", "muscular-insertions.glb"),
        "respiratory-system": ("derived-visceral", "respiratory-system.glb"),
        "digestive-system": ("derived-visceral", "digestive-system.glb"),
        "urinary-system": ("derived-visceral", "urinary-system.glb"),
    }
    revisions = {}
    for layer, (directory, filename) in expected.items():
        require(layer in configured and configured[layer][0] == directory,
                f"Unexpected current viewer asset directory for {layer}")
        revision = glb_hashes[directory][filename]
        require(configured[layer][1] == revision,
                f"Current viewer revision differs from its manifest-pinned GLB: {layer}")
        require(digest(asset_root / directory / filename) == revision,
                f"Current viewer GLB checksum mismatch: {layer}")
        revisions[layer] = {"directory": directory, "file": filename, "sha256": revision}
    return revisions


def entries_for_asset(mapping, filename, revision):
    entries = {}
    node_names = set()
    for source_ref, entry in mapping["source_objects"].items():
        expected_layer = Path(filename).stem
        nodes = [
            node for node in entry.get("nodes", [])
            if node.get("asset", node.get("layer")) in {filename, expected_layer}
        ]
        if not nodes:
            continue
        require(len(nodes) == 1, f"Expected exactly one {filename} node for {source_ref}")
        node = nodes[0]
        if node.get("asset_revision"):
            require(node["asset_revision"] == revision, f"Stale asset revision in mapping for {source_ref}")
        else:
            require("asset" not in node and node.get("layer") == expected_layer,
                    f"Unpinned mapping does not identify {filename}: {source_ref}")
        require(node["node_name"] not in node_names, f"Duplicate mapped node: {node['node_name']}")
        node_names.add(node["node_name"])
        entries[source_ref] = {
            "source_ref": source_ref,
            "source_object": entry["source_object"],
            "source_mesh": entry.get("source_mesh"),
            "source_object_type": entry.get("source_object_type"),
            "node_name": node["node_name"],
            "node_index": node["node_index"],
            "mesh_index": node["mesh_index"],
            "layer": node["layer"],
            "asset": node.get("asset", filename),
        }
    return entries


def gltf_node_matrix(node):
    if "matrix" in node:
        return np.asarray(node["matrix"], dtype=np.float64).reshape((4, 4), order="F")

    translation = np.asarray(node.get("translation", (0, 0, 0)), dtype=np.float64)
    x, y, z, w = node.get("rotation", (0, 0, 0, 1))
    scale = np.asarray(node.get("scale", (1, 1, 1)), dtype=np.float64)
    rotation = np.asarray([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ], dtype=np.float64)
    matrix = np.eye(4, dtype=np.float64)
    matrix[:3, :3] = rotation * scale[np.newaxis, :]
    matrix[:3, 3] = translation
    return matrix


def read_accessor(doc, binary, index):
    entry = doc["accessors"][index]
    require("sparse" not in entry and entry["componentType"] in COMPONENT_FORMATS,
            "Unsupported sparse or component-type accessor")
    require(entry["type"] in ACCESSOR_WIDTHS and entry["count"] > 0,
            "Unsupported or empty GLB accessor")
    view = doc["bufferViews"][entry["bufferView"]]
    require(view["buffer"] == 0, "GLB accessor references an unexpected buffer")
    dtype = np.dtype(COMPONENT_FORMATS[entry["componentType"]])
    width = ACCESSOR_WIDTHS[entry["type"]]
    start = view.get("byteOffset", 0)
    offset = entry.get("byteOffset", 0)
    stride = view.get("byteStride", dtype.itemsize * width)
    end = offset + (entry["count"] - 1) * stride + dtype.itemsize * width
    require(start >= 0 and offset >= 0 and stride >= dtype.itemsize * width
            and end <= view["byteLength"] and start + view["byteLength"] <= len(binary),
            "GLB accessor lies outside its buffer view")
    values = np.ndarray(
        (entry["count"], width), dtype=dtype, buffer=binary,
        offset=start + offset, strides=(stride, dtype.itemsize),
    )
    descriptor = (entry["componentType"], entry["type"], entry.get("normalized", False), entry["count"])
    return values, descriptor


def material_record(doc, primitive):
    if "material" not in primitive:
        return None
    material = doc["materials"][primitive["material"]]
    return json.dumps(material, sort_keys=True, separators=(",", ":"))


def check_asset_nodes(path, mapping, filename, revision):
    entries = entries_for_asset(mapping, filename, revision)
    doc, binary = glb_document(path)
    nodes = doc["nodes"]
    root_nodes = doc["scenes"][doc.get("scene", 0)]["nodes"]
    require(sorted(root_nodes) == list(range(len(nodes))), f"Unexpected GLB node hierarchy: {filename}")
    require(len(nodes) == len(entries), f"GLB node count differs from mapping: {filename}")
    entries_by_name = {entry["node_name"]: entry for entry in entries.values()}
    nodes_by_name = {}
    for index, node in enumerate(nodes):
        name = node.get("name")
        require(name and name not in nodes_by_name and "mesh" in node and not node.get("children"),
                f"Missing, duplicate, or non-root GLB node: {filename}/{name}")
        require(name in entries_by_name, f"Unmapped GLB node: {filename}/{name}")
        entry = entries_by_name[name]
        require(entry["node_index"] == index and entry["mesh_index"] == node["mesh"],
                f"Selection mapping index mismatch: {filename}/{name}")
        nodes_by_name[name] = (node, gltf_node_matrix(node))
    return entries, doc, binary, nodes_by_name


def primitive_data(doc, binary, mesh_index, cache):
    if mesh_index in cache:
        return cache[mesh_index]
    mesh = doc["meshes"][mesh_index]
    primitives = []
    for primitive in mesh["primitives"]:
        require(primitive.get("mode", 4) == 4, "Only triangle primitives are supported")
        attributes = {
            semantic: read_accessor(doc, binary, accessor_index)
            for semantic, accessor_index in primitive["attributes"].items()
        }
        require("POSITION" in attributes and "NORMAL" in attributes,
                "GLB primitive lacks positions or normals")
        positions, position_descriptor = attributes["POSITION"]
        normals, normal_descriptor = attributes["NORMAL"]
        indices, index_descriptor = read_accessor(doc, binary, primitive["indices"])
        indices = indices.reshape(-1)
        require(position_descriptor[1] == "VEC3" and position_descriptor[0] == 5126
                and normal_descriptor[1] == "VEC3" and normal_descriptor[0] == 5126
                and len(positions) == len(normals), "Unexpected position or normal attribute")
        require(index_descriptor[1] == "SCALAR" and index_descriptor[0] in {5121, 5123, 5125}
                and len(indices) % 3 == 0 and (not len(indices) or int(indices.max()) < len(positions)),
                "Invalid triangle index accessor")
        primitives.append({
            "attributes": attributes,
            "indices": indices,
            "material": material_record(doc, primitive),
            "triangles": len(indices) // 3,
        })
    cache[mesh_index] = primitives
    return primitives


def world_positions(values, matrix):
    values = values.astype(np.float64)
    return values @ matrix[:3, :3].T + matrix[:3, 3]


def world_normals(values, matrix):
    transform = np.linalg.inv(matrix[:3, :3])
    normals = values.astype(np.float64) @ transform
    lengths = np.linalg.norm(normals, axis=1)
    require(np.all(lengths > 1e-12), "Degenerate transformed normal")
    return normals / lengths[:, np.newaxis]


def compare_placement(parent, candidate, parent_doc, parent_binary, candidate_doc, candidate_binary,
                      parent_nodes, candidate_nodes, parent_cache, candidate_cache):
    parent_node, parent_matrix = parent_nodes[parent["node_name"]]
    candidate_node, candidate_matrix = candidate_nodes[candidate["node_name"]]
    transform_delta = float(np.max(np.abs(parent_matrix - candidate_matrix)))
    require(transform_delta <= TRANSFORM_TOLERANCE,
            f"World transform differs for {parent['source_object']}: {transform_delta} m")
    require(np.sign(np.linalg.det(parent_matrix[:3, :3]))
            == np.sign(np.linalg.det(candidate_matrix[:3, :3])),
            f"Mirrored transform parity differs for {parent['source_object']}")

    parent_primitives = primitive_data(parent_doc, parent_binary, parent_node["mesh"], parent_cache)
    candidate_primitives = primitive_data(candidate_doc, candidate_binary, candidate_node["mesh"],
                                          candidate_cache)
    require(len(parent_primitives) == len(candidate_primitives),
            f"Primitive count differs for {parent['source_object']}")
    max_position_delta = 0.0
    max_normal_delta = 0.0
    triangles = 0
    for old, new in zip(parent_primitives, candidate_primitives):
        require(old["material"] == new["material"],
                f"Material assignment or definition differs for {parent['source_object']}")
        require(set(old["attributes"]) == set(new["attributes"]),
                f"Mesh attribute set differs for {parent['source_object']}")
        for semantic in old["attributes"]:
            old_values, old_descriptor = old["attributes"][semantic]
            new_values, new_descriptor = new["attributes"][semantic]
            require(old_descriptor == new_descriptor and old_values.shape == new_values.shape,
                    f"Mesh attribute layout differs for {parent['source_object']}:{semantic}")
            if semantic == "POSITION":
                delta = np.linalg.norm(
                    world_positions(old_values, parent_matrix) - world_positions(new_values, candidate_matrix),
                    axis=1,
                )
                max_position_delta = max(max_position_delta, float(delta.max()))
            elif semantic == "NORMAL":
                delta = np.linalg.norm(
                    world_normals(old_values, parent_matrix) - world_normals(new_values, candidate_matrix),
                    axis=1,
                )
                max_normal_delta = max(max_normal_delta, float(delta.max()))
            else:
                require(np.array_equal(old_values, new_values),
                        f"Mesh attribute differs for {parent['source_object']}:{semantic}")
        require(np.array_equal(old["indices"], new["indices"]),
                f"Triangle indices or winding differ for {parent['source_object']}")
        require(old["triangles"] == new["triangles"],
                f"Triangle count differs for {parent['source_object']}")
        triangles += old["triangles"]
    require(max_position_delta <= POSITION_TOLERANCE,
            f"Vertex deviation exceeds tolerance for {parent['source_object']}: {max_position_delta} m")
    require(max_normal_delta <= 0.002,
            f"World normal deviation exceeds 0.002 for {parent['source_object']}: {max_normal_delta}")
    return {
        "source_ref": parent["source_ref"],
        "source_object": parent["source_object"],
        "source_mesh": parent["source_mesh"],
        "parent_node_index": parent["node_index"],
        "parent_mesh_index": parent["mesh_index"],
        "candidate_asset": candidate["asset"],
        "candidate_node_index": candidate["node_index"],
        "candidate_mesh_index": candidate["mesh_index"],
        "triangles": triangles,
        "max_world_vertex_deviation_m": max_position_delta,
        "max_world_normal_deviation": max_normal_delta,
        "max_world_transform_component_deviation": transform_delta,
        "triangle_indices_and_winding_exact": True,
        "material_assignments_and_definitions_exact": True,
    }


def shared_mesh_groups(entries):
    by_mesh = defaultdict(set)
    for source_ref, entry in entries.items():
        by_mesh[(entry.get("asset"), entry["mesh_index"])].add(source_ref)
    return {frozenset(refs) for refs in by_mesh.values() if len(refs) > 1}


def rows_for_keys(landmarks, keys):
    selected = {}
    for key in keys:
        require(key in landmarks and landmarks[key], f"Missing verified landmark group: {key}")
        selected[key] = landmarks[key]
    return selected


def rekey_landmarks(landmarks, aliases):
    return {new: landmarks[old] for new, old in aliases.items()}


def pair_alignment(name, first, second, first_names, second_names):
    offsets = compare_landmark_layers(first, second)
    measurements = []
    for region, values in offsets.items():
        measurements.append({
            "region": region,
            "first_source_objects": first_names[region],
            "second_source_objects": second_names[region],
            **values,
        })
    return {
        "pair": name,
        "method": "Compare each source-relative landmark offset with the same points remeasured from both checksum-verified GLBs.",
        "measurement_count": len(measurements),
        "max_offset_deviation_m": max(row["offset_delta_m"] for row in measurements),
        "tolerance_m": PAIR_TOLERANCE,
        "measurements": measurements,
    }


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True, help="Checksum-pinned original Blender source")
    parser.add_argument("--inspection", type=Path, required=True, help="Directory containing the reviewed CSV")
    parser.add_argument("--asset-root", type=Path, required=True, help="Versioned z-anatomy-1.0 export directory")
    parser.add_argument("--candidate", type=Path, required=True, help="Accepted Cardiovascular candidate directory")
    parser.add_argument("--output", type=Path, required=True, help="New JSON report path under Clinora-Assets/working")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

    require(bpy.app.background and bpy.app.version[:2] == (5, 3)
            and "--factory-startup" in sys.argv and "--disable-autoexec" in sys.argv,
            "Run Blender 5.3 in background with --factory-startup --disable-autoexec")
    root = Path(__file__).resolve().parents[2] / "Clinora-Assets"
    source = args.input.resolve(strict=True)
    inspection = args.inspection.resolve(strict=True)
    asset_root = args.asset_root.resolve(strict=True)
    candidate_dir = args.candidate.resolve(strict=True)
    output = args.output.resolve()
    require(source.is_relative_to(root / "originals"), "Source must stay under Clinora-Assets/originals")
    require(inspection.is_relative_to(root / "working"), "Inspection evidence must stay under Clinora-Assets/working")
    require(asset_root == (root / "exports" / "z-anatomy-1.0").resolve(),
            "Use the versioned z-anatomy-1.0 export root")
    require(candidate_dir.is_relative_to(root / "exports"), "Candidate must stay under Clinora-Assets/exports")
    require(output.is_relative_to(root / "working") and output.parent.is_dir() and not output.exists(),
            "Validation report must use a new path under Clinora-Assets/working")
    require(digest(source) == SOURCE_DIGEST, "Unexpected original Blender source revision")

    inspection_csv = inspection / "cardiovascular-placements.csv"
    config_path = Path(__file__).with_name("cardiovascular-allowlist.json")
    config = read_json(config_path)
    config_sha = digest(config_path)
    reviewed = load_reviewed_candidates(inspection_csv, config)
    csv_sha = digest(inspection_csv)
    require(csv_sha == config["inspection_csv_sha256"], "Inspection CSV checksum differs from allowlist")

    directories = {
        "baseline-systems": asset_root / "baseline-systems",
        "baseline-systems-confirmed": asset_root / "baseline-systems-confirmed",
        "baseline": asset_root / "baseline",
        "baseline-muscular": asset_root / "baseline-muscular",
        "derived-visceral": asset_root / "derived-visceral",
        "candidate": candidate_dir,
    }
    manifests, manifest_checks, glb_hashes = {}, {}, {}
    for name, directory in directories.items():
        manifests[name], manifest_checks[name], glb_hashes[name] = verify_manifest(directory)
    viewer_revisions = verify_viewer_revisions(Path(__file__).resolve().parents[2],
                                               asset_root, glb_hashes)

    parent_dir = directories["baseline-systems-confirmed"]
    parent_glb = parent_dir / "cardiovascular-system.glb"
    parent_sha = glb_hashes["baseline-systems-confirmed"]["cardiovascular-system.glb"]
    require(parent_sha == PARENT_CARDIOVASCULAR_SHA256, "Parent Cardiovascular GLB differs from approved revision")
    candidate_manifest = manifests["candidate"]
    require(candidate_manifest["source_sha256"] == SOURCE_DIGEST
            and candidate_manifest["inspection_csv_sha256"] == csv_sha
            and candidate_manifest["allowlist_sha256"] == config_sha,
            "Candidate manifest provenance differs from the current source, inspection, or allowlist")

    parent_mapping = read_json(parent_dir / "selection-mapping.json")
    candidate_mapping = read_json(candidate_dir / "selection-mapping.json")
    require(parent_mapping["source_sha256"] == candidate_mapping["source_sha256"] == SOURCE_DIGEST,
            "Selection mappings do not pin the expected source revision")
    parent_entries = entries_for_asset(parent_mapping, "cardiovascular-system.glb", parent_sha)
    parent_refs = set(parent_entries)
    candidate_assets = {
        "heart": ("heart.glb", candidate_manifest["assets"]["heart"]["sha256"]),
        "vascular-network": ("vascular-network.glb",
                             candidate_manifest["assets"]["vascular-network"]["sha256"]),
    }
    candidate_entries = {}
    candidate_glb_data = {}
    candidate_nodes = {}
    for group, (filename, revision) in candidate_assets.items():
        path = candidate_dir / filename
        require(glb_hashes["candidate"][filename] == revision,
                f"Candidate manifest asset digest mismatch: {filename}")
        entries, doc, binary, nodes = check_asset_nodes(path, candidate_mapping, filename, revision)
        candidate_entries[group] = entries
        candidate_glb_data[group] = (doc, binary)
        candidate_nodes[group] = nodes

    candidate_refs = set(candidate_mapping["source_objects"])
    expected_rows = {row["source_ref"]: row for row in reviewed["candidates"]}
    expected_refs = set(expected_rows)
    with inspection_csv.open(encoding="utf-8-sig", newline="") as stream:
        inspected_refs = {row["source_ref"] for row in csv.DictReader(stream)}
    require(parent_refs == inspected_refs,
            "Parent mapping does not cover the complete inspected placement inventory")
    require(candidate_refs == expected_refs, "Candidate mapping membership differs from the approved allowlist")
    require(candidate_refs <= parent_refs, "Candidate contains a source reference absent from its parent GLB")
    require(len(parent_refs - candidate_refs) == 34, "Unexpected number of excluded parent placements")
    require(len(reviewed["heart"]) == 19 and len(reviewed["arteries"]) == 283
            and len(reviewed["veins"]) == 131, "Unexpected logical group membership")

    expected_groups = {
        "heart": {row["source_ref"] for row in reviewed["heart"]},
        "arteries": {row["source_ref"] for row in reviewed["arteries"]},
        "veins": {row["source_ref"] for row in reviewed["veins"]},
    }
    require({key: set(value) for key, value in candidate_mapping["groups"].items()} == expected_groups,
            "Selection mapping groups differ from approved inspection membership")
    ref_groups = {ref: group for group, refs in expected_groups.items() for ref in refs}
    for source_ref, candidate_entry in candidate_mapping["source_objects"].items():
        row = expected_rows[source_ref]
        parent_entry = parent_mapping["source_objects"][source_ref]
        require(candidate_entry["source_object"] == row["source_object"]
                == parent_entry["source_object"]
                and candidate_entry.get("source_mesh") == parent_entry.get("source_mesh"),
                f"Source identity or mesh provenance differs for {source_ref}")
        parent_node = next(node for node in parent_entry["nodes"]
                           if node["asset"] == "cardiovascular-system.glb")
        candidate_node = candidate_entry["nodes"][0]
        require(parent_entry.get("source_object_type") == "MESH",
                f"Non-mesh source entered candidate: {source_ref}")
        expected_asset = "heart.glb" if ref_groups[source_ref] == "heart" else "vascular-network.glb"
        require(candidate_node["asset"] == expected_asset,
                f"Incorrect asset ownership for {source_ref}")
        require(candidate_node["layer"] == ("heart" if expected_asset == "heart.glb"
                                             else "vascular-network"),
                f"Incorrect logical layer for {source_ref}")
        require(candidate_node["node_name"] == parent_node["node_name"],
                f"Technical source node identity changed for {source_ref}")

    parent_entries_checked, parent_doc, parent_binary, parent_nodes = check_asset_nodes(
        parent_glb, parent_mapping, "cardiovascular-system.glb", parent_sha
    )
    require(set(parent_entries_checked) == parent_refs, "Parent node mapping changed while loading GLB")
    parent_cache, candidate_caches = {}, {group: {} for group in candidate_assets}
    placement_results, group_triangles = [], Counter()
    parent_grouped = {group: {} for group in expected_groups}
    candidate_grouped = {group: {} for group in expected_groups}
    max_vertex_deviation = max_normal_deviation = max_transform_deviation = 0.0
    for source_ref in sorted(candidate_refs):
        group = ref_groups[source_ref]
        parent_entry = parent_entries[source_ref]
        candidate_entry = candidate_mapping["source_objects"][source_ref]
        candidate_node = candidate_entry["nodes"][0]
        candidate_row = {
            "source_ref": source_ref,
            "source_object": candidate_entry["source_object"],
            "source_mesh": candidate_entry.get("source_mesh"),
            "node_name": candidate_node["node_name"],
            "node_index": candidate_node["node_index"],
            "mesh_index": candidate_node["mesh_index"],
            "asset": candidate_node["asset"],
        }
        candidate_group = "heart" if group == "heart" else "vascular-network"
        doc, binary = candidate_glb_data[candidate_group]
        result = compare_placement(
            parent_entry, candidate_row, parent_doc, parent_binary, doc, binary,
            parent_nodes, candidate_nodes[candidate_group], parent_cache,
            candidate_caches[candidate_group],
        )
        result["logical_group"] = group
        placement_results.append(result)
        group_triangles[group] += result["triangles"]
        parent_grouped[group][source_ref] = parent_entry
        candidate_grouped[group][source_ref] = candidate_row
        max_vertex_deviation = max(max_vertex_deviation, result["max_world_vertex_deviation_m"])
        max_normal_deviation = max(max_normal_deviation, result["max_world_normal_deviation"])
        max_transform_deviation = max(max_transform_deviation,
                                      result["max_world_transform_component_deviation"])

    require(len(placement_results) == 433 and sum(group_triangles.values()) == 1_164_789,
            "Direct parent/candidate geometry totals differ from the approved inventory")
    require(group_triangles == Counter({
        "heart": 148_219, "arteries": 592_058, "veins": 424_512,
    }), f"Unexpected direct triangle counts by logical group: {group_triangles}")
    candidate_parent_entries = {ref: parent_entries[ref] for ref in candidate_refs}
    require(shared_mesh_groups(candidate_parent_entries)
            == shared_mesh_groups(candidate_grouped["heart"] | candidate_grouped["arteries"]
                                   | candidate_grouped["veins"]),
            "Shared source-mesh ownership differs between parent and candidate")

    parent_validation = read_json(parent_dir / "validation-report.json")
    require(parent_validation.get("status") == "passed"
            and parent_validation["layers"]["cardiovascular-system"]["status"] == "passed",
            "Parent Cardiovascular validation report did not pass")
    parent_export = read_json(parent_dir / "export-report.json")
    parent_layer = parent_export["inspect_layers"]["cardiovascular-system"]
    require(parent_export.get("source_sha256_before") == SOURCE_DIGEST
            and parent_export.get("source_sha256_after") == SOURCE_DIGEST,
            "Parent export report does not pin the verified source revision")
    curve_records = [row for row in parent_layer["records"] if row.get("type") == "CURVE"]
    aggregate_curves = [row for row in curve_records
                        if row.get("source_name") in {"Vascular system-blue", "Vascular system-red"}]
    aggregate_splines = sum(len(row.get("curve", {}).get("splines", [])) for row in aggregate_curves)
    require({row["source_name"] for row in aggregate_curves}
            == {"Vascular system-blue", "Vascular system-red"} and aggregate_splines == 598,
            "The two unresolved aggregate curves or their 598 spline count differ from parent evidence")
    require(not {row["source_name"] for row in aggregate_curves}
            & {entry["source_object"] for entry in candidate_mapping["source_objects"].values()},
            "An unresolved aggregate curve entered candidate mapping")
    parent_source_types = Counter(entry.get("source_object_type")
                                  for entry in parent_mapping["source_objects"].values()
                                  if any(node.get("asset") == "cardiovascular-system.glb"
                                         for node in entry.get("nodes", [])))

    candidate_report = read_json(candidate_dir / "validation-report.json")
    require(candidate_report.get("status") == "passed"
            and candidate_report.get("source_sha256") == SOURCE_DIGEST
            and candidate_report.get("inspection_csv_sha256") == csv_sha
            and candidate_report.get("allowlist_sha256") == config_sha,
            "Candidate validation report provenance or status is invalid")
    candidate_export = read_json(candidate_dir / "export-report.json")
    require(candidate_export.get("source_sha256_before") == SOURCE_DIGEST
            and candidate_export.get("source_sha256_after") == SOURCE_DIGEST
            and candidate_export.get("source_inspection", {}).get("sha256") == csv_sha
            and candidate_export.get("source_inspection", {}).get("allowlist_sha256") == config_sha,
            "Candidate export report does not pin the verified source and inspection")
    recorded_tools = candidate_export.get("tools_sha256", {})
    tool_revision_checks = []
    for name in ("derive_cardiovascular.py", "export_baseline.py",
                 "validate_baseline.py", "cardiovascular-allowlist.json"):
        recorded_sha = recorded_tools.get(name)
        current_sha = digest(Path(__file__).with_name(name))
        require(isinstance(recorded_sha, str) and len(recorded_sha) == 64,
                f"Candidate export report lacks a tool revision digest: {name}")
        tool_revision_checks.append({
            "tool": name,
            "recorded_sha256": recorded_sha,
            "current_sha256": current_sha,
            "matches": recorded_sha == current_sha,
        })
    validation_sources = {
        "candidate-heart": (
            candidate_dir / "heart.glb", candidate_mapping, "heart.glb",
            candidate_report["layers"]["heart"], ["heart"],
        ),
        "candidate-network": (
            candidate_dir / "vascular-network.glb", candidate_mapping, "vascular-network.glb",
            candidate_report["layers"]["vascular-network"],
            ["head", "neck", "upper-limb", "abdomen", "thigh", "lower-leg", "foot"],
        ),
        "skeletal": (
            directories["baseline"] / "skeletal-system.glb",
            read_json(directories["baseline"] / "selection-mapping.json"), "skeletal-system.glb",
            read_json(directories["baseline"] / "validation-report.json")["layers"]["skeletal-system"],
            ["head", "left-foot", "left-shoulder", "right-shoulder"],
        ),
        "muscular": (
            directories["baseline-muscular"] / "muscular-system.glb",
            read_json(directories["baseline-muscular"] / "selection-mapping.json"), "muscular-system.glb",
            read_json(directories["baseline-muscular"] / "validation-report.json")["layers"]["muscular-system"],
            ["head", "neck", "upper-arm", "forearm", "thigh", "lower-leg", "left-foot"],
        ),
        "respiratory": (
            directories["derived-visceral"] / "respiratory-system.glb",
            read_json(directories["derived-visceral"] / "selection-mapping.json"), "respiratory-system.glb",
            read_json(directories["derived-visceral"] / "validation-report.json")["layers"]["respiratory-system"],
            ["neck", "chest"],
        ),
        "digestive": (
            directories["derived-visceral"] / "digestive-system.glb",
            read_json(directories["derived-visceral"] / "selection-mapping.json"), "digestive-system.glb",
            read_json(directories["derived-visceral"] / "validation-report.json")["layers"]["digestive-system"],
            ["upper-trunk"],
        ),
        "urinary": (
            directories["derived-visceral"] / "urinary-system.glb",
            read_json(directories["derived-visceral"] / "selection-mapping.json"), "urinary-system.glb",
            read_json(directories["derived-visceral"] / "validation-report.json")["layers"]["urinary-system"],
            ["upper-trunk"],
        ),
    }
    measured_layers = {}
    for label, (path, mapping, filename, validation, keys) in validation_sources.items():
        require(validation.get("status") == "passed",
                f"Reference layer validation did not pass: {label}")
        revision = digest(path)
        bindings = entries_for_asset(mapping, filename, revision)
        landmarks = rows_for_keys(validation["landmarks"], keys)
        require(all(row["source_object"] in {entry["source_object"] for entry in bindings.values()}
                    for rows in landmarks.values() for row in rows),
                f"Landmark mapping is incomplete for {label}")
        measured, _, _ = read_reference_layer(path, {
            entry["source_object"]: entry["node_name"] for entry in bindings.values()
        }, landmarks, {})
        measured_layers[label] = measured

    heart_anchors = {
        "heart": measured_layers["candidate-heart"]["heart"],
        "chest": measured_layers["candidate-heart"]["heart"],
        "thorax": measured_layers["candidate-heart"]["heart"],
    }
    network = measured_layers["candidate-network"]
    network_anchors = {
        "head": network["head"],
        "neck": network["neck"],
        "upper-arm": [row for row in network["upper-limb"]
                      if row["source_object"] == "Brachial artery.l"],
        "forearm": [row for row in network["upper-limb"]
                    if row["source_object"] == "Radial artery.l"],
        "abdomen": network["abdomen"],
        "thigh": network["thigh"],
        "lower-leg": network["lower-leg"],
        "left-foot": network["foot"],
    }
    require(all(network_anchors[key] for key in ("upper-arm", "forearm")),
            "Could not resolve the two inspected upper-limb vascular anchors")
    skeletal = measured_layers["skeletal"]
    skeletal_anchors = {
        "head": skeletal["head"],
        "left-foot": skeletal["left-foot"],
        "thorax": skeletal["left-shoulder"] + skeletal["right-shoulder"],
    }
    muscular = measured_layers["muscular"]
    respiratory = measured_layers["respiratory"]
    digestive = {"abdomen": measured_layers["digestive"]["upper-trunk"]}
    urinary = {"abdomen": measured_layers["urinary"]["upper-trunk"]}
    network_regions = {
        "head": ["Middle cerebral artery.l"], "neck": ["Internal carotid artery.l"],
        "upper-arm": ["Brachial artery.l"], "forearm": ["Radial artery.l"],
        "abdomen": ["Abdominal aorta"], "thigh": ["Femoral artery.l"],
        "lower-leg": ["Anterior tibial artery.l"], "left-foot": ["Medial plantar artery.l"],
    }
    skeletal_regions = {
        "head": ["Frontal bone"], "left-foot": ["Calcaneus.l"],
        "thorax": ["Scapula.r.029", "Scapula.r"],
    }
    alignments = [
        pair_alignment("Heart + Skeletal System", heart_anchors, skeletal_anchors,
                       {"thorax": ["Heart"]}, {"thorax": skeletal_regions["thorax"]}),
        pair_alignment("Heart + Respiratory System",
                       {"chest": heart_anchors["chest"]},
                       {"chest": respiratory["chest"]},
                       {"chest": ["Heart"]}, {"chest": ["Superior lobe of left lung"]}),
        pair_alignment("Vascular Network + Skeletal System",
                       {key: network_anchors[key] for key in ("head", "left-foot")},
                       {key: skeletal_anchors[key] for key in ("head", "left-foot")},
                       {key: network_regions[key] for key in ("head", "left-foot")},
                       {key: skeletal_regions[key] for key in ("head", "left-foot")}),
        pair_alignment("Vascular Network + Muscular System",
                       {key: network_anchors[key] for key in
                        ("head", "neck", "upper-arm", "forearm", "thigh", "lower-leg", "left-foot")},
                       {key: muscular[key] for key in
                        ("head", "neck", "upper-arm", "forearm", "thigh", "lower-leg", "left-foot")},
                       network_regions,
                       {key: [row["source_object"] for row in muscular[key]] for key in
                        ("head", "neck", "upper-arm", "forearm", "thigh", "lower-leg", "left-foot")}),
        pair_alignment("Vascular Network + Respiratory System",
                       {"neck": network_anchors["neck"]}, {"neck": respiratory["neck"]},
                       {"neck": network_regions["neck"]}, {"neck": ["Epiglottis"]}),
        pair_alignment("Vascular Network + Digestive System",
                       {"abdomen": network_anchors["abdomen"]}, digestive,
                       {"abdomen": network_regions["abdomen"]},
                       {"abdomen": ["Stomach.001", "Anterior medial segment of liver (V)"]}),
        pair_alignment("Vascular Network + Urinary System",
                       {"abdomen": network_anchors["abdomen"]}, urinary,
                       {"abdomen": network_regions["abdomen"]},
                       {"abdomen": ["Kidney.r", "Kidney.l"]}),
    ]
    require(max(pair["max_offset_deviation_m"] for pair in alignments) <= PAIR_TOLERANCE,
            "At least one cross-layer offset exceeds the 40 µm tolerance")

    report = {
        "status": "passed",
        "source": {"asset": SOURCE_VERSION, "sha256": digest(source)},
        "inspection": {"sha256": csv_sha, "allowlist_sha256": config_sha},
        "export_tool_revisions": tool_revision_checks,
        "parent": {
            "asset": "cardiovascular-system.glb",
            "sha256": parent_sha,
            "placements": len(parent_refs),
            "mapped_source_types": dict(parent_source_types),
            "aggregate_curve_splines": aggregate_splines,
        },
        "candidate": {
            "assets": {filename: revision for filename, revision in candidate_assets.values()},
            "whole_file_sha256_comparison": {
                "parent": parent_sha,
                "candidates": {
                    filename: {"sha256": revision, "matches_parent": revision == parent_sha}
                    for filename, revision in candidate_assets.values()
                },
            },
            "binary_equivalence_asserted": False,
            "geometry_equivalence": "Direct GLB accessor, transform, normal, triangle-index/winding, material, and mapping comparison.",
            "placements": len(placement_results),
            "triangles": sum(group_triangles.values()),
            "groups": {
                group: {"placements": len(expected_groups[group]), "triangles": group_triangles[group]}
                for group in ("heart", "arteries", "veins")
            },
            "excluded_inspection_rows": {
                key: value for key, value in reviewed["classifications"].items()
                if key != config["candidate_classification"]
            },
            "aggregate_curves_excluded": [row["source_name"] for row in aggregate_curves],
        },
        "parent_candidate_comparison": {
            "status": "passed",
            "vertex_tolerance_m": POSITION_TOLERANCE,
            "normal_tolerance": 0.002,
            "transform_component_tolerance_m": TRANSFORM_TOLERANCE,
            "max_world_vertex_deviation_m": max_vertex_deviation,
            "max_world_normal_deviation": max_normal_deviation,
            "max_world_transform_component_deviation": max_transform_deviation,
            "triangle_indices_and_winding": "exact for all compared primitives",
            "material_assignments_and_definitions": "exact for all compared primitives",
            "shared_mesh_ownership": "same placement partition in parent and candidate",
            "placements": placement_results,
        },
        "cross_layer_alignment": {
            "status": "passed",
            "method_note": (
                "Offset deltas compare actual GLB landmark offsets against source-relative offsets; "
                "anatomical distance between different structures is not treated as an error. "
                "Heart + Skeletal uses the mean of the two shoulder landmarks as a thorax frame anchor."
            ),
            "pairs": alignments,
            "unverified": [
                "Continuous surface alignment outside the listed sampled landmarks.",
                "Clinical anatomy, branch identity, and completeness.",
                "Left/right interpretation beyond the source landmark names and existing mapping evidence.",
            ],
        },
        "manifest_checks": manifest_checks,
        "viewer_revisions": viewer_revisions,
    }
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"CARDIO_PARENT_VALIDATION_OK {output}", flush=True)
    for pair in alignments:
        print(f"CROSS_LAYER {pair['pair']}: {pair['measurement_count']} landmarks, "
              f"max offset delta {pair['max_offset_deviation_m'] * 1e6:.6f} µm", flush=True)


if __name__ == "__main__":
    run()
