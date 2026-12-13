# Sano Vaan

The working product name is **Sano Vaan**. The project slug is `sano-vaan`. The short description is **Practise Finnish for everyday situations.**

## Product goal

Sano Vaan helps A1–A2 learners practise listening, asking for clarification, and completing everyday tasks in Finnish. The first pilot is for people who have recently moved to Finland and already know some basic Finnish, including international students. The interface and translations are in English. The dialogue uses everyday spoken Finnish, or `puhekieli`.

Each lesson ends with an action that has a verifiable result. Asking for clarification is a valid way to reach the correct result.

## App shell

| Destination | Learner experience |
| --- | --- |
| Home | Open on **Practise Finnish for everyday situations.** Offer **Start lesson** for the featured delivery sample. It starts a fresh attempt. |
| Library | List the three sample lessons by title and practical goal. Open each in the shared lesson room. |
| Progress | Show unique lesson completions for the active account or guest browser. Provide loading and retry states. The empty view offers **Browse lessons**. |
| Lesson room | Show the lesson title, goal, one context-aware back link, and optional step progress. The activity supplies its content and controls. An invalid link offers **Back to Library**. |

Pin labelled Home, Library, and Progress navigation at the bottom on phones and place it in the header on desktop. Highlight the current destination. Keep that navigation out of the lesson room. On return to a shell destination, focus the lesson’s launcher when it is present. A directly opened lesson returns to the Library.

A lesson counts when the learner submits a call answer and reaches Review. Correct and incorrect answers both complete the activity. Account and guest progress use separate records. A failed save keeps the review visible and offers **Retry save**. An expired session offers **Sign in to continue**. Reloading or revisiting a lesson starts at the warm-up.

**Forgot password?** in Sign in opens a reset-link request. The email link opens a new-password screen and a successful reset leads back to Sign in. Privacy and Help are available from the shell footer. Help shows the configured support email when available.

## Shared lesson flow

| Phase | What the learner sees and does |
| --- | --- |
| Warm-up | Keep the title and goal visible. Show a short Finnish example, its English meaning, and the phrase to listen for. Offer **Play example** when the example has a matching recording and label an example **Text example** when there is no recording. Show the practice question in the same card. A selection gives immediate feedback and reveals **Try the call**. |
| Try the call | Open a fresh conversation and play the caller’s opening message. Show audio controls and a collapsed transcript together. When the current clip ends or fails, show its question and choices in an inline card immediately below that voice message. |
| Clarify | The clarification action appends the learner’s Finnish question and English translation, then plays the caller’s reply. Move the inline answer card to the reply and open it when that clip ends or fails. |
| Review | State the correct outcome, show the exact Finnish cue and its English meaning, and explain any missed appointment detail. Keep the conversation available to replay. **Try again** stops playback and resets the warm-up and call. |

Leaving the lesson room stops playback and closes the attempt.

### Delivery dialogue

| Turn | Finnish | English |
| --- | --- | --- |
| Learn and practise example | Mä oon A-ovella. | I’m at entrance A. |
| Courier | Moi! Mä oon B-ovella. Pääsetkö alas? | Hi! I’m at entrance B. Can you come down? |
| Learner asks for clarification | Anteeksi, A- vai B-ovella? | Sorry, are you at entrance A or B? |
| Courier repeats the entrance | B-ovella, kadun puolella. | At entrance B, on the street side. |

The learner’s clarification bubble shows the Finnish question with its English translation. Have a native Finnish speaker review and record the dialogue before the listening pilot.

### Replay and audio errors

- Play or replay a clip from its message. Opening a different clip stops the previous one. Replay preserves any available answer card, and replaying an earlier turn does not unlock a later turn.
- On playback failure, show **Audio unavailable** and **Try audio again**, reveal the message transcript, and open its answer card when it is the current turn. Earlier transcripts remain available.
- Display **Demo voice** for a temporary recording or synthetic speech.

## Sample lessons

| Lesson | Goal | Warm-up | Call |
| --- | --- | --- | --- |
| Pick up a delivery | Find the courier’s entrance | **A-ovella**, with the matching recording | The courier is at entrance B. |
| Reschedule a maintenance visit | Confirm a new time | **Käviskö sulle kahdeksalta?** suggests 08:00. | A visit originally at 09:00 moves to 10:00. |
| Reschedule an apartment viewing | Confirm a new day and time | **Käviskö keskiviikkona neljältä iltapäivällä?** suggests Wednesday at 16:00. | The viewing moves from Tuesday at 17:00 to Thursday at 18:00. |

The maintenance review identifies the old and new times. The apartment review distinguishes a wrong day from a wrong time.

## Interface design

Place the product name at the top. Use the shared lesson room header for the title, goal, and return action. Let page content set the height. Use normal page scroll and keep the inline answer card visually attached to its voice message.

| Area | Initial design |
| --- | --- |
| Typography | Use DM Sans with a system sans-serif fallback. Start body text at 16 px and give the Finnish dialogue room to wrap. |
| Layout | Use one column at phone widths of 360–430 px. On desktop, let the shell use up to 1024 px and keep the lesson room near 480 px. Keep the main action prominent on each screen. |
| Controls | Give all actions a touch target of at least 44 × 44 CSS px. Use visible keyboard focus and written feedback. Emphasize **Try the call** and **Try again** when available, and give playback and transcripts quieter controls. |

### Light and dark themes

Use the device's appearance preference to select the palette through `prefers-color-scheme`. The light theme uses a cream page with cobalt actions. The dark theme uses deep navy surfaces, near-white text, a light blue primary action, and an amber focus outline. Apply the same semantic tokens across the call, transcript, entrance selection, and result screens.

| Role | CSS token | Light | Dark |
| --- | --- | --- | --- |
| Page background | `--canvas` | `#F7F5EF` | `#0D1626` |
| Card and call panel | `--surface` | `#FFFFFF` | `#17243A` |
| Primary text | `--text` | `#182439` | `#F3F6FC` |
| Secondary text | `--text-muted` | `#475569` | `#B8C6DD` |
| Primary button fill | `--primary` | `#1745B2` | `#A9C4FF` |
| Primary button label | `--on-primary` | `#FFFFFF` | `#14203A` |
| Control borders | `--control-border` | `#718096` | `#7787A3` |
| Keyboard focus outline | `--focus` | `#1745B2` | `#FFCF6D` |
| Success background | `--success-surface` | `#E7F5EC` | `#15382B` |
| Success text | `--success-text` | `#14543E` | `#9BE9BF` |
| Correction background | `--correction-surface` | `#FFF0ED` | `#42272B` |
| Correction text | `--correction-text` | `#8C2E25` | `#FFB7AB` |

Use a 2 px keyboard focus outline with a 2 px offset. Pair each feedback foreground with its matching background and keep the result sentence visible. Use at least 4.5:1 for text and 3:1 for meaningful control boundaries and focus outlines against adjacent colours. [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [WCAG non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

The values below are the lowest ratios across the listed backgrounds for each pairing.

| Pairing | Light | Dark |
| --- | --- | --- |
| Primary text on page or card | 14.27:1 | 14.37:1 |
| Secondary text on page or card | 6.95:1 | 9.01:1 |
| Primary button label on its fill | 8.30:1 | 9.27:1 |
| Primary button fill against page or card | 7.61:1 | 8.91:1 |
| Control border against page or card | 3.68:1 | 4.28:1 |
| Focus outline against page, card, or feedback panel | 7.38:1 | 8.82:1 |
| Success text on its background | 7.89:1 | 9.07:1 |
| Correction text on its background | 7.48:1 | 8.10:1 |

## Demo acceptance criteria

- Home opens first. All three lessons launch from Library into the same room, show Learn and Practise together, and reach the conversation and review.
- Browser Back and refresh work on shell and lesson URLs. Progress survives reload and counts repeated completions once.
- Warm-up and call answers use separate scoring. Delivery scores A during practice and B in the call. **Try again** starts a fresh warm-up.
- At widths around 360 and 430 px, the inline answer card remains in the conversation flow.
- Learners can finish with the keyboard or use the transcript if audio fails.
- In both appearance modes, the primary action, transcript, entrance choices, feedback, and keyboard focus remain clearly distinguishable.
- Both rescheduling lessons report the old and new appointment details in the review. Returning to the lesson list while audio plays stops the clip before opening another lesson.

During the pilot, give learners a similar call with a different voice and entrance. Observe whether they select the correct entrance and ask for clarification when needed.
