# Sano Vaan

Sano Vaan helps A1–A2 learners handle everyday situations in spoken Finnish. Read [design.md](design.md) for the learner experience, [ARCHITECTURE.md](ARCHITECTURE.md) for implementation decisions, and [ROADMAP.md](ROADMAP.md) for the current milestone.

## Web beta foundation

- Use one mobile-first React, TypeScript, and Vite shell with Home, Library, Progress, and a focused lesson room.
- Use delivery, maintenance rescheduling, and apartment viewing as sample activities behind the shared room. Keep navigation in the shell and lesson rules in the activity.
- Use static-host-compatible links. Count a lesson once per signed-in account or guest browser when its activity reaches review.
- Use English for the interface and translations, with Finnish for dialogue and pronunciation examples.
- Keep attempts in memory. Store signed-in completions in PostgreSQL and guest completions in the browser. Save failures leave the review available and offer retry.
- Authorize private API requests with the current server-side session. Keep auth, progress, and recovery on the same origin as the release.

## Implementation

- Keep scenario dialogue, translations, audio references, and the correct outcome together in a typed data record. Let the UI handle interaction and render from that record.
- Start audio from a learner action. Keep one clip active at a time and give learners replay, pause, and a text path if playback fails.
- Use semantic controls, visible keyboard focus, and text feedback. Set the language of Finnish text to Finnish, and keep the primary actions usable on a narrow phone.
- Follow the copy and visual tokens in [design.md](design.md). Update the relevant design section when a product decision changes the flow.
- Keep pronunciation and language claims grounded in the lesson content. Label temporary audio as demo audio, and have a native Finnish speaker review the final script and record the dialogue before a listening pilot.

## Verification

- Exercise shell navigation, Back, refresh, focus restoration, account isolation, progress retry, session expiry, and password recovery. Keep the warm-up, both call paths, audio fallback, retry, and switching lessons working.
- Check the flow at a narrow phone width and with keyboard controls on a desktop.
- Run the build and any relevant checks already defined in the project after implementation changes. Report any checks that could not be run.
