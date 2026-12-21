# Clinora

**Learn. Practice. Care.**

Clinora is a language-learning platform for healthcare professionals and students. The **Full-Body Interactive 3D Anatomy Atlas** is the highest development priority and the foundation for medical vocabulary and practice. The first audience is international nursing students in Finland learning professional Finnish at A2–B1 for clinical placements.

## What runs today

The web beta offers everyday Finnish conversation practice, guided delivery with an editable Finnish transcript, scripted delivery and rescheduling calls, Talk with AI, guest and account progress, and password recovery. Existing routes, lesson IDs, and data carry forward.

## What is planned

The [Atlas](docs/anatomy-atlas.md) targets desktop web first, with responsive tablet and mobile web and mouse, keyboard, and touch interaction. Native Android and iOS are deferred. Core Atlas learning must run without paid AI APIs or an OpenAI API key. Task 15 is isolated feasibility work with [inspection evidence](docs/atlas-inspection.md) available. AI Voice, AI Conversation, Patient Simulator, and Virtual Hospital development is deferred. Existing AI features keep their own provider integrations.

## Run locally

Use Node.js 24 LTS, npm, and PostgreSQL. Follow [backend setup](backend/README.md) for the API and database. If upgrading, keep your existing database connection and volume. From the repository root:

```sh
npm ci
npm run dev
```

Open the Vite address shown in the terminal. The frontend proxies `/api` to the local backend. See [testing](docs/testing.md) for builds and fixture-based checks.

## Project guide

- [Product](docs/product.md) owns audience, scope, and learning outcomes.
- [Roadmap](ROADMAP.md) defines the high-level development roadmap. The [detailed phase plan](docs/Clinora_Phases.md) defines task sequencing, dependencies, deliverables, and acceptance criteria.
- [Architecture](ARCHITECTURE.md) and [content model](docs/content-model.md) describe current and proposed technical boundaries.
- [Design](design.md) owns interaction, navigation, and accessibility.
- [Pilot review](PILOT-REVIEW.md) owns review and research decisions. [Contributor instructions](AGENTS.md) describe implementation expectations.
