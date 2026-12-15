# Sano Vaan

- **Project slug** `sano-vaan`
- **Short description** Practise Finnish for everyday situations.

## Product goal

Sano Vaan helps people who are new to Finland practise communicating in situations they meet outside the app. The first pilot is for A1–A2 learners who have already heard some Finnish, understand part of a conversation, and often get stuck when they need to reply. The interface and translations are in English. Dialogue and model phrases use everyday spoken Finnish (*puhekieli*).

## Lesson design

- Give each lesson a specific communication goal. A lesson may ask for one short reply, a conversation with follow-up questions, or agreement on a new plan after circumstances change.
- A topic can offer several lessons of increasing difficulty. Choose vocabulary, listening, speaking, conversation, or review activities according to the lesson goal. Let learners try saying what they mean before offering a model answer when the activity supports it.
- **Conversation practice** is the learning entry. Choose a topic, a level, and a conversation. Each conversation puts the activities needed for its goal in one lesson.
- **Pick up a delivery**, **Reschedule a maintenance visit**, and **Reschedule an apartment viewing** are beta demos for checking the learner experience and app structure. Their phrases, number of steps, and completion conditions belong to each lesson. The A/B entrance choice is one example.

## Navigation and progress

On desktop, the left sidebar puts **Conversation practice** at the top and **Progress**, **Settings**, and the account icon below. Phones use a compact top toolbar. Sign-in and account creation are in the account menu. Privacy and Help are in Settings. The catalogue shows completion on conversation cards, and Progress keeps completed conversations and earlier delivery activity records.

Topic and level pages have their own URLs. Lesson Room shows the title, goal, exit, and relevant progress. Returning restores focus to the conversation card when available. Earlier shared catalogue URLs open the corresponding new catalogue. Direct URLs for prior exercises remain usable.

### Guided Pick up a delivery

1. Choose **Deliveries**, **A1 · Beginner**, and **Pick up a delivery**. Prepare a few phrases and check recall in the room, then continue to the call.
2. Play the courier’s opening and read the Finnish caption and English translation beneath it. The courier asks *Pääsetkö alas?* (“Can you come down?”). Replay works from the same message. Learners can also read and continue if audio fails.
3. Hear *Joo, tulen alas.* as a demo reply. Record, stop, play back, and compare. Learners can record again or continue to the reply. If the microphone is denied or unavailable, offer **Continue without recording**.
4. Type a reply in the same conversation. The server replies in Finnish based on the turns so far. *Joo, tulen alas* and *Joo, mä tuun alas* can both express the intended answer in context. New server replies are text. Retain the learner’s message on failure and retry that turn.
5. Once the typed conversation confirms that the learner is coming downstairs to meet at entrance B, show the **Entrance B** recap and link to Progress. Offer a restart after five learner messages if the goal remains open. Keep the recap visible and offer **Retry save** if saving fails.

The room discloses that pronunciation assessment is unavailable and offers model-to-recording comparison. Recording and replay provide self-review on the device. The conversation result comes from the typed replies. Ask for microphone permission when recording starts, show an active recording state, and provide a clear stop action.

### Scripted call demos

The original delivery call (`delivery-door-b`) lets the learner listen, optionally ask for clarification, choose an entrance, and review the answer. Entrance B is correct for that scenario. Its warm-up example uses entrance A, and the transcript remains available during the call. The maintenance call asks the learner to confirm a new time, and the apartment-viewing call asks for a new day and time. Each demo supplies its own answers and feedback.

| Turn | Finnish | English |
| --- | --- | --- |
| Courier opens | Moi! Mä oon B-ovella. Pääsetkö alas? | Hi! I’m at entrance B. Can you come down? |
| Learner asks for clarification | Anteeksi, A- vai B-ovella? | Sorry, are you at entrance A or B? |
| Courier clarifies | B-ovella, kadun puolella. | At entrance B, on the street side. |

The scripted review can show *mä oon* beside the standard form *minä olen* and gloss both as “I am”. Show the clarification line so learners can say it aloud.

## Pilot hypotheses

Observe whether learners can formulate their own answer after hearing *Pääsetkö alas?*. A possible follow-up is to test two levels of help: first show *tulen …*, then offer playback of the full model if the learner requests more support. The current lesson offers the full model and a text hint.

### Future next-day recall

Start with only the English prompt **Tell the courier you’re coming downstairs**. Ask the learner to say the reply independently, then allow them to reveal the Finnish model and play it for comparison. Offer **Remembered** and **Needed a hint** as self-reported review outcomes.

## Audio and accessibility

Start playback from a learner action and keep one clip active. **Replay** restarts the current clip. **Try again** resets the attempt and stops playback. Show Finnish captions directly under recorded messages, followed by the existing English translation. When playback fails, show **Audio unavailable**, offer **Try audio again**, and keep the exercise usable through its transcript.

Label temporary recordings and synthetic speech **Demo voice**. Have a native Finnish speaker review the wording and record the dialogue before a listening pilot. Track the delivery assets in [PILOT-REVIEW.md](PILOT-REVIEW.md).

Place the product name at the top. Give each learning screen a clear primary action. Distinguish speakers by name and bubble placement. Keep the composer and Send within reach when the phone keyboard is open. Mark Finnish text with `lang="fi"`.

| Area | Design |
| --- | --- |
| Typography | DM Sans with a system sans-serif fallback. Start body text at 16 px and allow Finnish dialogue to wrap. |
| Layout | One column at 360–430 px. Centre the content on wider screens with a maximum width of about 480 px. Primary actions span the content area on phones. |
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

## Pilot acceptance and beta regressions

- Observe whether a first-time learner on a phone can find and complete the guided lesson and formulate a reply to *Pääsetkö alas?*. Record how they use the model.
- In a future recall pilot, observe whether the learner can say the reply from the English prompt alone or chooses **Needed a hint** after comparison.
- Verify topic and level navigation, direct URLs, Back, refresh, and return focus from Lesson Room. The three scripted calls keep their original IDs, and existing completions remain visible.
- Check recording, stop, playback, retry, missing audio, denied microphone permission, and chat retry. Verify guest and account completions survive reload without double-counting.
- Check keyboard focus, recording controls, the composer with the keyboard open, and feedback at 360 px and 430 px in light and dark mode. See [ROADMAP.md](ROADMAP.md) for completed checks and pilot prerequisites.
