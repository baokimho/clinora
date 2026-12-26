# Clinora interaction design

English interface and glosses, Finnish speech and examples. The first audience is international nursing students at A2–B1 preparing for placements in Finland. Plan the Atlas desktop web experience first and verify responsive tablet and mobile web on real devices. Native Android and iOS are deferred.

## Proposed navigation

Use a clean healthcare education layout. On desktop, keep a vertical left sidebar, main features near the top, settings and account at the bottom, and a large workspace with contextual panels. On mobile, maximise the map or conversation area, use touch-friendly navigation, and open an accessible bottom sheet or contextual panel on selection. Restore focus to the selected target on dismissal.

| Group | Planned destinations |
| --- | --- |
| Home | Learning entry |
| Explore | Anatomy Atlas, Virtual Hospital, Dictionary |
| Practice | Clinical Procedures, Patient Simulator, Documentation |
| Simulation | Shift Simulator |
| Personal | My Vocabulary, Progress |
| Bottom controls | Settings, Account |

Expose each destination when its workflow ships. The current beta keeps Conversation practice, Talk with AI, Progress, Settings, and account controls.

## Planned Atlas workspace

Use an adaptive desktop-first layout with a collapsible left layer panel and a large interactive 3D workspace. Open a right context panel when a workflow has anatomy details or vocabulary to show. Use **Clean view** to hide layer controls and give the viewport their space. The isolated prototype uses compact switches and distinguishes camera-only **Focus** from **Isolate**, which temporarily shows one system. Provide anatomical search with camera focus, layer visibility and opacity controls, and camera controls for rotation, zoom, pan, and reset. Support mouse, keyboard, and touch. Keep a selected structure and its highlight while the learner changes camera view; Clear selection or Escape restores the camera pose from before the first selection, Reset camera retains selection, and Reset viewer clears it. Use visible focus and concise written selection feedback.

On tablet, make side panels collapsible. On phones, prioritise the viewer, use a bottom sheet with collapsed, half and expanded states, and show future selection details in an accessible context sheet. Keep camera reset, selection, and the 2D or semantic-list alternative reachable. Restore focus to the invoking control when a panel closes. See the [Atlas specification](docs/anatomy-atlas.md) for planned capabilities.

Test muscles and skeleton together at 100% each, with muscles as the main visual layer. Further eligible systems, including optional Muscular Insertions, start disabled with configured opacity at 100%. Full Body excludes Body Surface. Visibility and opacity are manual and independent. Show an empty state and offer restoration when all layers are hidden.

Show loading, failure and retry per layer while keeping successful layers usable. **Reset camera** preserves layer settings. **Reset viewer** restores the entry configuration. Plan keyboard access and accessible alternatives for learning targets. Keep reproductive geometry in a deliberate Atlas subview and illustrated Body Parts in Vocabulary. See the [interaction rules](docs/anatomy-atlas.md#layer-loading-and-interaction).

## Proposed pain-location exercise

1. Explore the lower limb with text, model audio and a region highlight. Allow a keyboard-accessible list as an alternative to rotation and touch.
2. Hide labels for listening. Offer replay, a transcript and an accessible selection mode. Record answer-revealing help separately from access accommodations.
3. Distinguish the selected and expected regions with text as well as colour. Keep retry in context. Follow the [sample script](docs/pain-location.md).
4. Keep the indicated location visible during the patient exchange. Show patient and learner turns on opposite sides. Offer editable text if the mic fails. Preserve the draft on connection errors.
5. Show independent or assisted completion and the next review. Retry a failed save without repeating the conversation. Provide a 2D fallback when 3D fails.

## Current beta regression paths

Conversation practice still opens topic, level and conversation. Keep guided delivery in its message thread, the scripted call endings reachable, and Talk with AI independent of completion. Check Back, refresh, exit focus, microphone teardown and saved results at 360 px, 430 px and desktop.

## Audio and accessibility


Start playback from a learner action and keep one clip active. **Replay** restarts the current clip. **Start over** clears the inbox attempt and stops playback. Show Finnish captions directly under voice controls, followed by the English translation when supplied by the lesson. When a clip fails to play, show **Audio unavailable** and offer **Try audio again**. Keep the exercise usable through its transcript.

Label temporary recordings **Demo voice** and identify generated replies as **AI-generated**. Have a native Finnish speaker review the clips, generated replies, and transcriptions before a listening pilot. Track the delivery assets in [delivery review](docs/delivery-review.md).

Place the product name at the top. Give each learning screen a clear primary action. Distinguish speakers by name and bubble placement. Keep the composer and Send within reach when the phone keyboard is open. Mark Finnish text with `lang="fi"`.

| Area | Design |
| --- | --- |
| Typography | DM Sans with a system sans-serif fallback. Start body text at 16 px and allow Finnish dialogue to wrap. |
| Layout | One column at 360–430 px. Centre the voice inbox at up to 38 rem on wider screens. Keep the two speakers on opposite sides of the scrollable thread and put Record and Send in the composer below. |
| Controls | Give primary actions a touch target of at least 44 × 44 CSS px. Use semantic controls, visible keyboard focus, and written feedback for recording, chat, and review. |
| Appearance | Use `prefers-color-scheme`. Apply the same semantic tokens to the catalogue, recording controls, chat bubbles, and results. |

| Role | CSS token | Light | Dark |
| --- | --- | --- | --- |
| Page background | `--canvas` | `#F7F5EF` | `#0D1626` |
| Card and call panel | `--surface` | `#FFFFFF` | `#17243A` |
| Primary text | `--text` | `#182439` | `#F3F6FC` |
| Secondary text | `--text-muted` | `#475569` | `#B8C6DD` |
| Primary button fill | `--primary` | `#1745B2` | `#A9C4FF` |
| Primary button label | `--on-primary` | `#FFFFFF` | `#14203A` |
| Control border | `--control-border` | `#718096` | `#7787A3` |
| Keyboard focus outline | `--focus` | `#1745B2` | `#FFCF6D` |
| Success background | `--success-surface` | `#E7F5EC` | `#15382B` |
| Success text | `--success-text` | `#14543E` | `#9BE9BF` |
| Correction background | `--correction-surface` | `#FFF0ED` | `#42272B` |
| Correction text | `--correction-text` | `#8C2E25` | `#FFB7AB` |

Use a 2 px keyboard focus outline with a 2 px offset. Pair feedback foregrounds with their corresponding backgrounds and keep the result sentence visible. Use at least 4.5:1 for text and 3:1 for meaningful control boundaries and focus outlines against adjacent colours.

| Pairing (minimum across applicable backgrounds) | Light | Dark |
| --- | --- | --- |
| Primary text on page or card | 14.27:1 | 14.37:1 |
| Secondary text on page or card | 6.95:1 | 9.01:1 |
| Primary button label on its fill | 8.30:1 | 9.27:1 |
| Primary button fill against page or card | 7.61:1 | 8.91:1 |
| Control border against page or card | 3.68:1 | 4.28:1 |
| Focus outline against page, card, or feedback panel | 7.38:1 | 8.82:1 |
| Success text on its background | 7.89:1 | 9.07:1 |
| Correction text on its background | 7.48:1 | 8.10:1 |
