# Clinora contributor instructions

Read [product](docs/product.md), [roadmap](ROADMAP.md), [architecture](ARCHITECTURE.md), and [design](design.md) before changing behaviour. Read the relevant module spec and [testing guide](docs/testing.md). Follow the current roadmap milestone and identify implemented, planned, and experimental capabilities explicitly.

## Implementation

- Inspect existing flows and callers before introducing a contract or abstraction. Reuse activity contracts when a lesson fits them. Preserve the everyday demos, their URLs and IDs, authentication, progress, and voice behaviour.
- Keep versioned learning content separate from rendering and specialised rules in the relevant activity. Extend the catalogue using typed records. Keep pilot topics, scenarios, professions, languages, and levels in content or configuration.
- Keep shell routes, authentication and progress integration in App, and activity selection in LessonRoom. Keep validation, private data, sessions, and provider credentials in the same-origin Express API. Preserve security boundaries and migration history.
- Give each lesson a communication goal. Preserve historical completions and leave results visible when saving fails. Keep guest progress browser-local and account progress scoped to the validated user.
- Follow the design tokens and maintain narrow-phone usability, keyboard navigation, visible focus, and accessible alternatives. Use English for the interface and glosses, and mark Finnish dialogue and examples with `lang="fi"`. Start audio from a learner action, support one active clip, and keep a text path. Upload recordings only at the learner’s request and offer an editable transcript before sending.

## Healthcare content and privacy

- Use fictional patients only. Avoid requesting real patient information or accepting identifiable placement details as learning content.
- Require professional clinical review and qualified Finnish review before pilot use. Label temporary audio **Demo voice**. Verify commercial asset use, modification, redistribution, and attribution rights.
- Base feedback on available evidence. Keep pronunciation self-review separate from semantic outcomes. Avoid unsupported pronunciation and medical assessments.
- Minimise stored learner audio and personal information. Keep raw recordings and patient dialogue out of persistent learning records.

## Verification

Update relevant documentation with product or implementation decisions. Run builds and focused regression suites, including auth and recovery for shell or account changes. Check Back, refresh, exit focus, applicable audio and microphone recovery, and guest and account progress at desktop and phone widths. Use isolated databases and provider fixtures. Report incomplete checks, limitations, and unresolved issues.
