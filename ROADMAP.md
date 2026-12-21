# Clinora roadmap

The baseline is the implemented everyday Finnish beta. Phase 0 covers the completed rebrand and documentation. The remaining phases are proposals. This roadmap defines high-level milestones and dependencies. Use the [detailed phase plan](docs/Clinora_Phases.md) for numbered tasks, their sequencing, dependencies, deliverables, and acceptance criteria. Use the [pilot review](PILOT-REVIEW.md) for the study protocol and decision criteria, and [testing](docs/testing.md) for regression checks.

| Phase | Dependencies | Deliverable and verification |
| --- | --- | --- |
| 0. Product pivot and rebranding | Existing beta | Document Clinora, rename runtime surfaces, preserve data and URLs, and verify builds and regressions. Healthcare modules remain planned. |
| 1. User validation and 3D asset feasibility | 0 | Interview eight students, test rights and representative phone performance, and trial the thin 2D workflow below. Record decisions and results using the proposed pilot criteria. |
| 2. Anatomy Atlas foundation | 1, with asset and device evidence | Render reviewed lower-limb regions with rotation, zoom, pan, and selection. Verify equivalent 2D and keyboard access, mapped targets, lazy loading, and cleanup. |
| 3. Vocabulary and audio integration | 2 and language review | Connect region selection to inflections, examples, Finnish model audio, and saving. Verify reference integrity, playback errors, and recovery after reload. |
| 4. Interactive learning activities | 2–3 | Add Explore, Find It, Name It, and Listen & Identify. Verify first selection, replay, accessible input, correction feedback, and acceptance across content records. |
| 5. Virtual Hospital | 3–4 | Add a data-driven 2D patient room with object vocabulary and listening tasks. Verify equivalent list selection and that a second room fixture uses the same contracts. |
| 6. Patient Simulator | 3–4, reviewed scenarios, voice fixture | Add fictional patient objectives and voice/text communication. Verify equivalent replies, uncertainty, provider failures, text fallback, teardown, and minimal persistence. |
| 7. Vocabulary retention and review | 3, plus source links from 4–6 where available | Add collections, due reviews, and listening, speaking, recognition, and recall. Verify cross-session recovery, account isolation, duplicate retries, and scheduling with a controlled clock. |
| 8. Pilot testing and MVP refinement | 2–7 | Run the reviewed P0 workflow on real phones and desktop. Assess unaided completion, recall, repeat use, accessibility, device performance, and provider cost. Fix issues before expanding. |
| 9. Advanced healthcare modules | 8 and demand evidence | Sequence P1 Medical Dictionary and Clinical Procedures, P2 Medical Documentation, then P3 Shift Simulator. Verify inflected search, communication outcomes, note checks against fictional facts, and continuity across shift tasks. |

## Early end-to-end prototype

In Phase 1, use a self-drawn 2D lower-limb map until 3D rights and phone feasibility are established. Keep the prototype small enough to revise after interviews. A learner explores the lower limb, learns *polvi*, hears a fictional patient describe pain below the knee, selects the location, asks a confirmation question in Finnish, saves the phrase, and takes a different review prompt after 24 hours.

Use five selectable locations, three listening prompts, and one patient exchange as described in [pain location](docs/pain-location.md). Verify wrong selections, confirmation and retry, saved-state reload, and due review. Change the topic if interviews establish a stronger recurring need. The scenario is a validation exercise for reusable modules.
