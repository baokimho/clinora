# Learning content model

**Status** Proposed. The current typed catalogue and completion revision map are described in [architecture](../ARCHITECTURE.md#current-beta).

| Record | Identity and relationships |
| --- | --- |
| Language and profession | BCP 47 language tag and a stable profession ID. Curricula select one or more profession and language references with their proficiency range. Shared content can serve multiple curricula. |
| Vocabulary | Stable entry ID and revision. Entries carry a language tag, lemma or expression, inflections, localized glosses, and contextual examples. Example and audio references point to their matching revisions. |
| Anatomical structure | Stable structure ID with a parent and optional laterality. Structures can include body regions and link to vocabulary by ID. Keep identities independent of Blender object names, mesh names, and mesh indices. |
| Geometry mapping | Each asset revision maps independently selectable 3D placements or 2D hit areas to structure IDs. A structure can map to multiple meshes. Placements sharing mesh data can have different structure IDs and laterality. |
| Room and object | Stable room and object IDs. Room revisions map placements or hit areas to objects. Objects reference vocabulary and actions independently of placement. |
| Audio clip | Stable clip ID and revision, with language, transcript or spoken form, asset reference, and provenance. A changed spoken line receives a matching clip revision. |
| Scenario and activity | Stable scenario ID with revisioned facts, objectives, and variants. A typed activity selects prompt, audio, targets, and scenario revisions. A lesson composes activity references and defines a completion goal. |
| Saved item and review | Account-scoped item with vocabulary and source references. Review events record prompt revision and outcome. Scheduling derives the due time separately from lesson completion. |
| Progress | Owner and lesson ID identify the historical completion. Attempts and review events carry distinct meanings and versioned references. |

Atlas and illustrated Vocabulary cards reference the same reviewed term ID and revision for the same meaning. Reuse saves and review progress across formats. Preserve distinct activity attempts and source contexts. Count each learning event once. A 2D card can stand alone without a 3D placement. Shared anatomy retains one structure ID across Full Body 3D and Reproductive Anatomy.

Keep display labels, mesh names, and room coordinates out of durable learning IDs. A curriculum selects reviewed learning targets from the full-body anatomy hierarchy. Validate reference integrity, language tags, target mappings, model audio alignment, and published revisions. Preserve historical IDs and published references as wording or assets evolve. Pass localized text, model audio, and expected outcomes into rendering contracts through content. Keep geometry and learning content separately versioned. Introduce persistence alongside the first workflow that requires it. See the [Atlas asset pipeline](atlas-asset-pipeline.md).
