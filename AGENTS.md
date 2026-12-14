Sano Vaan
Sano Vaan helps A1–A2 learners handle everyday situations in spoken Finnish. Read [design.md](design.md) for the learner experience, [ARCHITECTURE.md](ARCHITECTURE.md) for implementation decisions, and [ROADMAP.md](ROADMAP.md) for the current milestone.
Next milestone
- Follow [ROADMAP.md](ROADMAP.md) for the current scope. Build Pick up a delivery across Vocabulary, Listen & Speak, and Conversation using the learner flow in [design.md](design.md).
- Use the existing React, TypeScript, and Vite shell and shared Lesson Room. Put Progress in the header and keep the existing scripted lessons reachable.
- Use English for the interface and translations, with Finnish for vocabulary, dialogue, and model phrases.
- Keep existing lesson IDs and their completion history valid. Register stable IDs for the new activities. Save account completions in PostgreSQL and guest completions in the browser. Offer a retry from the result when a save fails.
- Use the existing same-origin Express API and stateful session for private account data. Keep service credentials in the backend.
Implementation
- Keep scenario dialogue, translations, audio references, and the correct outcome together in a typed data record. Let the UI handle interaction and render from that record.
- Start audio from a learner action. Keep one clip active at a time and give learners replay, pause, and a text path if playback fails.
- Use semantic controls, visible keyboard focus, and text feedback. Set the language of Finnish text to Finnish, and keep the primary actions usable on a narrow phone.
- Follow the copy and visual tokens in [design.md](design.md). Update the relevant design section when a product decision changes the flow.
- Keep pronunciation and language claims grounded in the lesson content. Label temporary audio as demo audio, and have a native Finnish speaker review the final script and record the dialogue before a listening pilot.
Verification
- Exercise the delivery topic across all three modes, including microphone permission and chat retry. Verify browser Back, refresh, exit focus, guest and account progress, and the existing scripted call paths. Run the relevant auth and recovery regressions when shell navigation or account state changes.
- Check the flow at a narrow phone width and with keyboard controls on a desktop.
- Run the build and any relevant checks already defined in the project after implementation changes. Report any checks that could not be run.