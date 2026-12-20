# Clinora | Talk with AI

This is the existing free conversation feature. The [planned Patient Simulator](patient-simulator.md) will require explicit scenario goals and separate evaluation.

**Status** Implemented in the web beta. Live Finnish voice, turn timing, and phone behavior are pending pilot checks.

## Experience

**Talk with AI** is a separate tab beside **Conversation practice**, available at `#/voice`. Select **Start** once and grant microphone access if prompted. Speak Finnish and listen to the AI answer in short Finnish replies suited to A1–A2. The call follows your topic and uses earlier turns for context. Voice activity detection (VAD) detects the end of each turn, and speaking during a reply lets you take the turn back.

The screen shows **Connecting**, **Listening**, **Thinking**, or **AI speaking** as the session changes. **End** is available as soon as the learner selects **Start**. **Mute** pauses microphone input, and **Unmute** resumes it in the same call.

## Architecture

- [VoiceChat](../src/features/voice/VoiceChat.tsx) renders the call controls. [useVoiceSession](../src/features/voice/useVoiceSession.ts) owns the microphone, WebRTC peer, and audio element. The `oai-events` data channel carries VAD events and audio buffer events. Response IDs keep old playback events from overriding the state of a later turn. [OpenAI Realtime server events](https://developers.openai.com/api/reference/resources/realtime/server-events)
- The browser posts its SDP offer to same-origin `POST /api/voice/session`. [Express](../backend/src/voice.ts) checks the offer, supplies server-side session instructions, and exchanges it for an SDP answer with `POST /v1/realtime/calls`. The API key stays on the server. WebRTC carries the microphone and AI audio between the browser and OpenAI. [OpenAI Realtime WebRTC guide](https://developers.openai.com/api/docs/guides/voice-webrtc?voice-api=realtime)
- The defaults are `gpt-realtime-2.1`, voice `marin`, and semantic VAD with low eagerness. VAD creates responses and interrupts playback when the learner speaks. [Backend setup](../backend/README.md#api) describes overrides for the model, voice, and VAD. [OpenAI VAD guide](https://developers.openai.com/api/docs/guides/realtime-vad)
- Clinora keeps call state in memory and does not save audio, transcripts, or progress for this tab. The [Privacy screen](../src/app/AccountPages.tsx) explains when the live stream starts and stops.

## End and recover

**End**, leaving the screen, and connection failures stop the microphone and playback, close the peer and data channel, and cancel the pending handshake. If microphone access resolves after the call ends, the browser stops those tracks immediately. Errors explain the cause and offer **Retry** for a fresh call. If autoplay is blocked, **Enable audio** tries playback in the same call.

## Acceptance checks

### Automated with fixtures

- Exercise one Start across multiple data-channel turns, including Think and playback states, interruption, and an old reply's delayed audio events. Verify mute and unmute use the same microphone track and peer.
- Check End during permission and negotiation, microphone denial and missing device, blocked audio, connection loss, retry, and Back. Verify local tracks stop and the remote audio detaches. Run desktop keyboard navigation and 360 px and 430 px layouts.
- Check the Express SDP exchange, payload limits, Origin, missing configuration, provider failures, timeout, and cancellation.

### Pending with a real microphone and model

- Select **Start** once. Speak twice and hear two connected Finnish replies in the same session. Verify the visible state follows each turn.
- Pause briefly mid-sentence, then finish it. Verify the AI waits for the end of the turn.
- Speak during a reply and verify the old audio stops and the AI responds to the interruption.
- Select **End** during one session and leave the tab during another. Verify the connection closes, AI playback stops, and the browser releases the microphone in both cases.
- Deny microphone permission and simulate a lost connection. Verify the reason and **Retry** are visible in each case.
