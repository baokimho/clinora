# Clinora contributor instructions

Read the relevant sections of [product](docs/product.md), [roadmap](ROADMAP.md), [architecture](ARCHITECTURE.md), [design](design.md), and the affected module spec before changing behaviour. Identify implemented, planned, and experimental capabilities explicitly.

## Phase and task workflow

- [ROADMAP.md](ROADMAP.md) defines the high-level development roadmap. The [detailed phase plan](docs/Clinora_Phases.md) defines task sequencing, dependencies, deliverables, and acceptance criteria.
- Prioritise the full-body Atlas and preserve the existing beta. Task 15 is an isolated technical experiment. Task 1G gates product integration. Keep the core Atlas usable without paid AI or an OpenAI API key.
- Before implementing a numbered task, read its section and verify its prerequisites against available evidence. Report any unmet prerequisites. Implement only the requested task and leave subsequent tasks for a separate request.
- Preserve architectural decisions and existing functionality. Report conflicts between documentation and actual implementation before making architectural changes. Follow the risk-based verification guidelines below.
- Never fabricate user research, asset licensing evidence, professional approval, or test results. Mark missing or unverified evidence explicitly.

## Implementation

- Inspect existing flows and callers before introducing a contract or abstraction. Reuse activity contracts when a lesson fits them. Preserve the everyday demos, their URLs and IDs, authentication, progress, and voice behaviour.
- Keep versioned learning content separate from rendering and specialised rules in the relevant activity. Extend the catalogue using typed records. Keep pilot topics, scenarios, professions, languages, and levels in content or configuration.
- Version project-owned Atlas processing scripts in [tools/atlas](tools/atlas/README.md). Keep source models, inspection output, working files, and exports in the ignored `Clinora-Assets/` tree. See the [asset pipeline](docs/atlas-asset-pipeline.md).
- Keep shell routes, authentication and progress integration in App, and activity selection in LessonRoom. Keep validation, private data, sessions, and provider credentials in the same-origin Express API. Preserve security boundaries and migration history.
- Give each lesson a communication goal. Preserve historical completions and leave results visible when saving fails. Keep guest progress browser-local and account progress scoped to the validated user.
- Follow the design tokens and maintain narrow-phone usability, keyboard navigation, visible focus, and accessible alternatives. Use English for the interface and glosses, and mark Finnish dialogue and examples with `lang="fi"`. Start audio from a learner action, support one active clip, and keep a text path. Upload recordings only at the learner’s request and offer an editable transcript before sending.

## Healthcare content and privacy

- Use fictional patients only. Avoid requesting real patient information or accepting identifiable placement details as learning content.
- Require professional clinical review and qualified Finnish review before pilot use. Label temporary audio **Demo voice**. Verify commercial asset use, modification, redistribution, and attribution rights.
- Base feedback on available evidence. Keep pronunciation self-review separate from semantic outcomes. Avoid unsupported pronunciation and medical assessments.
- Minimise stored learner audio and personal information. Keep raw recordings and patient dialogue out of persistent learning records.

## Development scope and efficiency

- Read the relevant documentation and source before editing. For isolated changes, limit searches to affected areas and avoid rereading unchanged files.
- Keep changes within the requested scope. Avoid unrelated refactoring, features, and optimisations. Update relevant documentation with product or implementation decisions.
- Reuse safe development infrastructure and compatible installed dependencies. Run independent checks in parallel when practical. Run builds, set up databases, start external services, use browser automation, and install dependencies only when required for the task or its verification. Use paid API credits only when required and authorised.
- Reuse successful check results unless later changes invalidate them. Finish once the requested work and appropriate verification are complete.

## Risk-based verification

Apply these defaults to all current and future Clinora modules. Choose focused checks during development and adjust coverage for actual risk and affected dependencies. Use the [testing guide](docs/testing.md) for check setup and commands.

| Change type | Default verification |
| --- | --- |
| Documentation only | Review affected content and relevant links |
| Text, labels, or icons | Verify affected content or rendering |
| CSS or styling | Check affected UI at relevant viewports |
| UI component | Type-check and run relevant component tests |
| Frontend logic | Type-check and run targeted behaviour tests |
| Backend logic | Run targeted unit and integration tests |
| API contract | Run relevant producer and consumer tests |
| Authentication or security | Run relevant security regression tests |
| Database schema | Validate migrations and run affected integration tests |
| 3D rendering | Check relevant interactions, rendering, and performance |
| AI or voice | Run targeted fixture-based tests and check relevant lifecycle paths |
| Shared infrastructure | Run regression tests for affected consumers |
| Major architectural change | Run broader regression tests |
| Release preparation | Run the full verification suite |

- For shell or account changes, cover authentication and recovery. For affected learner flows, check Back, refresh, exit focus, audio and microphone recovery, and guest and account progress at desktop and phone widths as applicable. Use isolated databases and prefer fixtures or mocks for external providers.
- Investigate failures to identify implementation defects, environment issues, or flaky tests. Rerun the failing tests or affected group first, then expand coverage if evidence points to broader regressions. Avoid repeating the full suite for isolated failures. Keep assertions and coverage intact, report failures, and change timeouts only when supported by the cause.
- Run the full suite when the user requests it, during release preparation, when changes affect multiple critical flows or shared infrastructure with broad impact, when targeted tests suggest systemic regressions, or when CI or repository policy requires it.
- Report changes, affected files or modules, checks actually run and their results, and any remaining issues or unverified risks. Keep the report proportional to the task.

## Graphify

- Use the installed project skill for `$graphify` or `/graphify`. When Graphify and `graphify-out/graph.json` are available, query the graph first to narrow codebase exploration. Apply the same workflow to subagents exploring code. If the tool or graph is missing, continue with normal repository inspection and report relevant limitations.
- Prefer scoped commands. Use `graphify def NAME`, `callers NAME` or `callees NAME` (`--depth 3` for deeper calls), `chain FROM TO`, `importers FILE`, `tests NAME`, and `outline FILE` for structural lookups. Use `graphify query "<question>"`, `path "<A>" "<B>"`, `explain "<concept>"`, and `section "<heading>"` when relevant. Use the wiki index for broad navigation if it exists. Consult the full report only when scoped results cannot answer the question.
- Current source governs implementation behaviour. Architecture documents and approved roadmap decisions govern intended architecture and scope. Before editing, verify relevant implementation details, contracts, dependencies, and tests against source. Use direct inspection and targeted search wherever graph results are stale, incomplete, ambiguous, inconsistent, or insufficient. Avoid duplicate searches when evidence is sufficient. A missing edge does not prove a dependency is absent. Check runtime dependencies, dynamic imports, API contracts, Prisma relationships, event-driven behaviour, and configuration where relevant.
- After a coherent set of code changes, run `graphify update .` once when applicable. This local AST update refreshes code structure. Document and semantic relationships require separate extraction. Get explicit authorisation before paid extraction or a full semantic rebuild. Keep generated output and caches in the ignored `graphify-out/` directory.
