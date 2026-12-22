# Clinora roadmap

The implemented everyday Finnish beta remains supported. The Full-Body Interactive 3D Anatomy Atlas is Clinora’s highest development priority and core product foundation. The planned platform is desktop-first web with responsive tablet and mobile support. Native Android and iOS development is deferred.

1. Full-body interactive 3D Anatomy Atlas. Evaluate muscles and skeleton together for entry. See the [product scope](docs/product.md#learning-contexts) for 2D Body Parts vocabulary and the separate Reproductive Anatomy destination inside Atlas.
2. Anatomical structure selection and exploration.
3. Medical Finnish vocabulary and terminology.
4. Pronunciation audio and contextual examples.
5. Interactive learning activities and quizzes.
6. My Vocabulary.
7. Spaced repetition and learning progress.

Defer active development of AI Voice, AI Conversation, Patient Simulator, Virtual Hospital, and other non-Atlas modules until their priority is reconsidered. Preserve the existing beta routes, providers, and data. Core Atlas learning must work without paid AI APIs or an OpenAI API key.

The [detailed phase plan](docs/Clinora_Phases.md) tracks status, task dependencies, and acceptance criteria. Use the [pilot review](PILOT-REVIEW.md) for learner evidence and [testing](docs/testing.md) for regressions.

| Phase | Dependencies | Deliverable and verification |
| --- | --- | --- |
| 0. Product pivot and rebranding | Existing beta | Document Clinora, rename runtime surfaces, preserve data and URLs, and verify builds and regressions. Healthcare modules remain planned. |
| 1. User validation and 3D asset feasibility | 0 | Run isolated full-body, multi-layer feasibility in Task 15 on desktop and real phones. In parallel, interview eight students and trial the small 2D workflow below. Task 1G requires both evidence branches and gates product integration. |
| 2. Anatomy Atlas foundation | 1, with asset and device evidence | Integrate a full-body architecture and enable layers cleared by 1G. Limit learner-facing content to approved targets. Verify equivalent 3D, 2D, and keyboard selection, lazy loading, and cleanup. |
| 3. Vocabulary and audio integration | 2 and language review | Connect region selection to inflections, examples, Finnish model audio, and saving. Verify reference integrity, playback errors, and recovery after reload. |
| 4. Interactive learning activities | 2–3 | Add Explore, Find It, Name It, and Listen & Identify. Verify first selection, replay, accessible input, correction feedback, and acceptance across content records. |
| 5. Virtual Hospital | 3–4 | Deferred. Add a data-driven 2D patient room with object vocabulary and listening tasks. Verify equivalent list selection and that a second room fixture uses the same contracts. |
| 6. Patient Simulator | 3–4, reviewed scenarios, voice fixture | Deferred. Add fictional patient objectives and voice/text communication. Verify equivalent replies, uncertainty, provider failures, text fallback, teardown, and minimal persistence. |
| 7. Vocabulary retention and review | 3, plus source links from 4–6 where available | Add collections, due reviews, and listening, speaking, recognition, and recall. Verify cross-session recovery, account isolation, duplicate retries, and scheduling with a controlled clock. |
| 8. Pilot testing and MVP refinement | 2–7 | Run the reviewed P0 workflow on real phones and desktop. Assess unaided completion, recall, repeat use, accessibility, device performance, and provider cost. Fix issues before expanding. |
| 9. Advanced healthcare modules | 8 and demand evidence | Sequence P1 Medical Dictionary and Clinical Procedures, P2 Medical Documentation, then P3 Shift Simulator. Verify inflected search, communication outcomes, note checks against fictional facts, and continuity across shift tasks. |

Task 73 still requires 72, 44, 53, and 64. Deferring Phases 5–6 can block Tasks 73–74 and Phase 8. The dependency decision is deferred. Phase 8 retains its scope and entry conditions.

## Proposed learning validation

If interviews support pain location, use a self-drawn 2D lower-limb map for the Phase 1 learner study. A learner explores the lower limb, learns *polvi*, hears a fictional patient describe pain below the knee, selects the location, asks a confirmation question in Finnish, saves the phrase, and takes a different review prompt after 24 hours.

Use five selectable locations, three listening prompts, and one patient exchange as described in [pain location](docs/pain-location.md). Verify wrong selections, confirmation and retry, saved-state reload, and due review. Change the topic if interviews establish a stronger recurring need. The five targets define this learning experiment. Technical feasibility uses full-body geometry and cannot establish demand, learning outcomes, or commercial viability.
