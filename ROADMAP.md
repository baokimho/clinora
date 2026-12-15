# Sano Vaan Roadmap

Sano Vaan helps people new to Finland practise communicating in everyday situations. The first pilot focuses on A1–A2 learners who can follow some spoken Finnish and often get stuck when they need to reply.

## Milestones

| Milestone | Deliverable | What to learn |
| --- | --- | --- |
| Implemented · Web beta foundation | Shared shell and Lesson Room, scripted calls, guest and account progress, password recovery, and a local same-origin release. | Can learners find a demo, keep progress, and recover account access? |
| Implemented · Conversation practice | Topic, level, and conversation catalogue. Guided **Pick up a delivery** opens a voice inbox with playback, Finnish transcription, editable replies and an in-thread recap. The three scripted calls provide separate demos. | Can people follow the exchange, answer, and reach the communication goal? |
| Next · Delivery pilot and next-day recall | Test the guided call on real phones. Prototype next-day recall from the meaning alone, followed by a model for comparison. | Can learners reply to *Pääsetkö alas?* and remember their reply the following day? |
| Implemented · Talk with AI | Live Finnish voice practice with one Start action, VAD and interruption, mute, and End. Browser and endpoint verification use fixtures. See [voice chat](docs/voice-chat.md). | Can A1–A2 learners sustain two connected spoken turns and pause mid-sentence without being interrupted? |
| Follow-up · Multi-turn lesson | Try a maintenance rescheduling lesson in which a changed plan requires a follow-up and a new agreement. Reuse the activity contracts where they fit. | Can the structure support several turns, branches, and valid outcomes while keeping changes chiefly in lesson data? |
| Later · Pronunciation assessment trial | Compare word-level feedback for short Finnish phrases with recordings reviewed by a native speaker. | Does the feedback identify useful corrections for the pilot audience? |
| Later · First paid pack | Package useful everyday situations and test interest in a one-time purchase with a free lesson available. | Which lessons get repeat use? Are learners willing to pay for a set of situations they expect to face? |
| Later · Expand by audience | Choose the next pack from pilot evidence. First hospitality shifts are one candidate. | Do learners or a training partner have a recurring need for the same situations? |

## Earlier beta verification recorded on 2026-12-14

These checks covered the prior three-mode layout and its original activity IDs.

- [x] On local Edge at a simulated 360 px phone viewport, a fresh guest completed all three delivery activities, reached the **Entrance B** recap, and saw **3 of 3** after reloading Progress. The microphone and OpenAI responses were simulated.
- [x] At 430 px with simulated microphone denial, the guest reached Conversation and saw **2 of 3** after reload. Send remained reachable at both widths with the viewport reduced to represent the phone keyboard.
- [x] Tested the four planned Conversation inputs against the fixture. The first three stayed in progress, and the agreement completed the activity. With the backend started normally and OpenAI configuration missing, the UI showed the configuration error, kept the learner’s message, and offered retry.
- [x] Frontend and backend builds passed. Playwright passed 30 of 30 and backend tests passed 7 of 7.

## Conversation practice checklist

- [x] Merge Home, Library, and the skill entry pages into one topic, level, and conversation catalogue.
- [x] Open guided delivery in the voice inbox with replay, an in-thread model, Finnish transcription, and typed fallback. Keep the learner bubble on retry.
- [x] Save guided delivery after the API confirms the objective. Preserve previous activity and scripted-call completions.
- [x] Verify catalogue navigation, reload, playback, microphone denial, re-recording, chat retry, and guest and account progress in Edge desktop and simulated phone viewports with the local fixture.
- [ ] Verify a Finnish audio assessment approach before presenting pronunciation feedback.
- [ ] Test a longer multi-turn situation and next-day recall with learners.

## Pending beta pilot checks

- [ ] Configure an authorized HTTPS staging host, SMTP sender, and support contact.
- [ ] Run the four cases with a live model and log the replies, objective statuses and response times. Include two recorded replies, transcript corrections, and playback of the Finnish courier audio.
- [ ] On iPhone Safari and Android Chrome over authorized HTTPS, verify the guest route, microphone decisions, phone keyboard, and progress after reload. No approved staging URL or accessible phone was available during the local check.
- [ ] Complete [Finnish review and recording sign-off](PILOT-REVIEW.md). The delivery clips and the new `Joo, tulen alas.` reply model are demos and need native recordings.
- [ ] Confirm that a first-time guest on a real phone can reach the **Entrance B** recap and see the guided conversation marked complete after reloading Progress. Observe A1–A2 learners and note where they hesitate, use hints, or need help.

## Talk with AI checklist

- [x] Add the live voice route, call controls, Realtime SDP endpoint, and microphone stream disclosure.
- [x] Verify the SDP exchange and error paths with a provider fixture. Exercise multiple turns, interruption, mute, and microphone cleanup in Edge desktop and simulated 360 px and 430 px viewports.
- [ ] With an authorized OpenAI test key, make a live call and verify two connected Finnish replies, a pause mid-sentence, and an interruption. Review Finnish voice and A1–A2 phrasing.
- [ ] Verify microphone permissions, playback, and microphone release on iPhone Safari and Android Chrome over authorized HTTPS.

## Next milestone scope

1. Test the guided **Pick up a delivery** lesson in [design.md](design.md). Observe how learners use the current model. Test a partial cue such as *tulen …* before full playback as a follow-up hypothesis.
2. Test next-day recall from **Tell the courier you’re coming downstairs**. Learners say the reply, reveal the model for comparison, and choose **Remembered** or **Needed a hint**. Verify how guest and account review work should be saved and restored.
3. Use multi-turn maintenance rescheduling as the next extension test. Observe how learners respond to a changed time and reach a new agreement.

Use pilot results and voluntary repeat use to choose the next topic. Revisit native mobile when regular use or phone-specific needs justify the added platform work.
