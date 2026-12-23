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

The isolated prototype uses compact switches and shows opacity only while a system is enabled. Zero opacity keeps the slider available. Re-enabling a system restores its last non-zero opacity. **Focus** frames a loaded system and preserves the other layers. **Isolate** can load an inactive system, keeps the existing scene during the request and shows the target at 100%. **Restore view** returns to the exploration camera and layer settings from before the first isolation. Coverage disclosures describe the known gaps in Respiratory, Digestive and Urinary.

Future picking follows active layers and isolation. Hidden or zero-opacity anatomy cannot intercept ordinary selection. **Explore** considers eligible visible structures, **Focus Layer** restricts candidates to an active system, and **Select Through** reaches deeper structures without a skin dependency. Keep highlights independent even when placements share meshes or materials. Provide written selection feedback and keyboard access.

Tasks 15.2A–15.2C verified independent selectable placements in Blender, with technical mappings and unresolved anatomical IDs. The owner accepted 15.3A for technical feasibility. The [isolated 15.3B prototype](../prototypes/atlas/README.md) loads Muscular Insertions, Respiratory, Digestive and partial Urinary on explicit activation. The owner deferred the Nervous System after reviewing source coverage. The combined Visceral and Cardiovascular GLBs remain unavailable because they include dedicated reproductive placements. Browser picking, anatomy review and device benchmarks remain open. See the [placement audit](atlas-inspection.md#task-153b-placement-audit).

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
