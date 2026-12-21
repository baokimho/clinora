# Patient Simulator

**Status** Planned and deferred under the [roadmap](../ROADMAP.md). [Talk with AI](voice-chat.md) is the existing free-form practice feature.

Learners practise conversations with fictional patients by voice or text. A scenario specifies a communication objective, reviewed facts, configurable patient characteristics, language and CEFR range. Natural standard Finnish and spoken variants can be selected from reviewed content. Context from the Atlas and My Vocabulary follows stable references in the [content model](content-model.md).

Reuse existing microphone handling, WebRTC session negotiation, transcription, and typed fallback where they fit. Keep reviewed patient facts and provider configuration on the backend. Separate response generation from objective evaluation. Accept equivalent wording, and ask for clarification or offer typing when evidence is uncertain. Feedback identifies the phrase used, the intention understood, and information still missing.

Preserve drafts through retry and release microphone resources on exit. Save minimal outcomes linked to the scenario revision. Use fictional data only, discourage sharing identifiable placement details, and keep raw audio and conversations out of learning records. Review fictional facts, language variants, inaccessible voice paths, and provider errors before pilot use.
