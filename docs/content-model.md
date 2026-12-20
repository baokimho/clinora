# Learning content model

**Status** Proposed. The current typed catalogue and completion revision map are described in [architecture](../ARCHITECTURE.md#current-beta).

| Record | Identity and relationships |
| --- | --- |
| Language and profession | BCP 47 language tag and a stable profession ID. Curricula select one or more profession and language references with their proficiency range. Shared content can serve multiple curricula. |
| Vocabulary | Stable entry ID and revision. Entries carry a language tag, lemma or expression, inflections, localized glosses, and contextual examples. Example and audio references point to their matching revisions. |
| Anatomical region | Stable region ID with a parent and optional laterality. Links to relevant vocabulary by ID. Each asset revision separately maps mesh nodes or 2D hit areas to regions. |
| Room and object | Stable room and object IDs. Room revisions map placements or hit areas to objects. Objects reference vocabulary and actions independently of placement. |
| Audio clip | Stable clip ID and revision, with language, transcript or spoken form, asset reference, and provenance. A changed spoken line receives a matching clip revision. |
| Scenario and activity | Stable scenario ID with revisioned facts, objectives, and variants. A typed activity selects prompt, audio, targets, and scenario revisions. A lesson composes activity references and defines a completion goal. |
| Saved item and review | Account-scoped item with vocabulary and source references. Review events record prompt revision and outcome. Scheduling derives the due time separately from lesson completion. |
| Progress | Owner and lesson ID identify the historical completion. Attempts and review events carry distinct meanings and versioned references. |

Keep display labels, mesh names, and room coordinates out of durable learning IDs. Validate reference integrity, language tags, target mappings, model audio alignment, and published revisions. Preserve historical IDs and published references as wording or assets evolve. Pass localized text, model audio, and expected outcomes into rendering contracts through content. Introduce persistence alongside the first workflow that requires it.
