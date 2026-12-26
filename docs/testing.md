# Testing Clinora

Use isolated PostgreSQL storage and a test mail sink. Keep real credentials, production data, and live AI requests outside these checks. See [backend setup](../backend/README.md) for server and database configuration.

## Build

From the repository root:

```sh
npm exec -- tsc --noEmit
npm run build
npm run generate --prefix backend
npm run build --prefix backend
```

Run the standalone backend type check from `backend/` with `npm exec -- tsc --noEmit` so TypeScript uses its own project configuration.

## Backend and browser regression

- Migrate an isolated database and run a same-origin API serving the frontend build. Set a test-only session secret, explicit local origin, and a private local `MAIL_SINK_DIR`. Use `AUTH_TEST_URL` when the backend is off port 3001.
- Start the built API from `backend/` with `node --import ./test-support/openai-fixture.mjs dist/server.js`. Set placeholder `OPENAI_API_KEY` and `OPENAI_MODEL` in that process, and use the default semantic VAD. The fixture handles transcription, model replies, audio, and SDP.
- Run `npm test --prefix backend` against a dedicated test configuration or run `node --env-file=<test-env> --test` from `backend/`. With no database, `node --test test/conversation.test.mjs test/voice.test.mjs` checks those endpoints directly after build.
- Restart the isolated API between backend and browser runs to reset process rate limits. Set `PLAYWRIGHT_BASE_URL` to the same-origin fixture server, `AUTH_E2E=1`, `AUTH_MAIL_SINK` to the absolute test inbox path, `CONVERSATION_E2E=1`, and `VOICE_E2E=1`. Run `npm test` at the root. Use installed Chromium or set `PLAYWRIGHT_CHANNEL` to an installed supported browser such as `msedge`.
- With no test API, `npm test` starts Vite preview. Account and full-stack cases skip, while most shell, lesson, conversation recovery, and simulated WebRTC paths run.

Check Clinora titles and account surfaces, legacy guest storage on reload, existing routes and progress IDs, auth restoration and recovery, keyboard focus, narrow-phone layouts, playback, microphone teardown, retry, and [voice events](voice-chat.md#acceptance-checks). Validate local Markdown links and run `git diff --check` before committing. Track human and device review separately in [pilot review](../PILOT-REVIEW.md).

## Atlas verification

- For Task 15, use the [isolated viewer and browser checks](../prototypes/atlas/README.md#check), [asset validation checks](atlas-asset-pipeline.md#export-and-reimport-checks), and [benchmark protocol](atlas-performance.md). Record desktop and real-phone evidence separately from learning trials.
- For the viewer, verify [layer interaction](anatomy-atlas.md#layer-loading-and-interaction). Test both defaults at 100%, each alone, multiple opacity combinations, both hidden, camera and viewer reset, independent retry and late-load visibility. Verify checked switches, zero opacity recovery, system framing and Restore, late or failed isolation requests, keyboard and touch controls, and reduced motion. For the internal 15.3C prototype, exercise revision-pinned asset and mapping-group membership, wrong-resource/layer/missing-node fallback, visible and non-zero-opacity eligibility, group world bounds, exact feedback labels, and highlight clone ownership/disposal. Verify autofocus, same-target refocus, A-to-B camera-snapshot retention, Clear/Escape restoration, empty-click camera retention, selection persistence through orbit/pan/wheel/pinch/keyboard/presets/Reset camera, reset-viewer clearing, hidden-target invalidation without camera restoration, isolation snapshot independence, drag/pinch click rejection, context-loss cleanup, and no duplicate GLB requests. These checks do not certify anatomical identity or clinical correctness.
- Check GLB requests and package contents separately. Match each delivered placement to source membership. Verify that the entry and on-demand payloads exclude dedicated reproductive geometry and that blocked GLBs and originals are unavailable through the loopback server.
- For orientation presets, verify the camera axis and target, projected target bounds within the unobstructed canvas, and target size across angles. Cover active selection, isolated layer or group, default full body, intentional zoom, rapid and interrupted transitions, and touch portrait and landscape. Confirm that Clear and Escape restore the selection snapshot after turning.
- For derived visceral layers, check manifest digests, source references, referenced buffer views, independent Blender reimport and relative alignment against the default layers. Check actual organ renders and confirm that the deferred nervous GLB is absent from controls and requests.
- For the internal Cardiovascular preview, verify the parent starts collapsed/off without requests; test Off/On/Mixed, parent Focus over the combined bounds of visible loaded children, and parent Isolate from Off and Mixed. Confirm the previous scene remains during loading or failure, retry only reloads failed resources, cancellation does not clear the scene, parent/child isolate transitions retain one original snapshot, and Restore returns camera orientation and all layer configuration. Verify Mixed **Hide all** restores visibility, zero and last-positive opacity, and unrequested child states without stale snapshots. Check parent and child coverage disclosures while off/collapsed, keyboard focus, 44 px targets, and non-overlapping controls at 1920×1080, 1366×768, 1040×850, 768×1024, 390×844, 360×800 and mobile landscape. Confirm Heart uses its own GLB, Arteries and Veins share one fetch/decode and mapped membership, blocked assets return 404, and this preview makes no backend or AI requests.
- Inspect requests for revision mismatches, duplicate in-flight loads and resident or evicted reactivation. Verify that exit releases owned resources, listeners and render loops while resources shared with another consumer remain valid.
- For an integrated Atlas, exercise mouse, keyboard, and touch on desktop, tablet, and narrow phones. Check equivalent 3D, 2D, and list outcomes for approved targets, hidden labels, focus restoration, failed loads, and resource cleanup after exit.
- Verify core Atlas viewing, reviewed pronunciation, and learning feedback with `OPENAI_API_KEY` unset and no paid provider calls. Exercise existing AI features independently with their fixtures when affected.
- For roadmap edits, compare task IDs, dependency edges, recorded statuses, and preserved evidence against the prior plan and approved progress record. Review revised local links and check the working tree for unrelated changes.
