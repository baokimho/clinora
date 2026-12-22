# Clinora Architecture

Clinora’s web beta uses React, TypeScript, and Vite. Planned Atlas development targets desktop web first, with responsive tablet and mobile web. Native Android and iOS are deferred. [Design](design.md) describes interaction requirements. [Roadmap](ROADMAP.md) sets implementation scope.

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

The same-origin [voice session endpoint](backend/src/voice.ts) exchanges SDP using the existing Origin guard and its own request size, IP rate, and time limits. Express supplies the model configuration and Finnish instructions. The browser streams speech directly to OpenAI. Clinora stores no call audio or transcripts and writes no completion for these calls. See [voice chat](docs/voice-chat.md).


## Proposed platform boundaries

Keep the React/Vite frontend and Express/Prisma/PostgreSQL API as one deployable application. Keep the existing sessions, OpenAI adapters, and WebRTC negotiation. Add domain responsibilities inside the application as workflows need them.

| Boundary | Responsibility |
| --- | --- |
| User accounts | Identity, sessions, recovery, and account ownership. |
| Learning content | Published versions of lessons, prompts, facts, and objectives. |
| Languages and professions | Curriculum selection by locale, proficiency, and profession. Rendering receives content and language metadata. |
| Vocabulary | Lexical entries, inflections, contextual examples, and links to source content. |
| Anatomical structures and environments | Stable structure, region, and object IDs linked to versioned 3D nodes or 2D selection targets. |
| Learning activities | Typed inputs, learner interactions, and observable outcomes. |
| Conversations | Fictional scenario facts, turns, and evidence of the communication goal. |
| Audio | Reviewed assets, playback, and transient recording and transcription. |
| Review scheduling | Account-owned saved items, review observations, and due times. |
| Progress tracking | Versioned lesson completion and minimal outcomes, separate from review and transcripts. |
| AI provider integrations | Server-side credentials, adapters, request limits, and provider error handling. |

See [content model](docs/content-model.md) for stable relationships. Reuse App, LessonRoom, and existing activity contracts where they fit. Add contracts alongside concrete learning flows. Validate references at publication and keep model node IDs separate from learning and vocabulary IDs.

### Planned Atlas architecture

- Support full-body, simultaneous anatomical layers from the feasibility stage. Approved learning targets determine the published vocabulary and activities. Preserve equivalent accessible 2D and keyboard selection for those targets.
- Keep anatomy IDs independent of Blender object names, mesh names, and indices. Preserve anatomical hierarchy and laterality. Version mappings to support multiple meshes per structure, shared geometry with independently selectable placements, and replacement assets. Use common coordinates, scale, and alignment across layers.
- Keep learning content and business logic outside geometry. Treat GLB/glTF as an experimental delivery format. A file can contain multiple structures. Keep loaders and mappings independent of the source dataset.
- Render on the learner’s device. Use local assets in development. Production object storage and CDN delivery are options, including Cloudflare R2. Use PostgreSQL for application metadata, mappings, vocabulary, and learning data when needed. Keep binary models outside PostgreSQL.
- The [isolated Task 15 prototype](prototypes/atlas/README.md) uses Three.js and React Three Fiber with React, TypeScript and Vite. Decide production packaging, renderer, database schema and delivery infrastructure after the relevant evidence. See the [asset pipeline](docs/atlas-asset-pipeline.md) and [benchmark protocol](docs/atlas-performance.md).
- Keep the Task 15 prototype independent of the main shell, authentication, database, lessons, and AI. Task 1G gates product integration. Core Atlas viewing and learning must operate without paid AI or an OpenAI API key. Use reviewed audio, text, and content-defined feedback. Existing provider integrations operate independently.

#### Approved Atlas loading and resource lifecycle

- The Full Body 3D entry candidate requests Muscular System and Skeletal System together after verifying package contents. Either can become interactive first. Exclude Body Surface and load dedicated reproductive geometry only after deliberate entry into Reproductive Anatomy. Keep downloads off unrelated routes. Load further systems on demand. Predictive prefetch needs evidence and a separate decision. See the [layer interaction specification](docs/anatomy-atlas.md#layer-loading-and-interaction).
- Keep requested, loading, loaded, visibility, opacity, selectability, highlight, isolation, and resource residency independently manageable. A loaded layer can be hidden and cached. Pick eligible structures explicitly. Leave interfaces, state libraries, and renderer-specific mechanisms open.
- Coordinate asynchronous requests by asset revision. Deduplicate concurrent requests, honor the latest intent after rapid toggles, and discard stale results. Keep the current scene interactive during incremental loading and retry. On exit, cancel work where supported and release late downloads, decoded data, or GPU resources owned by the viewer.
- Track HTTP/browser cache, downloaded binary data, decoded geometry and materials, and GPU resources separately. Browser cache hits can still require decoding and GPU preparation. Reuse compatible resources and avoid duplicate downloads and unnecessary decoding. Retain frequently used layers within the device memory budget. Evict inactive layers under memory pressure. Release viewer-owned resources, listeners and render loops on teardown, and keep shared resources alive while in use. Pair every reused asset revision with a compatible mapping. See the [asset pipeline](docs/atlas-asset-pipeline.md#layer-delivery-and-revisions).
- For subsequent multi-layer work, deduplicate in-flight requests by asset revision, retry failed requests from their layer controls, and release unclaimed results that complete after cancellation. Base adaptive retention decisions on measured device behavior.
- Leave memory budgets, eviction algorithm and any LRU policy, resident-layer limits, cache duration, prefetch, device quality tiers, compression, geometry optimization, and production CDN configuration open until benchmark evidence. A caching framework or service worker is optional.

Evaluate FSRS for review after collecting retention evidence.

## Brand transition

Clinora reads known guest completions on the same origin and migrates them to the new namespace. A failed copy keeps the original available for a later load. The session cookie rename requires users to sign in again. Existing lesson IDs, account data, and Prisma migrations carry forward. See [database upgrade instructions](backend/README.md#existing-installations).

## Account authentication and progress


The Express API, Prisma schema, and PostgreSQL migrations live in [backend/](backend/README.md). The shell restores account state through `GET /api/auth/me`. PostgreSQL stores normalized unique emails, Argon2id password hashes, and sessions. Authentication rotates session IDs. Protected requests enforce session expiry and the current credential version. Reset links use expiring digests. A transaction consumes the token and increments the credential version so earlier sessions, including racing logins, cannot be used.

`/api/progress` uses the validated session account. A composite key and conflict-safe insert preserve the first timestamp and revision. Guest progress stays separate in browser storage. The shell discards stale responses after an account change and offers retry for failed loads and saves. Completion writes carry no attempt transcripts or scores.

Apply exact-origin checks to POST and PUT. Vite proxies `/api` for development and preview. Express can serve the static build and API on one origin. Keep credentials on the backend and use the [backend run instructions](backend/README.md) for PostgreSQL, HTTPS proxy trust, recovery mail, and support settings.

## Publishing and verification

Review Finnish and English together before recording. Check each recording against its transcript and ship them in the same release. Give a changed clip a new asset name when the spoken information changes.

Use [design](design.md) for interaction expectations, [testing](docs/testing.md) for repeatable checks, and [pilot review](PILOT-REVIEW.md) for language, clinical, and device sign-off.
