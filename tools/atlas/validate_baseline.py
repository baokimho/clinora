"""Structural and Blender round-trip checks for the Task 15.2A export."""

import json
import struct
from collections import Counter
from math import isfinite

import bpy
import numpy as np
from mathutils.kdtree import KDTree


# Metres in the original world frame. Set before comparing the exports.
POSITION_TOLERANCE = 2e-5
PAIR_TOLERANCE = 2 * POSITION_TOLERANCE
TRANSFORM_TOLERANCE = 2e-5
MIN_WINDING_SAMPLE_AREA = 1e-11  # square metres
WINDING_SAMPLES = 48


def require(condition, message):
    if not condition:
        raise ValueError(message)


def points(mesh, matrix):
    coords = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", coords)
    transform = np.asarray(matrix, dtype=np.float64)
    return coords.reshape(-1, 3) @ transform[:3, :3].T + transform[:3, 3]


def triangles(mesh):
    indices = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
    mesh.loop_triangles.foreach_get("vertices", indices)
    return indices.reshape(-1, 3)


def bounds(coords):
    return [coords.min(axis=0).tolist(), coords.max(axis=0).tolist()]


def glb_document(path):
    raw = path.read_bytes()
    require(len(raw) >= 28, "Truncated GLB")
    magic, version, length = struct.unpack_from("<4sII", raw)
    require((magic, version, length) == (b"glTF", 2, len(raw)), "Invalid GLB header")
    json_size, json_kind = struct.unpack_from("<I4s", raw, 12)
    binary_start = 20 + json_size
    require(json_kind == b"JSON" and json_size % 4 == 0 and binary_start + 8 <= length,
            "Invalid GLB JSON chunk")
    doc = json.loads(raw[20:binary_start])
    size, kind = struct.unpack_from("<I4s", raw, binary_start)
    require(kind == b"BIN\0" and size % 4 == 0 and binary_start + 8 + size == length,
            "Invalid GLB binary chunk")
    buffer, = doc["buffers"]
    require("uri" not in buffer and 0 <= size - buffer["byteLength"] <= 3,
            "Baseline requires one embedded GLB buffer")
    require(all("uri" not in image and "bufferView" in image for image in doc.get("images", [])),
            "External runtime image dependency")
    require(not doc.get("extensionsRequired") and not doc.get("animations")
            and not doc.get("cameras") and not doc.get("skins"), "Unexpected scene features")
    return doc, memoryview(raw)[binary_start + 8:binary_start + 8 + buffer["byteLength"]]


def accessor(doc, binary, index, width, formats):
    entry = doc["accessors"][index]
    view = doc["bufferViews"][entry["bufferView"]]
    require(entry["componentType"] in formats and "sparse" not in entry
            and entry["type"] == ("VEC3" if width == 3 else "SCALAR")
            and entry["count"] > 0 and view["buffer"] == 0, "Unexpected baseline accessor")
    dtype = np.dtype(formats[entry["componentType"]])
    start = view.get("byteOffset", 0)
    offset = entry.get("byteOffset", 0)
    stride = view.get("byteStride", dtype.itemsize * width)
    end = offset + (entry["count"] - 1) * stride + dtype.itemsize * width
    require(start >= 0 and offset >= 0 and stride >= dtype.itemsize * width
            and end <= view["byteLength"] and start + view["byteLength"] <= len(binary),
            "Out-of-bounds GLB accessor")
    return np.ndarray((entry["count"], width), dtype=dtype, buffer=binary,
                      offset=start + offset, strides=(stride, dtype.itemsize))


def inspect_glb(path, expected):
    doc, binary = glb_document(path)
    nodes, meshes = doc["nodes"], doc["meshes"]
    materials = doc.get("materials", [])
    roots = doc["scenes"][doc.get("scene", 0)]["nodes"]
    require(sorted(roots) == list(range(len(nodes))), "Unexpected hierarchy or orphan node")
    require(len(nodes) == len(expected), "Selectable node count mismatch")
    mesh_materials = {}
    vertex_count, triangle_count, zero_normals = 0, 0, 0
    for index, mesh in enumerate(meshes):
        counts = Counter()
        require(mesh["primitives"], "Empty GLB mesh")
        for primitive in mesh["primitives"]:
            require(primitive.get("mode", 4) == 4 and not primitive.get("extensions"),
                    "Expected ordinary triangle primitives")
            attrs = primitive["attributes"]
            coords = accessor(doc, binary, attrs["POSITION"], 3, {5126: "<f4"})
            normals = accessor(doc, binary, attrs["NORMAL"], 3, {5126: "<f4"})
            indices = accessor(doc, binary, primitive["indices"], 1,
                               {5121: "u1", 5123: "<u2", 5125: "<u4"})
            require(len(indices) % 3 == 0 and indices.max() < len(coords)
                    and len(normals) == len(coords) and np.isfinite(coords).all()
                    and np.isfinite(normals).all(), "Invalid indices, positions or normals")
            lengths = np.linalg.norm(normals, axis=1)
            zero_normals += int(np.count_nonzero(lengths < 1e-6))
            require(np.all((lengths < 1e-6) | (abs(lengths - 1) < 0.002)),
                    "Non-unit vertex normals")
            material = materials[primitive["material"]]["name"] if "material" in primitive else None
            counts[material] += len(indices) // 3
            vertex_count += len(coords)
            triangle_count += len(indices) // 3
        mesh_materials[index] = counts

    bindings = {}
    for index, node in enumerate(nodes):
        name = node.get("name")
        require(name in expected and name not in bindings and "mesh" in node
                and not node.get("children") and not node.get("extensions"),
                f"Missing, duplicate or unexpected node: {name}")
        require(all(isfinite(value) for key in ("matrix", "translation", "rotation", "scale")
                    for value in node.get(key, [])), f"Non-finite node transform: {name}")
        mesh_index = node["mesh"]
        require(mesh_materials[mesh_index] == expected[name]["materials"],
                f"Triangle counts by material differ: {name} "
                f"{mesh_materials[mesh_index]} != {expected[name]['materials']}")
        bindings[name] = {"node_index": index, "mesh_index": mesh_index}
    mesh_placements = Counter(binding["mesh_index"] for binding in bindings.values())
    require(len(mesh_placements) == len(meshes), "Unreferenced export mesh")
    return bindings, {
        "nodes": len(nodes), "meshes": len(meshes), "materials": len(materials),
        "materials_detail": [{"name": item.get("name"), "alpha_mode": item.get("alphaMode", "OPAQUE"),
                              "double_sided": item.get("doubleSided", False)}
                             for item in materials],
        "generator": doc["asset"].get("generator"), "unique_primitive_vertices": vertex_count,
        "unique_mesh_triangles": triangle_count, "zero_normals": zero_normals,
        "placed_triangles": sum(sum(mesh_materials[i].values()) * n for i, n in mesh_placements.items()),
        "shared_meshes": sum(count > 1 for count in mesh_placements.values()),
    }


def tree(coords):
    index = KDTree(len(coords))
    for i, coord in enumerate(coords):
        index.insert(coord, i)
    index.balance()
    return index


def oriented_samples(source, imported, label):
    source_cross = np.cross(source[:, 1] - source[:, 0], source[:, 2] - source[:, 0])
    eligible = np.flatnonzero(np.linalg.norm(source_cross, axis=1) > 2 * MIN_WINDING_SAMPLE_AREA)
    if not len(eligible):
        return 0
    centers = tree(imported.mean(axis=1))
    sample = eligible[np.linspace(0, len(eligible) - 1, min(WINDING_SAMPLES, len(eligible)), dtype=int)]
    for face in source[sample]:
        matches = centers.find_range(face.mean(axis=0), POSITION_TOLERANCE)
        normal = np.cross(face[1] - face[0], face[2] - face[0])
        require(any(
            np.dot(normal, np.cross(imported[j][1] - imported[j][0], imported[j][2] - imported[j][0])) > 0
            and any(np.max(np.linalg.norm(face - np.roll(imported[j], shift, axis=0), axis=1))
                    <= POSITION_TOLERANCE for shift in range(3))
            for _, j, _ in matches
        ), f"Missing or reversed oriented triangle sample: {label}")
    return len(sample)


def verify_independent_selection(objects):
    view_layer = bpy.context.view_layer
    for obj in objects:
        obj.select_set(False)
    for obj in objects:
        require(obj.type == "MESH" and obj.parent is None, f"Unselectable mesh root: {obj.name}")
        obj.select_set(True)
        view_layer.objects.active = obj
        require(bpy.context.selected_objects == [obj] and view_layer.objects.active == obj,
                f"Could not exclusively select {obj.name}")
        obj.select_set(False)


def validate_importer_face_cleanup(doc, binary, name, source_mesh, imported_mesh):
    # Blender's GLB importer runs mesh.validate(), which removes repeated indexed faces.
    # Require exact oriented geometry in the GLB and account for every removed face.
    node = next(node for node in doc["nodes"] if node["name"] == name)
    mesh = doc["meshes"][node["mesh"]]
    exported_faces = Counter()
    indexed_duplicates = 0

    def oriented(face):
        face = tuple(map(tuple, face))
        return min(face, face[1:] + face[:1], face[2:] + face[:2])

    for primitive in mesh["primitives"]:
        xyz = accessor(doc, binary, primitive["attributes"]["POSITION"], 3, {5126: "<f4"})
        blender_coords = xyz[:, [0, 2, 1]]
        blender_coords[:, 1] *= -1
        faces = accessor(doc, binary, primitive["indices"], 1,
                         {5121: "u1", 5123: "<u2", 5125: "<u4"}).reshape(-1, 3)
        require(not np.any(np.diff(np.sort(faces, axis=1), axis=1) == 0),
                f"Degenerate indexed triangle requires separate review: {name}")
        indexed_duplicates += len(faces) - len(np.unique(np.sort(faces, axis=1), axis=0))
        exported_faces.update(oriented(face) for face in blender_coords[faces])
    def face_counts(mesh):
        coords = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", coords)
        return Counter(oriented(face) for face in coords.reshape(-1, 3)[triangles(mesh)])

    source_faces, imported_faces = face_counts(source_mesh), face_counts(imported_mesh)
    imported_count = len(imported_mesh.loop_triangles)
    require(source_faces == exported_faces and len(source_mesh.loop_triangles) - imported_count == indexed_duplicates,
            f"Unexpected reimport face loss: {name} (source {len(source_mesh.loop_triangles)}, "
            f"imported {imported_count}, indexed duplicates {indexed_duplicates})")
    require(imported_faces <= source_faces
            and {tuple(sorted(face)) for face in imported_faces} == {tuple(sorted(face)) for face in source_faces},
            f"Reimport changed unique geometry or added an oriented face: {name}")
    return indexed_duplicates


def verify_curve_faces(source_mesh, imported_mesh, name):
    """Match every oriented surface triangle using exact local coordinate identities."""
    def local(mesh):
        data = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
        mesh.vertices.foreach_get("co", data)
        return data.reshape(-1, 3)

    source, imported = local(source_mesh), local(imported_mesh)
    _, ids = np.unique(np.concatenate((source, imported)), axis=0, return_inverse=True)

    def canonical(faces):
        least = faces.min(axis=1)
        order = np.argmin(faces, axis=1)
        # If the least vertex repeats, choose the rotation whose second vertex is least too.
        repeated = np.count_nonzero(faces == least[:, None], axis=1) > 1
        order[repeated] = np.argmax(faces[repeated], axis=1)
        order[repeated] = (order[repeated] + 1) % 3
        faces = np.take_along_axis(faces, (order[:, None] + np.arange(3)) % 3, axis=1)
        return faces[np.lexsort(faces.T[::-1])]

    source_faces = canonical(ids[:len(source)][triangles(source_mesh)])
    imported_faces = canonical(ids[len(source):][triangles(imported_mesh)])
    require(np.array_equal(source_faces, imported_faces),
            f"Curve-derived triangle topology or orientation differs: {name}")
    return len(source_faces)


def validate_reimport(path, expected, landmark_names):
    scene = bpy.data.scenes.new("Atlas round-trip")
    window = bpy.context.window
    previous = window.scene
    window.scene = scene
    try:
        require(bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False) == {"FINISHED"},
                "Blender could not reimport GLB")
        imported = {obj.name: obj for obj in scene.objects}
        require(set(imported) == set(expected) and len(imported) == len(scene.objects),
                "Unexpected, missing, or renamed reimport nodes")
        verify_independent_selection(list(imported.values()))
        results = {}
        landmarks = {}
        preview_points = []
        binary_doc = None
        landmark_keys = {name: key for key, names in landmark_names.items() for name in names}
        for name, state in expected.items():
            obj = imported[name]
            source_matrix = np.asarray(state["matrix"])
            imported_matrix = np.asarray(obj.matrix_world)
            delta = float(np.max(abs(source_matrix - imported_matrix)))
            require(delta <= TRANSFORM_TOLERANCE, f"World transform differs: {name} ({delta})")
            mirrored = state["matrix"].to_3x3().determinant() < 0
            require((obj.matrix_world.to_3x3().determinant() < 0) == mirrored,
                    f"Mirrored node parity differs: {name}")
            source = points(state["mesh"], state["matrix"])
            after = points(obj.data, obj.matrix_world)
            require(np.isfinite(source).all() and np.isfinite(after).all(), f"Non-finite world geometry: {name}")
            src_tri = triangles(state["mesh"])
            dst_tri = triangles(obj.data)
            duplicate_cleanup = 0
            if len(src_tri) != len(dst_tri):
                if binary_doc is None:
                    binary_doc = glb_document(path)
                duplicate_cleanup = validate_importer_face_cleanup(
                    *binary_doc, name, state["mesh"], obj.data
                )
            src_used = source[np.unique(src_tri)]
            dst_used = after[np.unique(dst_tri)]
            src_tree, dst_tree = tree(src_used), tree(dst_used)
            error = max(max(dst_tree.find(p)[2] for p in src_used),
                        max(src_tree.find(p)[2] for p in dst_used))
            require(error <= POSITION_TOLERANCE, f"Vertex placement differs: {name} ({error} m)")
            # For importer cleanup cases the full GLB face multiset, including winding, was compared above.
            winding = 0 if duplicate_cleanup else oriented_samples(source[src_tri], after[dst_tri], state["source_name"])
            results[name] = {
                "world_bounds_source_m": bounds(src_used), "world_bounds_reimport_m": bounds(dst_used),
                "max_vertex_distance_m": error, "max_transform_component_delta": delta,
                "matched_oriented_triangles": winding, "mirrored": mirrored,
                "duplicate_indexed_faces_removed_by_importer": duplicate_cleanup,
            }
            if state.get("curve_derived"):
                results[name]["curve_surface_triangles_verified"] = verify_curve_faces(
                    state["mesh"], obj.data, name
                )
            if state["source_name"] in landmark_keys:
                # Select an actual extreme vertex on a fixed oblique axis to avoid bounding-box-only checks.
                axis = np.array([0.41, -0.53, 0.74])
                anchor = src_used[np.argmax(src_used @ axis)]
                _, match, distance = dst_tree.find(anchor)
                landmarks.setdefault(landmark_keys[state["source_name"]], []).append({
                    "source_object": state["source_name"], "source_m": anchor.tolist(),
                    "reimport_m": dst_used[match].tolist(), "distance_m": distance,
                })
            preview_points.append(dst_used.astype(np.float32))
        require(set(landmarks) == set(landmark_names), f"Missing landmark sets: {set(landmark_names) - set(landmarks)}")
        return results, landmarks, np.concatenate(preview_points)
    finally:
        window.scene = previous
        remove_import_scene(scene)


def remove_import_scene(scene):
    meshes = {obj.data for obj in scene.objects if obj.type == "MESH"}
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.scenes.remove(scene)
    for mesh in meshes:
        if not mesh.users:
            bpy.data.meshes.remove(mesh)


def read_reference_layer(path, bindings, landmarks, source_transforms):
    """Reimport a checksum-verified 15.2A GLB and locate its recorded landmarks."""
    window = bpy.context.window
    previous = window.scene
    scene = bpy.data.scenes.new("Atlas baseline reference")
    window.scene = scene
    try:
        require(bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False) == {"FINISHED"},
                f"Could not reimport {path.name}")
        imported = {obj.name: obj for obj in scene.objects}
        require(set(imported) == set(bindings.values()), f"Reference mapping mismatch: {path.name}")
        measured = {}
        for key, rows in landmarks.items():
            measured[key] = []
            for row in rows:
                obj = imported[bindings[row["source_object"]]]
                coords = points(obj.data, obj.matrix_world)
                delta = np.linalg.norm(coords - row["reimport_m"], axis=1)
                index = int(delta.argmin())
                require(delta[index] <= POSITION_TOLERANCE, f"Reference landmark drift: {key}")
                measured[key].append({**row, "reimport_m": coords[index].tolist(),
                                      "reference_vertex_delta_m": float(delta[index])})
        poses = {name: {"source_m": np.asarray(matrix)[:3, 3].tolist(),
                        "reimport_m": list(imported[bindings[name]].matrix_world.translation)}
                 for name, matrix in source_transforms.items() if name in bindings}
        preview = np.concatenate([points(obj.data, obj.matrix_world).astype(np.float32)
                                  for obj in imported.values()])
        return measured, preview, poses
    finally:
        window.scene = previous
        remove_import_scene(scene)


def compare_landmark_layers(first, second):
    offsets = {}
    shared = sorted(first.keys() & second.keys())
    require(shared, "No comparable landmarks for layer pair")
    for key in shared:
        def relative(field):
            return (np.mean([row[field] for row in first[key]], axis=0)
                    - np.mean([row[field] for row in second[key]], axis=0))

        source, reimport = relative("source_m"), relative("reimport_m")
        error = float(np.linalg.norm(source - reimport))
        require(error <= PAIR_TOLERANCE, f"Layer alignment differs at {key}: {error} m")
        offsets[key] = {"source_offset_m": source.tolist(), "reimport_offset_m": reimport.tolist(),
                        "offset_delta_m": error}
    return offsets
