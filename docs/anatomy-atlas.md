# Anatomy Atlas

**Status** Planned P0. Start with a lower-limb prototype for [pain location](pain-location.md) and extend to additional regions after validation.

Learners rotate, zoom, and pan a 3D human model, select regions, and toggle skeleton, muscle, organ, and other anatomical layers as reviewed assets become available. Selection shows Finnish vocabulary, English translations, inflected forms, contextual sentences, and model pronunciation. Learners can save vocabulary and follow links to related scenarios.

- **Explore** shows labels, audio, and linked context.
- **Find It** prompts for a region with labels hidden.
- **Name It** prompts for a word or phrase from a selected region.
- **Listen & Identify** plays a prompt and asks the learner to select the matching region.

Region IDs are stable [content references](content-model.md). Each model version maps its own mesh nodes to those IDs. Model changes can preserve lessons, saved phrases, and accessible selections. Evaluate Three.js, React Three Fiber, and GLB/glTF using a lazy-loaded optimized scene. Measure transfer size, interaction latency, and memory on representative phones. Dispose scene resources on exit.

Offer a keyboard-accessible region list and an equivalent 2D map for touch alternatives, loading failures, or unsupported devices. Verify both paths reach the same outcomes with labels hidden as appropriate. Review region boundaries, audio alignment, and commercial redistribution, modification, and attribution rights before publishing.
