# Clinora

**Learn. Practice. Care.**

Clinora is a language-learning platform for healthcare professionals and students. Its initial direction is **Finnish for Healthcare Professionals**, starting with international nursing students in Finland at A2–B1 preparing for clinical placements.

## What runs today

The web beta offers everyday Finnish conversation practice, guided delivery with an editable Finnish transcript, scripted delivery and rescheduling calls, Talk with AI, guest and account progress, and password recovery. These lessons remain available as regression examples. Anatomy Atlas, Virtual Hospital, Patient Simulator, and My Vocabulary are planned.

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
