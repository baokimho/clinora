Sano Vaan

The working product name is Sano Vaan. The project slug is sano-vaan. The short description is Practise Finnish for everyday situations.

Product goal

Sano Vaan helps A1–A2 learners use spoken Finnish in everyday situations. The first pilot is for people who recently moved to Finland and already know some basic Finnish, including international students. The interface and translations are in English. Use everyday spoken Finnish, or puhekieli, in dialogue and model phrases.

Each topic has a practical goal. Teach the words and phrases first, let learners hear and say them, then use the same language in a conversation.

Navigation for the next milestone

Entry

Learner experience

Vocabulary

Opens first and offers Pick up a delivery as the starting topic.

Listen & Speak

Opens a topic's listen, record, and replay activity.

Conversation

Opens a two-sided text conversation with the AI courier and shows the goal.

Progress

Header link for guests and signed-in learners. Show the stages completed within the topic and retain access to prior lesson completions.

Lesson Room

Show the activity goal, exit action, and step progress when useful. Restore focus to the entry point when returning.

Place the three learning tabs at the bottom on phones and in the header on wider screens. Recommend the order through one clear next action per activity. Learners can also revisit any stage from its tab. Keep account controls, Privacy, and Help accessible from the shell.

Pilot topic — Pick up a delivery

The learner confirms which entrance the courier is at and tells the courier they are coming downstairs.

Activity

Interaction

Completion

Vocabulary

Introduce a few phrases with English meanings and Finnish audio, including ovi (door), B-ovella (at entrance B), and tulen alas (I'll come downstairs). Give feedback after a short recall check.

Submit the check and reach feedback. Offer Listen & Speak.

Listen & Speak

Play Anteeksi, A- vai B-ovella?. Let the learner record, compare playback with the model, and record again.

Play back the recording to enable Finish. Offer Continue to Conversation on the result.

Conversation

The courier opens in Finnish and replies in character to what the learner types. Get a hint shows a phrase the learner can adapt.

Agree to meet at entrance B and say you’re coming downstairs. The recap shows Entrance B, a useful Finnish phrase, and View progress. Start over after five learner messages if the goal is still open.

Ask for microphone permission when recording starts. Show an active recording state with a clear stop action. If the microphone is unavailable, offer the model and a path to Conversation. Record speaking completion after a playable recording and confirmation. If a reply fails, retain the learner's message and offer a retry. Leave the result visible if progress fails to save and offer Retry save.

The speaking activity starts with playback for self-review. The pronunciation assessment trial in ROADMAP.md determines which feedback is suitable for Finnish learners.

Original delivery prototype

This prototype introduced the delivery scenario. The implemented beta also contains maintenance and apartment-viewing calls, as described in ARCHITECTURE.md.

Pick up a delivery uses scenario ID delivery-door-b. The courier is at entrance B. The learner listens to the call and confirms the entrance. One attempt takes about a minute.

Screen

What the learner sees and does

Start

Show Pick up a delivery, the instruction A courier is outside your building. Find the right entrance., and Answer call.

Listen

Show Courier and the relevant playback controls, Pause and Replay. The learner can select Ask which entrance if they missed the entrance or Choose an entrance when ready to answer.

Clarify

Show a Finnish line the learner can say aloud. On Hear reply, the courier repeats the entrance. The learner then proceeds to the entrance screen.

Choose an entrance

Show a simple diagram with two clearly labelled buttons, Entrance A and Entrance B. The choice determines the feedback.

Review

For B, show You found the right entrance. For A, show The courier is at entrance B. Both outcomes include the dialogue, the English translation, a spoken Finnish note, and Try again.

Demo dialogue

Turn

Finnish

English

Courier

Moi! Mä oon B-ovella. Pääsetkö alas?

Hi! I’m at entrance B. Can you come down?

Learner asks for clarification

Anteeksi, A- vai B-ovella?

Sorry, are you at entrance A or B?

Courier repeats the entrance

B-ovella, kadun puolella.

At entrance B, on the street side.

In the review, show the spoken form mä oon next to the standard form minä olen and gloss it as I am. Show the sample line on the clarification screen so learners can say it aloud. Have a native Finnish speaker review and record the dialogue before the listening pilot.

Replay and audio errors

Replay restarts the current audio clip. Try again returns to the start and clears the previous choice.

Start with the courier transcript collapsed. Keep Read transcript available throughout the call. On playback failure, show Audio unavailable, offer Try audio again, and keep the full interaction available through the transcript.

Display Demo voice for a temporary recording or synthetic speech.

Interface design

Place the product name at the top. Give each learning screen one clear primary action. Distinguish the learner and courier by name and bubble placement. Keep the message composer and send action usable with the phone keyboard open.

Area

Initial design

Typography

Use DM Sans with a system sans-serif fallback. Start body text at 16 px and give the Finnish dialogue room to wrap.

Layout

Use one column at phone widths of 360–430 px. Centre the content on wider screens with a maximum width of about 480 px. Primary actions span the content area.

Controls

Give primary actions a touch target of at least 44 × 44 CSS px. Use visible keyboard focus and written feedback for recording, chat, and review states.

Light and dark themes

Use the device's appearance preference to select the palette through prefers-color-scheme. The light theme uses a cream page with cobalt actions. The dark theme uses deep navy surfaces, near-white text, a light blue primary action, and an amber focus outline. Apply the same semantic tokens across the learning tabs, recording controls, chat bubbles, and results.

Role

CSS token

Light

Dark

Page background

--canvas

#F7F5EF

#0D1626

Card and call panel

--surface

#FFFFFF

#17243A

Primary text

--text

#182439

#F3F6FC

Secondary text

--text-muted

#475569

#B8C6DD

Primary button fill

--primary

#1745B2

#A9C4FF

Primary button label

--on-primary

#FFFFFF

#14203A

Control borders

--control-border

#718096

#7787A3

Keyboard focus outline

--focus

#1745B2

#FFCF6D

Success background

--success-surface

#E7F5EC

#15382B

Success text

--success-text

#14543E

#9BE9BF

Correction background

--correction-surface

#FFF0ED

#42272B

Correction text

--correction-text

#8C2E25

#FFB7AB

Use a 2 px keyboard focus outline with a 2 px offset. Pair each feedback foreground with its matching background and keep the result sentence visible. Use at least 4.5:1 for text and 3:1 for meaningful control boundaries and focus outlines against adjacent colours. WCAG text contrast · WCAG non-text contrast

The values below are the lowest ratios across the listed backgrounds for each pairing.

Pairing

Light

Dark

Primary text on page or card

14.27:1

14.37:1

Secondary text on page or card

6.95:1

9.01:1

Primary button label on its fill

8.30:1

9.27:1

Primary button fill against page or card

7.61:1

8.91:1

Control border against page or card

3.68:1

4.28:1

Focus outline against page, card, or feedback panel

7.38:1

8.82:1

Success text on its background

7.89:1

9.07:1

Correction text on its background

7.48:1

8.10:1

Next milestone acceptance criteria

A first-time learner on a phone can follow the suggested order and agree on the meeting point without coaching.

Learners can open each mode from its tab, return from the Lesson Room, and reload a direct activity link. The three scripted calls still open and complete with their original IDs.

Recording, stop, playback, and retry work. Missing audio and denied microphone permission have a recovery or continuation path.

The AI replies to the learner's message. Hints are available and chat retry preserves the typed message.

Account or guest progress records each activity once and shows the three stages after reload. Existing call completions remain visible.

Check keyboard focus, recording controls, chat composer, and feedback in light and dark modes at 360 and 430 px.

Have a Finnish speaker review the phrases and recordings before the pilot. Observe whether learners find the next action and complete the delivery task.
