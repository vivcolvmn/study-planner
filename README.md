# Study Planner

A full-stack web app where learners build, save and adjust personalised study plans. A learner enters subjects, learning outcomes, tasks, resources, deadlines and the time they have available. The app builds a schedule (with an optional AI proposal), suggests how to use their time, and tracks progress.

- **Deployed app:** https://study-planner-2ngx.onrender.com/login
- **Demo account:** `demo@studyplanner.test` / `demopassword`
- **Source:** https://github.com/vivcolvmn/study-planner

> The app runs on free hosting. After about 15 minutes idle, the first page load takes around a minute while the server wakes up. Sign-ups may be closed on the deployed copy, so use the demo account.

## What it does

- Accounts, with each learner's plans visible only to them
- Plans, subjects, learning outcomes, tasks (with steps), resources, weekly availability and date exceptions
- A workload check that says whether your free time covers your deadlines
- A built-in scheduler and an AI-proposed schedule you review before accepting
- An editable week-grid calendar (drag to move, drag the bottom edge to resize)
- AI practice questions you approve, edit or reject; AI time-management suggestions you accept, adapt or dismiss
- Ratings and corrections on AI output, fed back into later requests
- Progress by plan, subject and outcome, with overdue and upcoming work

## Tech stack

PostgreSQL (Neon in production), Express 5, React (Vite), Node 22. Plain JavaScript (ES modules) and plain CSS. The AI is the Google Gemini API, called from the server over REST on its free tier. An offline mock provider is used for tests and demos.

## Project structure

```
study-planner/
├── client/                  React app
│   └── src/
│       ├── api/             fetch wrapper (client.js) and the useLoad data hook
│       ├── auth/            sign-in state (AuthProvider, RequireAuth)
│       ├── components/      forms, sections, week grid, AI review widgets
│       ├── pages/           one file per screen
│       └── util/            dates, labels, form and schedule helpers
├── server/
│   ├── src/
│   │   ├── routes/ controllers/ services/ repositories/    HTTP, then rules, then SQL
│   │   ├── domain/          OOP domain classes and the Scheduler (no database or HTTP code)
│   │   ├── ai/              AI providers, prompts and reply parsing
│   │   ├── validation/      zod schemas
│   │   ├── middleware/      auth, validation, errors, AI rate limit
│   │   └── config/          environment and database pool
│   ├── scripts/             seedDemo.js, aiCheck.js
│   └── test/                unit tests (Node's built-in test runner)
├── db/                      schema.sql, migrations/, study_planner_dump.sql, rebuild.sh
├── docs/                    architecture.md, ai.md
├── package.json             build and start commands used by Render
└── render.yaml              optional Render settings
```

## Getting started (local)

**Prerequisites:** Node.js 22 or newer, PostgreSQL 16 or newer, git.

```bash
git clone https://github.com/vivcolvmn/study-planner.git
cd study-planner

# 1. Create the database (drops and recreates "study_planner"; it asks you to confirm)
bash db/rebuild.sh

# 2. Start the API
cd server
npm install
cp .env.example .env        # then edit .env: set DATABASE_URL and JWT_SECRET (see below)
npm run seed                # optional: adds a demo learner with a realistic plan
npm run dev                 # API on http://localhost:3001

# 3. Start the client (a second terminal)
cd client
npm install
npm run dev                 # app on http://localhost:5173
```

In development, Vite forwards `/api` requests to the API (`client/vite.config.js`), so the browser only talks to one origin.

**Minimum `.env`:**
```
DATABASE_URL=postgresql://localhost:5432/study_planner
JWT_SECRET=<output of: openssl rand -hex 32>
AI_PROVIDER=fake
```
`AI_PROVIDER=fake` lets you try every AI screen without a key, using a built-in generator labelled as a demo. For real AI, set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` (a free key from Google AI Studio), then run `npm run ai:check` in `server/` to test it.

**Tests:** `cd server && npm test` runs 43 unit tests. They cover the domain classes, validation and the AI pipeline using the mock provider, and need no database or network.

**Production mode locally** (one process serves the API and the built app):
```bash
cd client && npm run build
cd ../server && SERVE_CLIENT=true npm start      # http://localhost:3001
```

### Environment variables (`server/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | Signs login cookies. Use a long random value. |
| `PORT` | no | API port (default 3001; Render sets its own) |
| `NODE_ENV` | no | `production` turns on secure cookies and proxy trust |
| `DATABASE_SSL` | no | `true` if your host needs SSL and the URL does not say so |
| `AI_PROVIDER` | no | `gemini` (default) or `fake` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | for real AI | Key, and model name (default `gemini-3.5-flash`) |
| `AI_TIMEOUT_MS` | no | How long to wait for the AI (default 60000) |
| `AI_FAKE_MODE` | no | `normal` or `sloppy` (the mock misbehaves on purpose, to show the checks) |
| `SERVE_CLIENT` | no | `true` serves `client/dist` from the API |
| `REGISTRATION_OPEN` | no | `false` closes sign-ups |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | no | Used only by `npm run seed` |

## Dependencies

**Server (`server/package.json`)**

| Package | Purpose |
|---|---|
| `express` | HTTP server and routing (v5, so async errors reach the error handler) |
| `pg` | PostgreSQL client; all SQL is hand-written, with no ORM |
| `zod` | Validates every request body and filter, and every AI reply |
| `bcrypt` | Hashes passwords |
| `jsonwebtoken` | Signs the login token stored in an httpOnly cookie |
| `cookie-parser` | Reads that cookie |
| `helmet` | Security headers |
| `cors` | Cross-origin rules (relevant for local development) |
| `express-rate-limit` | Limits sign-in attempts and AI requests |
| `dotenv` | Loads `.env` |
| `nodemon` (dev) | Restarts the API on changes |

There is no AI SDK. Gemini is called with Node's built-in `fetch`, inside one class (`server/src/ai/GeminiProvider.js`).

**Client (`client/package.json`)**

| Package | Purpose |
|---|---|
| `react`, `react-dom` | The UI |
| `react-router-dom` | Page routing |
| `vite`, `@vitejs/plugin-react` (dev) | Dev server and production build |
| `eslint` and plugins (dev) | Linting, from the Vite template |

## Database

PostgreSQL, 15 tables. Every learner-owned row traces back to `plans.user_id`, and every query filters on it, so one learner can never read or change another's data.

| Table | Purpose |
|---|---|
| `users` | Accounts (email, bcrypt hash) |
| `plans` | A learner's study plan: dates and status |
| `subjects`, `outcomes` | Subjects in a plan, and their learning outcomes (priority, target date) |
| `tasks` | Tasks, with a subject, an optional outcome, an estimate, a deadline, a status and an optional parent task (steps) |
| `resources`, `task_resources` | Readings, videos, notes, exercises, and which tasks use them |
| `availability` | Weekly study windows and date exceptions (blocked or extra time) |
| `study_sessions`, `session_tasks`, `session_resources` | Scheduled blocks, with `source` (manual, scheduler, ai) and a `locked` flag so edits survive a rebuild |
| `practice_questions` | Questions with a review status |
| `suggestions` | Time-management suggestions with a status and an action payload |
| `ai_generations` | Audit log of every AI request: inputs, assumptions, output, provider, model, review status |
| `feedback` | Ratings and corrections on AI output |

**Recreating the database** (details in [`db/README.md`](db/README.md)):

| Goal | Command |
|---|---|
| Empty database | `bash db/rebuild.sh` |
| Empty, by hand | `createdb study_planner`, then `psql study_planner -f db/schema.sql` and each file in `db/migrations/` in order |
| With demo data | `createdb study_planner && psql study_planner -f db/study_planner_dump.sql` |
| Add the demo learner to an existing database | `cd server && npm run seed` |

The dump was made with PostgreSQL 17. To restore it on an older version, first delete any `SET transaction_timeout` and `\restrict` lines. The demo data's dates are relative to the day it was created, so for a fresh-looking demo use `npm run seed`, which recalculates them.

## Deployment

One free **Render** web service runs the API and serves the built React app (same origin, so cookies need no cross-site setup). The database is a free **Neon** PostgreSQL project. Render's build runs `npm run build` and starts with `npm start` (root `package.json`). Settings are in `render.yaml`. Secrets (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`) are set in Render's dashboard and are never in the repo. Every push to `main` redeploys.

## How each requirement is met

| Requirement | How | Where |
|---|---|---|
| **CRUD** | Plans, subjects, outcomes, tasks, resources, availability, sessions and practice questions can all be created, read, updated and deleted | `server/src/routes/` → `controllers/` → `services/` → `repositories/`; forms in `client/src/components/*Form.jsx` and `*Section.jsx` |
| **Learner and plan management** | Email and password accounts. Plans are stored in PostgreSQL, and learners return later to edit them. | `authService.js`, `middleware/auth.js`, `planService.js`, `planRepository.js`; `AuthPage.jsx`, `PlansPage.jsx`, `PlanOverviewPage.jsx`, `PlanForm.jsx` |
| **Subjects and outcomes** | Subjects per plan; outcomes per subject with a priority and target date | `subjectService.js`, `outcomeService.js`, `domain/subject.js`; `SubjectsPage.jsx`, `SubjectCard.jsx`, `OutcomeSection.jsx` |
| **Tasks and resources** | Tasks (with steps) and resources (reading, video, note, exercise) linked to subjects and outcomes. Tasks link to resources. | `taskService.js`, `resourceService.js`, `domain/task.js`, `domain/resources.js`; `TaskSection.jsx`, `ResourceSection.jsx` |
| **Availability and deadlines** | Weekly windows plus date exceptions. Overlaps are rejected. The scheduler reports deadlines that cannot be met. | `availabilityService.js`, `validation/availabilitySchemas.js`, `domain/availabilityCalendar.js`, `domain/scheduler.js`; `AvailabilityPage.jsx`, `WorkloadCheck.jsx` |
| **AI-generated study plan** | The AI proposes sessions and lists its assumptions. Each session is checked, gaps are filled by the scheduler, and the learner reviews the proposal before it takes effect. | `server/src/ai/`, `aiPlanService.js`, `domain/proposalValidator.js`, `domain/proposalBuilder.js`; `AIPlanPage.jsx`, `ProposalDetail.jsx`; [`docs/ai.md`](docs/ai.md) |
| **Time-management support** | Suggestions to split tasks, change priority, add review sessions and set focus intervals, each accepted, adapted or dismissed. A focus timer uses the accepted settings. | `suggestionService.js`, `domain/suggestionValidator.js`, `suggestionRepository.js`; `SuggestionsPage.jsx`, `SuggestionCard.jsx`, `AdaptForm.jsx`, `FocusTimer.jsx` |
| **Practice questions** | AI questions linked to a subject or outcome, which the learner approves, edits or rejects. Learners can also write their own. | `questionService.js`, `ai/questionPrompt.js`; `PracticePage.jsx`, `QuestionGenerator.jsx`, `QuestionCard.jsx` |
| **Editable schedule** | Sessions can be added, moved, resized and removed. Rebuilding the schedule keeps sessions the learner moved, locked, started or finished. | `sessionService.js`, `domain/studySession.js`, `sessionRepository.js` (`replaceUnkept`); `SchedulePage.jsx`, `WeekGrid.jsx`, `SessionForm.jsx`, `SchedulePlanner.jsx` |
| **Progress tracking** | Tasks and sessions are not started, in progress or complete. Progress by plan, subject and outcome, plus overdue and upcoming work. | `domain/progressTracker.js`, `progressService.js`; `ProgressPage.jsx` |
| **Feedback and corrections** | Ratings and corrections on proposals, questions and suggestions. Recent corrections are included in later AI requests. | `feedbackService.js`, `feedbackRepository.js`; `FeedbackBox.jsx` |
| **Usability and reliability** | Responsive layout, loading, error and empty states, validation on both client and server, and per-learner data isolation | `client/src/index.css`, `components/StateViews.jsx`, `api/useLoad.js`, `util/useForm.js`; `server/src/validation/`, ownership checks in every repository |
| **README** | This file | `README.md` |
| **Architecture and AI documentation** | System design, and how AI output is generated, reviewed and updated | [`docs/architecture.md`](docs/architecture.md), [`docs/ai.md`](docs/ai.md) |

## Documentation

- [`docs/architecture.md`](docs/architecture.md): layers, OOP design, scheduling, data model, security
- [`docs/ai.md`](docs/ai.md): how AI output is generated, validated, reviewed and updated
- [`db/README.md`](db/README.md): database files

## Known limitations

- Free hosting: the first request after idle takes about a minute. The free AI tier has small quotas, and learners are limited to 30 AI requests per hour.
- AI output can be wrong and varies between runs. That is why every proposal, question and suggestion is reviewed by the learner first.
- One learner role only. There is no admin screen, email, or password reset.
- The scheduler is greedy (earliest deadline first). It reports conflicts rather than searching for a perfect plan.
- Accepting an AI proposal is all or nothing. Learners delete sessions afterwards if they do not want some.
