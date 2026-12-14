Sano Vaan Roadmap
Sano Vaan helps people handle everyday tasks in spoken Finnish. Each topic provides the vocabulary, listening and speaking practice, and conversation needed for a practical goal.
Milestones
Milestone	Deliverable	What to learn
Delivery call	One mobile web lesson with two paths through the call, entrance selection, written feedback, and a transcript fallback.	Can someone open a shared link and complete the task on a phone?
Web beta foundation	Use the three call lessons to verify the shared room, navigation, account and guest progress, recovery, and a reproducible same-origin release.	Can learners find a lesson, restore progress in another browser, and recover account access?
Next · One topic across three learning modes	Build Pick up a delivery with Vocabulary, Listen & Speak, and typed AI Conversation. Reuse the existing room and progress system.	Can a new learner move through the three activities on a phone and agree where to meet the courier?
Pronunciation assessment trial	Compare word-level feedback for short Finnish phrases with recordings reviewed by a Finnish speaker.	Does the feedback identify useful corrections consistently for the pilot audience?
First paid pack	Package the most useful situations for people new to Finland. Keep a free lesson and test interest in a one-time purchase.	Which lessons get repeat use? Are learners willing to pay for a set of situations they expect to face?
Expand by audience	Use pilot evidence to choose the next pack. One candidate is first shifts in hospitality, with tasks such as confirming a booking or checking a shift change.	Do learners or a training partner have a recurring need for that pack?


Web beta foundation checklist
- [x] Build Home, Library, Progress, and the lesson room with static-host-compatible navigation.
- [x] Connect the three sample lessons and persist account completion separately from guest progress.
- [x] Add password recovery, Privacy, Help, and a local same-origin release.
- [ ] Configure an authorized HTTPS staging host, SMTP sender, and support contact.
Next milestone checklist
- [x] Add the three learning tabs to the shell, with a Progress link in the header.
- [x] Build the linked delivery activities with vocabulary audio, model playback and browser recording, and a short typed courier chat.
- [x] Record completion for each activity using the existing guest and account progress paths.
- [ ] Have a Finnish speaker review the language, recordings, and courier scenario before the pilot.
- [ ] Test the full topic on phones with A1–A2 learners. Observe where they hesitate, use hints, or need help.

Pilot verification — 2026-12-14
- [x] On local Edge with a simulated 360 px phone viewport, a fresh guest completed all three activities, reached Entrance B, and still saw 3 of 3 after reloading Progress. The microphone and OpenAI responses were simulated.
- [x] At 430 px with microphone permission denied in the simulation, the guest found Continue to Conversation, reached Entrance B, and saw 2 of 3 after reload. Send remained reachable in both simulated phone viewports with the height reduced to represent the keyboard.
- [x] Exercise the four planned Conversation messages against the local fixture. The first three stayed in progress. The final agreement completed the lesson. With the backend started normally and no OpenAI credentials, the UI showed the configuration error and retained the learner’s message for retry.
- [ ] Run the four cases with a live model and record exact replies, objective statuses, and response times. `OPENAI_API_KEY` and `OPENAI_MODEL` were unset in the pilot check environment.
- [ ] Verify the full guest journey, microphone decisions, keyboard and reload on iPhone Safari and Android Chrome using authorized HTTPS staging. No approved staging URL or accessible phone was available for this check.
- [ ] Complete [Finnish review and recording sign-off](PILOT-REVIEW.md). The existing delivery clips are demos and `tulen alas` still needs audio.

Pilot gate. A first-time guest on a real phone can reach the Entrance B recap and see 3 of 3 after reloading Progress. Local simulation passed. Live model verification, real-phone testing on authorized HTTPS staging, and Finnish review remain open.

Pilot and next decisions
Follow up with a changed meeting point to see whether learners can reuse the phrases. Use the pilot and voluntary repeat use to decide which topic to build next. Revisit native mobile when regular use or phone-specific features justify the additional platform work.
