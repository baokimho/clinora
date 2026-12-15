# Sano Vaan

Sano Vaan helps people who are new to Finland practise communicating in everyday situations. The first pilot is for A1–A2 learners who have heard some Finnish, can follow part of a conversation, and often get stuck when it is their turn to reply. Read [design.md](design.md) for the learner experience, [ARCHITECTURE.md](ARCHITECTURE.md) for implementation decisions, and [ROADMAP.md](ROADMAP.md) for scope.

## Current milestone

- Take scope from [ROADMAP.md](ROADMAP.md). Use **Conversation practice** as the main learning entry. Guide learners from a topic to a level and a conversation. In guided delivery, open the voice inbox with the first courier message and keep support, replies and the result in that thread.
- Use delivery, maintenance rescheduling, and apartment viewing as demo content. Delivery exercises Finnish transcription, playback and editable replies through the API. The scripted calls verify shared playback, transcripts, branches, and progress.
- Keep saved progress and existing shared URLs valid. Add lessons in the catalogue and reuse activity contracts where they fit.

## Implementation

- Give each new lesson a practical communication goal. Use a typed record for its content and an activity contract that fits the interaction and its result. Reuse supported activities. Add new contracts and rendering only when a real lesson needs a new interaction.
- Keep the shell, routes, and progress integration in App. Keep guided flow and activity selection in LessonRoom. Put specialised interaction and decision rules in the activity component or module.
- Keep existing IDs and completion history meaningful. Register stable IDs and revisions. Save account completions in PostgreSQL and guest completions in the browser. Keep the result visible and offer a retry if saving fails.
- Use the existing same-origin Express API and stateful session for private account data. Keep service credentials on the backend.
- Use English for the interface and translations, and Finnish for vocabulary, dialogue, and model phrases. Set the language of Finnish text with `lang="fi"`.
- Start audio from a learner action. Keep one clip active at a time and offer replay, pause, and a text path when playback fails.
- Upload a recording when the learner chooses to transcribe it. Keep recordings and transcripts in the active attempt, and let the learner check the transcript before sending it as a reply.
- Use semantic controls, visible keyboard focus, and text feedback. Keep primary actions usable on narrow phones and follow the visual tokens in [design.md](design.md). Update the relevant design section when a product decision changes the flow.
- Base pronunciation and meaning feedback on evidence the activity can assess. Keep local speaking self-review separate from a confirmed conversation outcome. Label temporary audio **Demo voice** and have a native Finnish speaker review the script and recordings before the pilot.

## Verification

- Exercise the lesson’s own paths and outcomes. Verify Back, refresh, exit focus, guest and account progress, and applicable audio, microphone, and chat recovery paths. Use the current demos to check that existing flows still work.
- Run auth and password recovery regressions when shell navigation or account state changes. Check narrow-phone layouts and desktop keyboard operation.
- Run the build and relevant project checks after implementation changes. Report checks that could not be run.
