Sano Vaan Architecture
This is the working design for a mobile-first web app. The first release uses React, TypeScript, and Vite. [design.md](design.md) defines the learner experience. [ROADMAP.md](ROADMAP.md) describes the milestones and the evidence for expanding.
Application structure
In the current web beta, the app shell owns Home, Library, Progress, and the lesson room. Delivery, maintenance, and apartment viewing exercise the same room and inbox activity. A new single-choice lesson supplies its goal, example, dialogue, recordings, answer options, and feedback as scenario content.
App and lesson files
Paths are relative to the project root.
Path	Responsibility
src/main.tsx	Mounts the React app.
src/app/App.tsx	Owns hash navigation, shell destinations, entry and return focus, and account and progress notices.
src/app/LessonRoom.tsx	Owns the lesson title, goal, exit, and optional step indicator. Resolves the lesson and passes step and completion callbacks.
src/app/useAuth.ts and src/app/useProgress.ts	Share account state across the shell, switch progress source, and track recoverable saves.
src/app/shell.css	Defines the app bar, responsive navigation, shell cards, and lesson room layout using theme tokens.
src/app/theme.css	Defines shared typography, spacing, and the light and dark theme tokens from [design.md](design.md).
src/features/lesson/InboxLesson.tsx	Renders the warm-up, conversation, inline answer card, and review from the selected scenario.
src/features/lesson/PlaybackControls.tsx	Renders a clip’s play, pause, resume, replay, and retry action and announces its playback status.
src/features/lesson/lesson-session.ts	Uses plain TypeScript to determine the next step, evaluate the selected option, and reset the attempt.
src/features/lesson/useLessonAudio.ts	Owns browser playback for one clip at a time and handles play, pause, replay, and playback errors.
src/content/scenario.types.ts	Defines the typed scenario contract shared by the lesson runtime and content records.
src/content/lesson-catalogue.ts	Exposes typed title and goal summaries for the shell and resolves activity content by stable lesson ID.
src/content/scenarios/	Holds the delivery, maintenance, and apartment viewing records with dialogue, translations, clip references, options, and feedback.
public/audio/<scenario-id>/	Holds the audio clips referenced by each scenario.


Data flow
App uses the catalogue summaries for Home, Library, and Progress. Routes are #/home, #/library, #/progress, and #/lesson/<id>. The root opens Home. Hash routes refresh on static hosting without route rewrites. A launch records its origin in browser history so exit can return through that entry. Direct lesson URLs fall back to Library on exit.

LessonRoom resolves the selected ID and passes the scenario and callbacks to InboxLesson. The activity owns warm-up and call state, reports its phase, and emits completion when it reaches review. It checks the practice choice against its own key and delegates call actions to lesson-session.ts. The shared lesson revision map supplies the frontend records and the server catalogue.

The browser is the runtime. The static bundle includes the activities and assets. Attempts live in memory while a room is mounted and fresh attempts start at the warm-up. Completion survives a reload in the current browser.
Next milestone — Three learning modes
Component	Responsibility
Topic catalogue	Group the practical goal, reviewed phrases and audio, and stable activity IDs for Vocabulary, Listen & Speak, and Conversation.
App shell	Show the learning tabs and a header link to Progress. Preserve direct lesson links, browser history, and focus restoration. Give existing Home and Library links a valid destination.
Lesson Room	Resolve activities by ID. Keep vocabulary, recording, and conversation rules in the activity views. Reuse the existing step and completion callbacks.
Listen & Speak	Start capture on a learner action. Replay the practice recording locally. Release the microphone and stop playback when leaving or restarting.
Conversation API	Use same-origin Express. Build the courier role and goal from reviewed topic data on the server. Validate requests, bound the number and size of turns, and keep credentials on the server. Return a short reply and a constrained objective status.
Completion	Register new IDs in the catalogue used by both the frontend and API. Reuse idempotent account completion and guest browser storage. Derive topic progress from the three activity IDs.


Keep existing call IDs and saved records valid. Each new activity reports completion according to [design.md](design.md). An existing delivery-call completion counts for that call. Keep recordings and active chat history transient in the browser, and send the text turns needed for the role-play through Express. Preserve the learner's last message for retry when a chat request fails.
Account authentication
The Vite frontend stays at the root. The Express API, Prisma schema, and PostgreSQL migrations live in [backend/](backend/README.md). The shell uses same-origin /api/auth calls and restores account state with GET /api/auth/me. Guest access to lessons and browser-local progress work independently.

PostgreSQL stores normalized unique emails, Argon2id password hashes, and sessions. Authentication rotates the session ID. Protected requests enforce a fixed expiry and the current credential version. Recovery stores a token digest and expiry. Its transaction consumes the token, updates the password, and increments the credential version. Sessions issued with earlier credentials fail validation, including sessions issued by a login that races with the reset. The migration clears legacy sessions and the runtime also rejects sessions without a version.

/api/progress scopes reads and writes to the validated session account. The composite key and conflict-safe insert preserve the first timestamp and revision. Guest records stay separate. The browser discards stale responses after an account change and offers retry for failed saves or loads. Completion writes carry no attempts or scores.

Exact-origin POST and PUT checks run at the API. Vite proxies /api in development and preview. Express can serve the static build with the API on one origin. PostgreSQL, TLS proxy trust, recovery mail, and support settings are described in [the backend run instructions](backend/README.md).
Lesson content
Field	Purpose
id and revision	Identify the scenario and the particular published exercise. Keep the ID stable through revisions of the same scenario.
Title, goal, and prompt	Name the lesson, state the learner’s task, and introduce the call in English.
Dialogue and optional clarification	Hold Finnish lines, English translations, and references to their audio clips.
Answer options and expected outcome	Give each option a stable ID and label. Evaluate the selected ID against the expected outcome.
Warm-up	Holds the Finnish example and English translation, optional recording, highlighted phrase with its meaning, and an independent question, options, answer key, and feedback.
Review	State the correct outcome and give the exact Finnish cue and English meaning. Explanations can apply to all options or to individual answers. A review can include a spoken Finnish note.


For delivery-door-b, the warm-up uses the entrance A example and the call’s expected answer is entrance-b, including after the clarification reply. The appointment warm-ups use their own times and day, with text examples and recorded calls.
Adding a scripted call scenario
For another single-choice lesson, add a scenario record and its recordings to the catalogue. If a later task needs calendar selection, add a calendar view while keeping progression and result evaluation in the shared session logic.

Write each script, review the Finnish and English together, then record and check the audio against the transcript. Publish the matching content and clips in the same release. Give changed clips new asset names when the expected spoken information changes. Keep earlier attempt results tied to the revision learners actually heard once progress is saved.
Attempts and audio
An attempt moves from start to listening, optionally to clarification, then to the answer and review. Both listening paths reach the same answer state. Requesting clarification preserves the same route to a correct result. Retrying resets the attempt and stops the previous clip. Leaving a room unmounts its activity and stops playback.

Start playback from a user action, keep one clip active, and keep playback errors separate from the learner's answer. A failed clip still leaves the transcript and answer available. Apply playback events only to the current clip and attempt.

The inbox keeps practice state separate from the call attempt. The audio hook reports which active clip finished or failed. Only a matching completion unlocks the current turn’s answer card, and replay preserves an unlock. Clarification appends the learner’s line and starts the caller’s reply from the same click. The answer card lives inside the current voice turn in document order. Conversation height follows its content and the page scrolls normally.
Growth decisions
When the need appears	Design direction
Learners need to search or filter a larger catalogue	Move the lesson list into src/features/catalog/.
Learners need attempts or scores after a reload	Record attempts separately from unique completions and associate them with scenario revisions.
Learners need paid packs	Add entitlements to the existing backend when that milestone starts.
Publishing content from the repository starts slowing down lessons	Add authoring and review tools around the existing scenario format. Use a validation step so expected answers and clip references resolve before publication.
A native mobile release becomes worthwhile	Reuse the framework-independent scenario data and rules where practical. Build the native interface and audio controls for that platform.


Verification
Use the next milestone acceptance criteria in [design.md](design.md) for the three learning modes. Cover recording teardown, chat retry, and transitions between activities. As lessons are added, verify that each option resolves to the expected feedback, both branches reach an answer, and every referenced audio clip matches its transcript. Exercise playback failure, restart, and keyboard controls when the shared flow changes.