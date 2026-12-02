# Architecture

## Overview

One Express server exposes a JSON API under `/api` and, in production, also serves the built React app. PostgreSQL stores everything. The AI is a separate service reached only from the server.

```mermaid
flowchart LR
  Browser["React app (Vite build)"] -->|"/api JSON, httpOnly cookie"| Routes
  subgraph Server["Express server (one Render web service)"]
    Routes --> Controllers --> Services
    Services --> Domain["Domain classes: Scheduler, Task, StudySession ..."]
    Services --> Repos["Repositories: raw SQL via pg"]
    Services --> AI["AI providers"]
  end
  Repos --> DB[("PostgreSQL on Neon")]
  AI --> Gemini["Gemini API"]
```

## Layers

| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `server/src/routes/` | Map URLs to controllers and attach middleware (auth, validation, rate limits) |
| Controllers | `controllers/` | Read the request, call one service, send the response. No rules. |
| Services | `services/` | Business rules and orchestration: ownership checks, cross-record checks, calling the AI |
| Domain | `domain/` | Classes holding the rules of the problem. No database or HTTP code, so they are unit-tested directly. |
| Repositories | `repositories/` | All SQL, parameterised. Every query is scoped to the signed-in learner. |
| Validation | `validation/` | zod schemas for input and for AI replies |

A request: `route → validate(zod) → controller → service → repository (SQL) → response`. Errors thrown anywhere reach one error handler (`middleware/errors.js`): input problems are 400, broken business rules are 409, missing or foreign records are 404, and unexpected errors are logged and returned as a generic 500.

## Object-oriented design

| Principle | Where it shows |
|---|---|
| **Encapsulation** | Domain classes keep their state in private fields (`#`) and expose getters and rule-enforcing methods: `Task.transitionTo()`, `StudySession.moveTo()` and `.resize()`, `Outcome.isPastTarget()` |
| **Inheritance and polymorphism** | `Resource` is abstract. `Reading`, `Video`, `Note` and `Exercise` override `estimateMinutes()` (a video takes 25% longer than its running time, an exercise 15% longer). |
| **Abstraction** | `AIProvider` is an abstract base class. `GeminiProvider` and `FakeProvider` implement `generateText()`, and the rest of the app never knows which one it is using. |
| **Composition** | `ProposalBuilder` is built from `ProposalValidator` and `Scheduler`. `Subject` owns its `Outcome` objects. |
| **Single responsibility** | `AvailabilityCalendar` computes free time. `Scheduler` places work. `ProgressTracker` summarises. `SuggestionValidator` checks suggestions. |
| **Dependency injection** | Services receive their repositories (and AI provider) through the constructor, so tests can substitute them. |

Key classes (`server/src/domain/`): `Subject`, `Outcome` (`subject.js`), `Task` (`task.js`), `Resource` and subclasses (`resources.js`), `StudySession` (`studySession.js`), `AvailabilityCalendar`, `Scheduler`, `ProgressTracker`, `ProposalValidator`, `ProposalBuilder`, `SuggestionValidator`.

## Scheduling

The `Scheduler` is deterministic and works without AI.

1. **Work:** unfinished tasks that do the work themselves (tasks with steps are counted through their steps), minus time already covered by kept sessions.
2. **Order:** earliest deadline, then higher-priority outcome, then id. A task with no deadline uses its outcome's target date, or the plan's end date.
3. **Free time:** `AvailabilityCalendar` = weekly windows + extra-time exceptions − blocked exceptions − kept sessions − time already past today.
4. **Placement:** each task goes into the earliest free time before its deadline, in sessions of at most 90 minutes (chunks under 15 minutes are avoided).
5. **Conflicts:** `shortfall` (not enough time before the deadline), `overdue`, and `no_availability`, each with the numbers the UI shows.

**Keeping learner edits:** `StudySession.isKept()` is true for a session that is locked, added by the learner, or started or completed. Rebuilding deletes and recreates only the others. Moving or resizing a session locks it. The same rule is mirrored in SQL (`sessionRepository.replaceUnkept`); the two are commented to stay in sync.

**Timezones:** all dates are `YYYY-MM-DD` strings handled in UTC arithmetic. The browser sends its own "today" and current time with schedule, AI and progress requests, so the server never guesses the learner's timezone.

## Data model

```mermaid
erDiagram
  users ||--o{ plans : owns
  plans ||--o{ subjects : has
  plans ||--o{ availability : has
  plans ||--o{ study_sessions : schedules
  plans ||--o{ suggestions : receives
  plans ||--o{ ai_generations : logs
  subjects ||--o{ outcomes : has
  subjects ||--o{ tasks : has
  subjects ||--o{ resources : has
  subjects ||--o{ practice_questions : has
  outcomes |o--o{ tasks : "linked to"
  tasks |o--o{ tasks : "has steps"
  tasks }o--o{ resources : task_resources
  study_sessions }o--o{ tasks : session_tasks
  study_sessions }o--o{ resources : session_resources
  ai_generations |o--o{ study_sessions : produced
  users ||--o{ feedback : gives
```

Deleting a plan cascades to everything under it. Deleting an outcome only unlinks tasks and resources.

## Security and privacy

- **Per-learner isolation:** only `plans` stores `user_id`. Every other query reaches the owner through joins, inside the same SQL statement (for example `UPDATE … WHERE id = $1 AND subject_id IN (SELECT … WHERE p.user_id = $2)`). Other learners' ids return 404, the same as a missing record, so nothing reveals which ids exist.
- **Cross-record checks** in services stop a task being linked to another subject's outcome or another plan's resource.
- **Passwords:** bcrypt (12 rounds). Login runs a dummy hash comparison for unknown emails so timing does not reveal which accounts exist.
- **Sessions:** a signed JWT (7 days) in an httpOnly, SameSite=Lax cookie (Secure in production), so page scripts cannot read it.
- **Input:** every body and filter is validated with zod, unknown fields are dropped (no mass assignment), and all SQL is parameterised. Resource links must be http or https.
- **Abuse limits:** sign-in and sign-up are rate limited per IP, AI requests per learner, and sign-ups can be closed (`REGISTRATION_OPEN=false`).
- **Secrets** live only in environment variables. The Gemini key is used only on the server, and error messages and logs never include it.

## Frontend

React with plain CSS. Every screen loads data through one `useLoad` hook, which gives the same loading, error and retry behaviour everywhere. Forms use a shared `useForm` hook (client-side checks, then server errors shown beside the right field), and quick actions use `useAction`. Routing is `react-router-dom`. Plan pages are tabs: Overview, Subjects & tasks, Availability, Schedule, Progress, AI plan, Practice, Suggestions. The week grid is built with CSS Grid and pointer events (drag to move, drag the bottom edge to resize, 15-minute steps), with a list view for phones and keyboard or screen-reader use. In development Vite proxies `/api`; in production the API serves the built files, so everything is one origin.

## API summary

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me` |
| Plans | `GET/POST /api/plans`; `GET/PATCH/DELETE /api/plans/:id` |
| Plan data | `GET /api/plans/:planId/subjects`, `/tasks`, `/resources`, `/availability`, `/sessions`, `/questions`, `/suggestions`, `/feedback`, `/progress` |
| Create under a parent | `POST /api/plans/:planId/subjects`, `/availability`, `/sessions`; `POST /api/subjects/:id/outcomes`, `/tasks`, `/resources`, `/questions` |
| Update and delete | `PATCH/DELETE /api/subjects/:id`, `/outcomes/:id`, `/tasks/:id`, `/resources/:id`, `/availability/:id`, `/sessions/:id`, `/questions/:id` |
| Scheduler | `POST /api/plans/:planId/schedule/preview`, `/schedule` |
| AI | `POST /api/plans/:planId/ai/plan`, `/suggestions/generate`; `POST /api/subjects/:id/questions/generate`; `GET /api/ai/status`; `GET /api/ai/generations/:id`; `POST /api/ai/generations/:id/accept`, `/reject`; `POST /api/suggestions/:id/resolve` |
| Feedback | `PUT /api/ai/generations/:id/feedback`, `/questions/:id/feedback`, `/suggestions/:id/feedback` |
| Health | `GET /healthz` (no database), `GET /api/health` (checks the database) |

## Testing

`cd server && npm test` runs 43 unit tests with Node's built-in runner. They cover the domain classes (scheduler, sessions, calendar, progress, subjects and outcomes), the validators and the AI pipeline (reply parsing, retry, guardrails, gap-filling). They use the offline mock provider, so they need no database, network or API key. API behaviour, including cross-learner privacy checks, was verified end to end against a running server.

## Deployment

A single Render free web service (build `npm run build`, start `npm start`) serves the API and the built client. The database is a Neon free project, because Render's free databases expire after 30 days. Render's free web services sleep after about 15 minutes idle and take about a minute to wake. Secrets are Render environment variables.

## Design decisions and trade-offs

- **Raw SQL with `pg`, no ORM.** Queries are explicit, and each one carries its own ownership check.
- **Deterministic scheduler plus AI, not AI alone.** The plan still works when the AI is down, and AI output is always checked against real constraints.
- **One service, one origin.** It avoids cross-site cookie problems and an extra proxy.
- **Greedy scheduling.** It is easy to explain and verify, and it reports clear conflicts instead of hiding them.
- **Proposals, not changes.** AI output never changes the plan until the learner accepts it.