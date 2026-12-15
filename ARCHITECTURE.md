# Sano Vaan Architecture

Sano Vaan is a mobile-first web app built with React, TypeScript, and Vite. [design.md](design.md) describes the learner experience. [ROADMAP.md](ROADMAP.md) sets the implementation scope.

## Current beta

The beta uses one conversation catalogue. Topics contain levels, and each level links to one or more conversations. Guided delivery and the three scripted calls reuse the shared room, typed content, and progress paths.

| Component | Responsibility today |
| --- | --- |
| [App](src/app/App.tsx) | Owns the shell, hash routes, entry and return focus, and integration with auth and progress. The root opens Conversation practice. |
| [LessonRoom](src/app/LessonRoom.tsx) | Resolves the selected activity, shows its goal and exit, and renders guided delivery directly as a voice inbox. |
| [Lesson catalogue](src/content/lesson-catalogue.ts) | Lists routes and summaries by stable ID and resolves the matching typed activity. The frontend and backend share the [lesson revision map](backend/src/lesson-revisions.json). |
| [Delivery topic](src/content/delivery-topic.ts) and [call scenarios](src/content/scenarios/) | Define demo content and media references. The [shared delivery conversation record](backend/src/delivery-conversation.ts) supplies the goal, opener, hint, and meeting point to both builds. |
| [Lesson activities](src/features/lesson/) | Own recall, spoken self-review, and dialogue. ConversationLesson receives the character, opener, hint, recap, and limits from its activity. Adding opening and model clips enables its voice inbox. The scripted calls continue to use their own session rules. |
| [Auth](src/app/useAuth.ts) and [progress](src/app/useProgress.ts) | Restore account state, select guest or signed-in progress, and handle recoverable saves. |
| [Shell styles](src/app/shell.css) and [theme](src/app/theme.css) | Provide responsive layout, typography, focus treatments, and light and dark tokens. |

Hash routes support direct links and reloads on static hosts. The catalogue uses `#/practice`, `#/practice/:topic`, and `#/practice/:topic/:level`. Rooms use `#/lesson/:id`. Home and Library aliases return to the catalogue, and earlier skill page aliases open Deliveries at A1. Existing lesson IDs still resolve, including direct links to the earlier delivery exercises. App records the opening location so Back and room exit can restore focus. A room entered directly exits to its catalogue level.

Each demo has a typed record for its own content. The scripted delivery call `delivery-door-b` uses entrance A in its warm-up and expects entrance B in the call, including after clarification. The appointment calls use their own times and days. Prompts, audio references, number of steps, expected outcomes, and feedback follow the lesson’s data or activity rules.

### Audio, recording, and chat

The scripted calls and guided conversation share `VoiceMessage` and `PlaybackControls`. Guided delivery uses one player for the opening, model, learner recordings and character voice replies. Voice replies carry Finnish captions, and authored lines include English translations. Only follow the newest message when the learner is near the end of the thread.

The browser recording hook collects a playable blob and releases the stream. A learner action uploads the recording to the same-origin `POST /api/conversation/transcribe` endpoint for Finnish transcription. The composer holds the editable result before send. Submitted clips have inbox-owned object URLs so later recordings leave earlier messages playable. Starting over or leaving the room aborts requests and releases the attempt’s clips.

Guided delivery posts reviewed text with the turn history and requests voice through the same-origin `POST /api/conversation` endpoint. The server validates the history and derives the objective status using the delivery scenario. Voice generation reads the validated character reply, and audio is returned when its transcript matches the reply. A voice failure still returns the text and objective status. Retry reuses the pending learner turn. Maintenance and apartment viewing currently use authored scripted turns.

### Live voice

`#/voice` opens **Talk with AI** independently of Lesson Room. The [call hook](src/features/voice/useVoiceSession.ts) holds one active attempt, streams microphone input to a WebRTC peer, and attaches the remote track to the page’s audio element. Connection and Realtime events drive call status. Cleanup invalidates the attempt before releasing media and cancelling pending work, so late mic access or replies cannot restart a closed call.

The same-origin [voice session endpoint](backend/src/voice.ts) exchanges SDP using the existing Origin guard and its own request size, IP rate, and time limits. Express supplies the model configuration and Finnish instructions. The browser streams speech directly to OpenAI. Sano Vaan stores no call audio or transcripts and writes no completion for these calls. See [voice chat](docs/voice-chat.md).

## Next design — Topics, lessons, and activities

A topic can contain multiple lessons of increasing difficulty. A lesson defines a communication goal and links to the activities that serve that goal. A short reply may use listening and speaking, while a rescheduling lesson may need several turns and an updated agreement. Reuse the inbox with a new activity record and add its scenario and objective rules to the API when it needs live replies.

- **Shared catalogue.** Build on the existing catalogue and revision map. Supply stable IDs, published revisions, goals, metadata such as title and difficulty, and activity links. Keep demo content in typed records so its phrases, assets, and rules remain visible and testable.
- **App and LessonRoom.** App continues to own the shell, routes, and progress integration. LessonRoom owns the guided sequence and activity selection, using the lesson definition to decide what comes next and showing the goal, exit, and relevant progress.
- **Activity contracts.** Describe the content, state, and result each activity actually needs. A recall check can evaluate a choice, local speaking practice can record self-review, and a conversation can confirm a semantic outcome. A multi-turn lesson can define order, follow-up branches, changes of plan, and several valid outcomes. Keep specialised transitions and evaluation in the corresponding component or module.
- **Extension test.** Adding a lesson that uses supported activity types should chiefly change lesson data, catalogue registration, and assets. Add a contract and its renderer when a real lesson needs a new interaction. Use delivery first, then a multi-turn maintenance rescheduling lesson to see where the existing mechanisms need to grow.

Reuse the current shell, room, callbacks, and persistence before adding abstractions. Preserve the meaning of each existing ID and its historical completion. A completion for the original delivery call continues to describe that call.

### Completion, practice, and review

| Record | Meaning and storage |
| --- | --- |
| Completion | A durable record that a registered conversation or earlier exercise met its own completion rule. Guided delivery saves `delivery-practice` when the API confirms the objective from the submitted text. Earlier delivery activity completions keep their IDs and appear in Progress. The beta stores one completion per ID per guest browser or account. Account records preserve the first completion timestamp and revision. |
| Practice attempt | One run of an activity, with transient choices, recording, or dialogue as applicable. Attempts currently reset when the activity is left and started again. If later saved, associate them separately with the revision practised. |
| Next-day review result | A proposed self-report such as **Remembered** or **Needed a hint**, tied to the lesson reviewed. The pilot must verify how guests and accounts save and restore review work across visits. Keep that decision separate from completion and practice-attempt storage. |

## Account authentication and progress

The Express API, Prisma schema, and PostgreSQL migrations live in [backend/](backend/README.md). The shell restores account state through `GET /api/auth/me`. PostgreSQL stores normalized unique emails, Argon2id password hashes, and sessions. Authentication rotates session IDs. Protected requests enforce session expiry and the current credential version. Reset links use expiring digests. A transaction consumes the token and increments the credential version so earlier sessions, including racing logins, cannot be used.

`/api/progress` uses the validated session account. A composite key and conflict-safe insert preserve the first timestamp and revision. Guest progress stays separate in browser storage. The shell discards stale responses after an account change and offers retry for failed loads and saves. Completion writes carry no attempt transcripts or scores.

Apply exact-origin checks to POST and PUT. Vite proxies `/api` for development and preview. Express can serve the static build and API on one origin. Keep credentials on the backend and use the [backend run instructions](backend/README.md) for PostgreSQL, HTTPS proxy trust, recovery mail, and support settings.

## Publishing and verification

Review Finnish and English together before recording. Check each recording against its transcript and ship them in the same release. Give a changed clip a new asset name when the spoken information changes.

Use the acceptance criteria in [design.md](design.md). Verify direct links and return focus, playback failure, microphone teardown, chat retry, each lesson’s reachable branches and valid outcomes, and guest and account completion after reload. When guided lessons and review are implemented, verify transitions between activities, restoration of prior completions, and the selected approach to restoring review work.
