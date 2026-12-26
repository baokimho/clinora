# Anatomy Atlas

**Status** Highest development priority. The product Atlas is planned. Task 15 is an isolated technical feasibility experiment for full-body, multi-layer geometry. [Inspection evidence](atlas-inspection.md) is available. Task 1G gates product integration using technical and learner evidence.

## Planned viewer

- Render the full human body with 360-degree rotation, zoom, pan, and camera reset.
- Select and highlight structures, show or hide individual structures, and isolate one or more selections.
- Show simultaneous anatomical layers with per-layer opacity. Search for a structure and focus the camera on it.
- Support mouse, keyboard, and touch. Offer a semantic structure list and equivalent 2D selection for approved learning targets, including when 3D fails or is unsupported.

## Approved scope and system priorities

Full Body 3D excludes Body Surface from downloads, controls, picking, vocabulary mapping, orientation and fallback. Preserve the historical baseline and export evidence. Teach external regions in [Body Parts vocabulary](vocabulary.md#planned-body-parts-topic).

| Priority | Product learning groups |
| --- | --- |
| P0 | Muscular, Skeletal and Articular systems, including joints and ligaments |
| P1 | Nervous, Cardiovascular, Respiratory and Digestive systems |
| P2 | Urinary, Lymphatic and Endocrine systems, and Sensory Organs |

Muscular Insertions remains optional and has a separate purpose from Articular learning. These groups guide curriculum and can span multiple assets. The seven historical GLBs are technical baselines and may each cover several groups. Verify collection coverage and shared placements before defining packages or user-facing categories. Anatomical completeness remains open.

## Layer loading and interaction

The entry candidate loads Muscular System and Skeletal System at 100% opacity. Muscles provide the main view and bones supply landmarks. Either becomes usable independently. Other eligible layers start disabled at configured opacity of 100% and stay unloaded until requested. Verify the candidate visually and on target devices before setting the production default.

Load additional assets for explicit activation, search, learning activities, presets or direct navigation. Keep loading and retry status independent. Late results respect the latest visibility. Preserve current camera and manual opacity as layers arrive. Camera reset changes the viewpoint only. Viewer reset restores both entry layers at 100%.

The isolated prototype uses compact switches and shows opacity only while a system is enabled. Zero opacity keeps the slider available. Re-enabling a system restores its last non-zero opacity. **Focus** frames loaded geometry and preserves the other layers. **Isolate** can load an inactive system, keeps the existing scene during the request and shows the target at 100%. Parent and child isolation share one exploration snapshot; **Restore view** returns the camera position, target, orientation and layer configuration from before the first isolation.

The internal Cardiovascular preview adds a collapsed parent with Off/On/Mixed state. Parent **Focus** frames the combined world-space bounds of visible, loaded child groups without changing their configuration. Parent **Isolate** waits for Heart and the shared vascular resource to be ready before replacing the current scene; failure leaves the scene intact and supports retry or cancellation. A mixed parent can enable every child or use **Hide all** to save and hide the current configuration. Cardiovascular coverage information remains available while its parent is off or collapsed and uses learner-facing wording. Technical exclusions, source provenance and incomplete coverage remain documented here; the preview is not clinically validated or approved for production.

Coverage disclosures describe the known gaps in Cardiovascular, Respiratory, Digestive and Urinary.

The internal 15.3C prototype picks only loaded, visible, non-zero-opacity placements and prefers opaque intersections over low-opacity references. It focuses the world-space bounds of the mapped placement or prototype group, retaining the current viewing direction where possible. Front, Back, Left and Right orbit the combined bounds of valid visible selected placements, then the visible isolated layer or group when there is no selection, and otherwise the default full body. Presets fit the target to the available viewport and keep selection and its highlight active. Camera input interrupts in-flight camera animations. Orbit, pan, wheel/pinch zoom, keyboard camera movement and Reset camera retain selection. Selecting another target retains the camera snapshot from the first selection. Clear selection and Escape remove the highlight and restore that snapshot, respecting reduced motion. Clicking empty space clears selection and keeps the camera pose. Reset viewer clears selection and restores the defaults. If all selected placements become hidden, transparent or unavailable, selection is cleared without restoring an older camera pose. Selection validity is separate from layer-isolation snapshots.

Heart, left/right lung and Liver labels identify prototype groups pinned to both the exact asset and placement-mapping revisions. Their node membership must exist in the loaded resource and match its logical layer. A stale or incomplete group mapping emits a diagnostic and falls back to a technical placement with the generic **Structure selected** label. Highlighting uses disposable per-mesh material clones and restores the original material when selection clears. Shared geometry is retained while a visible layer still uses it. Approved anatomical identity and clinical validation require separate review.

Tasks 15.2A–15.2C verified independent selectable placements in Blender, with technical mappings and unresolved anatomical IDs. The product owner accepted 15.3A–15.3C for internal technical prototype use, and the prototype integration checks complete 15.3 in that scope. The [isolated Atlas prototype](../prototypes/atlas/README.md) loads Muscular Insertions, Respiratory, Digestive and partial Urinary on explicit activation, and adds an internal Cardiovascular preview. It presents seven top-level groups, nine logical display layers and eight physical GLB resources. Heart is independent, while Arteries and Veins share the vascular network. Muscular System and Skeletal System remain the only default-loaded resources, each at 100% opacity. Cardiovascular uses filtered Heart, Arteries and Veins candidates. The 9 dedicated reproductive placements, 25 unresolved placements and aggregate vascular curves remain excluded. The Nervous System stays deferred. Cardiovascular coverage is partial. Clinical validation, device benchmarks, production readiness and Clinora beta integration are outside the internal acceptance. See the [placement audit](atlas-inspection.md#task-153b-placement-audit) and the [internal candidate evidence](atlas-asset-pipeline.md#layer-delivery-and-revisions).

## Reproductive Anatomy

Plan a deliberate destination inside Anatomy Atlas alongside Full Body 3D. Keep the existing main sidebar entry. Load dedicated reproductive geometry only after intentional entry to this destination. Scope includes male and female anatomy, external genitalia, internal reproductive organs, medical vocabulary and clinical communication. Evaluate pelvic-focused models and verify source coverage before deciding packaging.

Preserve shared anatomical IDs and spatial relationships with urinary and pelvic structures across learning contexts. Reuse eligible geometry and terms by reference. This destination remains planned.



## Planned learning experience

Selection shows reviewed Finnish terminology, English glosses, inflections, contextual examples, and model pronunciation. Where available, link Latin terminology, saved vocabulary, and related learning content. Publish only approved learning targets. The [pain-location scenario](pain-location.md) may validate five lower-limb regions if interviews support it.

- **Explore** shows labels, audio, and linked context.
- **Find It** prompts for a region with labels hidden.
- **Name It** prompts for a word or phrase from a selected region.
- **Listen & Identify** plays a prompt and asks the learner to select the matching region.

Use stable structure IDs for 3D, 2D, keyboard selection, and learning content. Verify equivalent outcomes and preserve hidden-label exercises across access paths. Use reviewed audio, text, and content-defined feedback so the core experience works without paid AI or an OpenAI API key. See the [content model](content-model.md), [asset pipeline](atlas-asset-pipeline.md), [performance protocol](atlas-performance.md), and [pilot review](../PILOT-REVIEW.md).
