# Sano Vaan backend

Use Node.js 24 LTS, npm, and PostgreSQL. Run the following commands from the repository root.

## Local setup

1. Start PostgreSQL with `docker compose -f backend/compose.yaml up -d`. If you already run PostgreSQL, create a database and configure its connection URL instead. The Compose credentials are for local development.
2. Copy `backend/.env.example` to `backend/.env`. On PowerShell, run `Copy-Item backend/.env.example backend/.env`. Set `DATABASE_URL` if needed, then replace the placeholder `SESSION_SECRET` with a random value. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
3. Run `npm ci --prefix backend`, `npm run migrate --prefix backend`, then `npm run generate --prefix backend`. On a fresh database, migrations create users, sessions, completions, and reset tokens. Existing users sign in again after the beta migration.
4. Run `npm run dev --prefix backend` in one terminal. In a second terminal, run `npm ci` and `npm run dev`. Open the Vite address, usually `http://localhost:5173`.
5. For the built frontend, run `npm run build` then `npm run preview` while the API is running. The default preview is `http://localhost:4173`.

Vite forwards `/api` to `http://127.0.0.1:3001` in both modes. If the backend port changes, set `API_PROXY_TARGET` in the root `.env`. If the Vite address changes, add its exact origin to `AUTH_ORIGINS` in `backend/.env`.

## API

Set `OPENAI_API_KEY` and `OPENAI_MODEL` in `backend/.env` to enable Conversation. Choose a Responses API model with Structured Outputs support. The voice inbox defaults to `gpt-transcribe` for Finnish transcription and `gpt-audio-1.5` with the `alloy` voice for spoken replies. Set `OPENAI_TRANSCRIPTION_MODEL`, `OPENAI_AUDIO_MODEL` or `OPENAI_AUDIO_VOICE` to override those defaults. Keep the key in the backend environment.

**Talk with AI** uses the same backend key and a separate Realtime model. Defaults are `OPENAI_REALTIME_MODEL=gpt-realtime-2.1`, `OPENAI_REALTIME_VOICE=marin`, and `OPENAI_REALTIME_VAD=semantic_vad` with low eagerness. Set `OPENAI_REALTIME_VAD=server_vad` for an acoustic VAD fallback with a one-second silence window. Open `/#/voice` on localhost or authorized HTTPS. Express sends the SDP offer and session configuration to OpenAI. The live microphone and AI audio stream between the browser and OpenAI over WebRTC.

The API forwards the recording when a learner requests transcription. It sends the scenario and reviewed chat history to the Responses API and the character’s reply text to Chat Completions for audio, both with `store: false`. Sano Vaan saves completion separately from the active chat. Provider retention for requests and generated audio follows the [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data).

| Method and route | Result |
| --- | --- |
| `POST /api/auth/register` | Accepts JSON `{ email, password }`. Creates a user and signs in. Returns `201` and `{ user }`. |
| `POST /api/auth/login` | Accepts the same fields. Returns `200` and `{ user }` on success, or a generic `401` for invalid credentials. |
| `GET /api/auth/me` | Returns `200` and `{ user }` with a valid session, or `401`. |
| `POST /api/auth/logout` | Deletes the session and clears the cookie. Returns `204`. |
| `POST /api/auth/forgot-password` | Accepts `{ email }`. Returns the same `202` for known and unknown accounts. |
| `POST /api/auth/reset-password` | Accepts `{ token, password }`. A valid unused link returns `204` and invalidates earlier sessions. |
| `GET /api/progress` | Returns the signed-in account’s `{ completions }`. |
| `PUT /api/progress/:lessonId` | Returns `{ completion }` with the original timestamp and revision on retry. |
| `POST /api/conversation` | Accepts `{ activityId, turns, voice? }` from guests and accounts. Alternating `learner` and `courier` turns carry `text`, start and end with a learner, and omit the opening. Returns `{ reply, objectiveStatus }`, with base64 WAV `audio` when voice is requested and available. Limit 5 learner turns, 120 characters per message and 4 KB per request. |
| `POST /api/conversation/transcribe` | Accepts a raw WebM, MP4, Ogg, WAV or MP3 audio body up to 1 MiB with its audio content type. Returns `{ text }` for review in the composer. |
| `POST /api/voice/session` | Accepts an `application/sdp` audio offer up to 32 KiB and returns an SDP answer. Guest and account callers share a limit of 10 starts per IP per five minutes. The upstream exchange times out after 12 seconds. |

The user payload contains `id`, `email`, and `createdAt`. POST and PUT requests need an exact allowed `Origin`. The two conversation routes share a limit of 30 requests per IP per five minutes. Per-IP limits in one API process are 10 sign-ins, five reset-link requests, and 10 reset submissions per 15 minutes. Sessions expire after seven days. Guest progress stays browser-local. Signed-in progress uses the account’s database records.

## Same-origin release and staging

1. Provision PostgreSQL with persistent storage. For a local disposable database, use the development Compose service or create a new database in your local PostgreSQL instance.
2. For a local release on `http://127.0.0.1:4180`, set `API_PORT=4180`, `STATIC_DIR=../dist`, `NODE_ENV=development`, `AUTH_ORIGINS=http://127.0.0.1:4180`, `PUBLIC_ORIGIN=http://127.0.0.1:4180`, and `MAIL_SINK_DIR=.mail-sink` in `backend/.env`. Keep the inbox in a hidden backend directory or outside the frontend workspace because it contains usable reset links.
3. Build with `npm ci`, `npm ci --prefix backend`, `npm run build`, and `npm run build --prefix backend`. Run `npm run migrate --prefix backend` as the release step. Drain old API processes before applying the session-format migration.
4. Start with `npm start --prefix backend`. Express serves the built frontend from `STATIC_DIR` and mounts `/api` on the same origin. Hash routes work on refresh. To run Vite against this API, set the root `API_PROXY_TARGET` and add the Vite origin to `AUTH_ORIGINS`.

For hosted staging, set `NODE_ENV=production` and configure `DATABASE_URL` and a generated `SESSION_SECRET`. Put the public HTTPS origin in `PUBLIC_ORIGIN` and `AUTH_ORIGINS`. Place the API behind a TLS reverse proxy that overwrites forwarded headers and set `TRUST_PROXY` to that proxy’s trusted address or subnet. Set `SMTP_URL` to the provider’s authenticated SMTP URL, `MAIL_FROM` to an approved sender, and `SUPPORT_EMAIL` to a staffed address. Production uses a Secure cookie and rejects local mail sinks. Multiple instances require the same session secret, shared PostgreSQL, and a shared edge rate limit.

Reset links expire after 30 minutes. The database stores digests and credential versions, and a successful reset consumes its token and updates the password in one transaction. Sessions with an earlier credential version cannot use protected endpoints. The UI strips the fragment token when it opens the reset screen.

## Checks

Run `npm run build --prefix backend` before `npm test --prefix backend`. Use a dedicated PostgreSQL test database, a running API, and `MAIL_SINK_DIR`. From `backend/`, use `node --env-file=<file> --test` when using a separate environment file. Set `AUTH_TEST_URL` if the API uses a port other than 3001.

Run `npm test` for frontend regression. For live account and recovery checks, set `AUTH_E2E=1` and `AUTH_MAIL_SINK` to the test inbox’s absolute path. For the local release set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4180`. Browser tests create sample users. Restart the local test API between API and browser suites to reset its per-process limits.

For the voice inbox browser tests, set `CONVERSATION_E2E=1` and run the local release against the test database. From `backend/`, launch it with `node --import ./test-support/openai-fixture.mjs dist/server.js` and set `OPENAI_API_KEY` and `OPENAI_MODEL` to placeholder values in that test process. The preload provides deterministic transcripts and replies and serves a demo WAV for generated audio. Use the normal start command outside tests.

Set `VOICE_E2E=1` with the same fixture server to run the live voice browser tests through Express. Use the default semantic VAD configuration for this fixture. Without that flag the browser suite stubs the SDP exchange. Both modes simulate the browser peer, microphone, and Realtime events. Run `node --test test/voice.test.mjs` from `backend/` after building to test the route without PostgreSQL or external requests. For a live check, use the normal start command with an authorized API key, grant mic access, and follow [voice chat acceptance checks](../docs/voice-chat.md#acceptance-checks).

Security references [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [OWASP password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), and [Express production security](https://expressjs.com/en/advanced/best-practice-security.html).
