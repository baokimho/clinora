# Anatomy Atlas

**Status** Highest development priority. The product Atlas is planned. Task 15 is an isolated technical feasibility experiment for full-body, multi-layer geometry. [Inspection evidence](atlas-inspection.md) is available. Task 1G gates product integration using technical and learner evidence.

## Planned viewer

- Render the full human body with 360-degree rotation, zoom, pan, and camera reset.
- Select and highlight structures, show or hide individual structures, and isolate one or more selections.
- Show simultaneous anatomical layers with per-layer opacity. Search for a structure and focus the camera on it.
- Support mouse, keyboard, and touch. Offer a semantic structure list and equivalent 2D selection for approved learning targets, including when 3D fails or is unsupported.

Candidate layers are body surface (Regions of human body), skeletal system, muscular system, muscular insertions, cardiovascular system, nervous system, and visceral systems. Each needs direct inspection, geometry verification, and export testing. The inventory establishes collection coverage. Anatomical completeness remains unverified. Task 15 tests a subset of the viewer controls in the [isolated prototype](Clinora_Phases.md#15--full-body-3d-technical-feasibility).

## Planned learning experience

Selection shows reviewed Finnish terminology, English glosses, inflections, contextual examples, and model pronunciation. Where available, link Latin terminology, saved vocabulary, and related learning content. Publish only approved learning targets. The [pain-location scenario](pain-location.md) may validate five lower-limb regions if interviews support it.

- **Explore** shows labels, audio, and linked context.
- **Find It** prompts for a region with labels hidden.
- **Name It** prompts for a word or phrase from a selected region.
- **Listen & Identify** plays a prompt and asks the learner to select the matching region.

Use stable structure IDs for 3D, 2D, keyboard selection, and learning content. Verify equivalent outcomes and preserve hidden-label exercises across access paths. Use reviewed audio, text, and content-defined feedback so the core experience works without paid AI or an OpenAI API key. See the [content model](content-model.md), [asset pipeline](atlas-asset-pipeline.md), [performance protocol](atlas-performance.md), and [pilot review](../PILOT-REVIEW.md).
