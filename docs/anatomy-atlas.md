# Anatomy Atlas

**Status** Highest development priority. The product Atlas is planned. Task 15 is an isolated technical feasibility experiment for full-body, multi-layer geometry. [Inspection evidence](atlas-inspection.md) is available. Task 1G gates product integration using technical and learner evidence.

## Planned viewer

- Render the full human body with 360-degree rotation, zoom, pan, and camera reset.
- Select and highlight structures, show or hide individual structures, and isolate one or more selections.
- Show simultaneous anatomical layers with per-layer opacity. Search for a structure and focus the camera on it.
- Support mouse, keyboard, and touch. Offer a semantic structure list and equivalent 2D selection for approved learning targets, including when 3D fails or is unsupported.

Candidate layers are body surface (Regions of human body), skeletal system, muscular system, muscular insertions, cardiovascular system, nervous system, and visceral systems. Each needs direct inspection, geometry verification, and export testing. The inventory establishes collection coverage. Anatomical completeness remains unverified. Task 15 tests a subset of the viewer controls in the [isolated prototype](Clinora_Phases.md#15--full-body-3d-technical-feasibility).

## Layer loading and interaction

**Approved behavior for the planned viewer.** Entry loads full-body Body Surface at 100% opacity and becomes interactive without waiting for other layers. Skeletal system, muscular system, muscular insertions, cardiovascular system, nervous system, visceral systems, and future layers load on demand. A request can come from explicit activation, a search result, a learning activity, an explicitly selected preset, or a direct anatomical navigation target. Support multiple visible layers. Keep unrequested layers unloaded, including in the background. A future workflow that explicitly opens isolated internal anatomy may omit the surface download.

Body Surface provides anatomical orientation. After an internal layer successfully becomes visible, the viewer may fade the surface into a reference layer. Around 10–20% opacity is an experimental starting point for visual testing. Manual opacity and visibility choices take precedence. Users can hide or restore the surface and isolate internal structures without it. When all internal layers are disabled, restore the appropriate previous surface state while preserving any manual override. Full viewer reset restores the default layer configuration. Camera reset preserves visibility, opacity, and selection preferences.

Picking follows active layer and isolation rules. Hidden and fully transparent structures cannot intercept ordinary selection. A faint reference surface must let users pick intended internal targets and have an explicit surface selection path. Configure picking independently of opacity. Keep placements independently selectable when they share meshes or materials. Highlighting one placement must leave the others unchanged. Preserve selection across state changes while valid and clear it safely when invalid. Separate camera drag and rotation from selection. Keep keyboard and semantic-list access available.

While another layer loads, keep the current scene usable and show loading or retry in that layer’s controls. A late completion honors the latest request, including a disable. Failed internal layers leave the scene and surface opacity intact. Default-surface failure offers retry and accessible 2D or list fallback. See the [resource lifecycle](../ARCHITECTURE.md#approved-atlas-loading-and-resource-lifecycle) for request, residency, and teardown rules.

**Verified to date.** Tasks 15.2A–15.2C confirmed that each GLB node in the seven internal baselines can be selected independently after reimport into Blender. The baseline mapping uses technical source and node references. One curve node can cover multiple authored branches, and the source's peripheral nerve coverage is asymmetric. Authoritative anatomical IDs, semantic selection mapping, and browser picking remain future work. Viewer loading, transparency, and cache behavior await prototype and device validation. See the [inspection record](atlas-inspection.md#task-152c-follow-up).

## Planned learning experience

Selection shows reviewed Finnish terminology, English glosses, inflections, contextual examples, and model pronunciation. Where available, link Latin terminology, saved vocabulary, and related learning content. Publish only approved learning targets. The [pain-location scenario](pain-location.md) may validate five lower-limb regions if interviews support it.

- **Explore** shows labels, audio, and linked context.
- **Find It** prompts for a region with labels hidden.
- **Name It** prompts for a word or phrase from a selected region.
- **Listen & Identify** plays a prompt and asks the learner to select the matching region.

Use stable structure IDs for 3D, 2D, keyboard selection, and learning content. Verify equivalent outcomes and preserve hidden-label exercises across access paths. Use reviewed audio, text, and content-defined feedback so the core experience works without paid AI or an OpenAI API key. See the [content model](content-model.md), [asset pipeline](atlas-asset-pipeline.md), [performance protocol](atlas-performance.md), and [pilot review](../PILOT-REVIEW.md).
