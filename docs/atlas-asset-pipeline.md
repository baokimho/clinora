# Atlas asset pipeline

Task 15 uses Z-Anatomy 1.0 for isolated full-body feasibility. The [inspection](atlas-inspection.md) supplies the source inventory. Tasks 15.2A–15.2C produced seven private uncompressed GLB baselines. The [tool README](../tools/atlas/README.md) gives the reproduction procedure. Production packaging, renderer, storage, and database schema remain open.

## Repository and local paths

Keep `/Clinora-Assets/` Git ignored. Version project-owned tools and documentation independently of local source and generated assets. The original model is `D:\clinora\Clinora-Assets\originals\Z-Anatomy\Z-Anatomy.blend`.

| Directory | Purpose |
| --- | --- |
| `Clinora-Assets/originals/` | Immutable upstream files and bundled licensing evidence. Record source URL, release, checksums, and any component notices. |
| `Clinora-Assets/working/` | Copies, temporary files, inspection outputs, intermediate geometry, logs, and mapping drafts. |
| `Clinora-Assets/exports/` | Experimental GLB/glTF builds, versioned mappings, and baseline and optimized artefacts. |
| [`tools/atlas/`](../tools/atlas/README.md) | Git-tracked project-owned inspection and processing scripts, including Blender Python. Run reviewed scripts with embedded auto-execution disabled. |
| `docs/` | Git-tracked pipeline instructions, benchmark protocol, and inspection summaries. |

Keep binaries, generated geometry, large inventories, and machine-specific logs outside Git. Preserve the original model and license files. Record the original digest before and after processing. Capture the source version and digest, Blender and exporter versions, script revision, export settings, component provenance, changes, geometry counts, and file sizes for each output revision.

## Identity and coordinates

Use dataset-independent anatomical IDs with hierarchy and laterality. A versioned mapping connects one structure to one or more exported nodes or selection targets. Preserve separately selectable placements when they share mesh data. Record the relationship for objects present in multiple layers, so hiding one layer does not remove a structure still enabled by another. Blender names and mesh indices can assist a mapping for one revision. Durable learning references use anatomical IDs.

Use a single full-body coordinate frame. The inspected model is metric with unit scale 1. Record source and export units, up and forward axes, origin, handedness, and the conversion applied. Preserve world placement across layers and asset revisions. Use the same conversion for every layer and avoid recentering a layer independently. Keep export-specific metadata outside vocabulary and learning rules. A GLB can contain multiple structures. Use separate, replaceable geometry versions with matching mappings, whichever grouping benchmarks support.

## Layer delivery and revisions

Support [on-demand loading](../ARCHITECTURE.md#approved-atlas-loading-and-resource-lifecycle) with independent assets and explicit shared dependencies. The Full Body candidate uses the inspected muscular and skeletal revisions. Keep historical Body Surface out of entry, activation and fallback. Review package membership and mappings before enabling assets. Dedicated reproductive geometry belongs in an intentionally opened Atlas destination outside the default payload. Preserve shared coordinates and reuse geometry and identities where verified scope permits.

One layer can reference several assets, and an asset can serve several layers. The seven GLBs are experimental baselines. Packaging remains open. Resolve the relevant asset revisions and matching selection mappings together so cached data and late responses cannot introduce incompatible bindings. Changing the package layout, region grouping, or geometry revision preserves stable learning IDs.

In the experimental mappings, scope each selectable node to its asset digest, layer, and node index. The source-object and source-mesh references establish provenance across exports. They carry no authority as anatomical or learning IDs. Model overlaps can produce duplicate drawing, z-fighting, and duplicate picks. Keep both placements in the baseline. A future viewer can present one eligible placement when matching source geometry is visible in multiple layers, while tracking visibility requests and resource ownership for each layer independently.

Curve-derived nodes retain their source object and curve datablock references. A vascular network can contain hundreds of source splines in one selectable node. Evaluating its surfaces preserves the source placement and technical boundary. Selecting individual branches would require separate evidence and mapping.

## Export and reimport checks

1. Preserve a baseline before optimizing. Task 15.2A started with historical Body Surface and Skeletal System. Record geometry, size and settings needed to reproduce each export.
2. Inspect each candidate layer and its dependencies before including it. Check modifier outputs, evaluated curves, materials, visibility, shared mesh data, mirrored transforms, missing faces and external references. Review component provenance as each layer expands coverage beyond the initial lower-limb rights review.
3. Reimport each export and overlay layers. Compare bounding boxes and left/right landmarks at the head, hands, and feet in common world coordinates. Check alignment, anatomy boundaries, laterality, winding, normals, material appearance, and independent selection. A box match alone leaves alignment unverified.
4. Extend in turn to muscular system, muscular insertions, cardiovascular system, nervous system, and visceral systems. Record omissions and unresolved dependencies. Test each candidate both alone and in overlapping layers. Enumerate missing, duplicate and ambiguous mapping targets. Geometry inventory and alignment checks leave anatomical completeness subject to review.
5. Compare changed exports against the baseline with the same checks and the [benchmark protocol](atlas-performance.md). Keep revisions and mappings paired so a failed optimization can be discarded.

Rendering happens on the learner’s device. Store binaries outside PostgreSQL, which can hold metadata, mappings and learning data. Object storage and CDN choices remain open. The [15.3B prototype](../prototypes/atlas/README.md) serves the six existing baseline/derived layers and, after explicit activation, the two approved Cardiovascular candidates through exact loopback endpoints. The visceral subset tool uses a revision-pinned object allowlist, copies reachable resources and transforms, and validates selections and alignment. See the [visceral audit](atlas-inspection.md#task-153b-visceral-separation) and [reproduction command](../tools/atlas/README.md#task-153b-derived-visceral-layers).

The owner-approved Cardiovascular feasibility split is separate from the six-layer baseline directory. The versioned [cardiovascular candidate allowlist](../tools/atlas/cardiovascular-allowlist.json) pins the inspection CSV and the 433 technical candidate rows: 19 Heart/coronary placements go to `heart.glb`; 414 placements go to `vascular-network.glb`, grouped as 283 Arteries and 131 Veins. The 9 dedicated reproductive and 25 unresolved placements, including the two aggregate vessel curves (598 splines), remain excluded. The [derivation tool](../tools/atlas/README.md#cardiovascular-internal-candidates) re-evaluates the approved source objects with the existing baseline evaluator and validator. The owner has approved these two candidates for internal preview in the isolated prototype only. The viewer keeps Arteries and Veins as independent logical layers over one physical network GLB and derives their node membership from the checksum-pinned candidate mapping. This approval does not establish anatomical completeness or clinical validity and does not approve production use or integration into the Clinora beta.

The Cardiovascular review tool imports the actual candidate GLBs to verify source mapping and independent Heart/Arteries/Veins visibility, then renders the requested views and contact sheets. Full-body and regional source-before views include both unresolved aggregate vessel curves (598 splines); their bounds are excluded from regional camera framing so each before/after pair shares its camera. Before/after and multi-layer reference images always use evaluated geometry from the checksum-verified Blender source, not the parent GLBs, and are not evidence of alignment against the parent GLBs. Diagnostic materials are temporary render-only overrides and do not modify either candidate.

The read-only [parent validation tool](../tools/atlas/validate_cardiovascular_parent.py) now checks the accepted GLBs directly against the checksum-pinned parent and the six revisions configured by the viewer. The parent maps 467 placements (465 meshes and 2 aggregate curves); the candidate maps exactly 433 approved placements and 1,164,789 triangles: 19 Heart, 283 Arteries, and 131 Veins. The 9 dedicated reproductive and 25 unresolved inspection rows are excluded; the two aggregate curves account for 598 splines and remain outside the candidate.

Across all 433 mapped placements, the direct parent-to-candidate comparison measured 0 µm maximum world-vertex deviation, 0 maximum world-normal deviation, and 0 maximum world-transform component deviation. Triangle indices and winding, material assignments and definitions, source identity, and shared-mesh ownership matched exactly. The parent and split candidate GLBs are different binary documents; this result establishes geometry and mapping equivalence, not whole-file binary equality.

Cross-layer checks remeasured source-relative landmark offsets from the actual, manifest- and viewer-revision-pinned GLBs. The offset error compares the asset pair's source-coordinate relationship with its reimported relationship; it does not treat the natural distance between different structures as an error. All measurements are below the 40 µm pair tolerance:

| Pair | Measurements | Maximum offset deviation |
| --- | ---: | ---: |
| Heart + Skeletal System | 1 | 0.002466 µm |
| Heart + Respiratory System | 1 | 0 µm |
| Vascular Network + Skeletal System | 2 | 0.001482 µm |
| Vascular Network + Muscular System | 7 | 0.008588 µm |
| Vascular Network + Respiratory System | 1 | 0.002873 µm |
| Vascular Network + Digestive System | 1 | 0 µm |
| Vascular Network + Urinary System | 1 | 0 µm |

The recorded anchors are listed in the generated validation report. Heart + Skeletal uses the Heart landmark against the mean of the two shoulder landmarks as a thorax frame anchor; it does not imply that the structures should be spatially coincident. These sampled offsets do not verify continuous surface alignment outside the landmarks, clinical anatomy, branch identity, or completeness.

The original candidate export report records an earlier `derive_cardiovascular.py` digest than the current deterministic-ordering revision. Earlier R2/R3 reproducibility runs with the current pipeline produced candidate GLBs byte-identical to the accepted exports; the final read-only check also found exact direct geometry equivalence. The validation report records both tool digests so this revision history remains explicit.

## License and release boundary

Task 14 is complete for internal development and isolated testing. The owner accepted attribution and applicable ShareAlike obligations for derivative model assets. No model licensing fee is expected within the rights documented for that scope.

- [Zenodo Z-Anatomy 1.0 metadata](https://zenodo.org/records/4953712) references CC BY 4.0. The approved progress record lists upstream ZIP MD5 `231a7c2f3b118ce250404a968fbd0525`. The [inspection record](atlas-inspection.md) identifies the Blender file by SHA-256.
- The original bundled `Licence.txt` describes a mixed and modified model and identifies [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) under CC BY-SA 2.1 Japan. It identifies The Database Center for Life Science and modifications by Z-anatomy.com. Preserve the original notices alongside the source and record changes to derivatives.

Public release requires component-specific confirmation of commercial web redistribution, modification, attribution, license links, modification notices, and applicable ShareAlike obligations. Exclude components with unresolved rights from distributable builds. Keep Task 15 assets and exports private.
