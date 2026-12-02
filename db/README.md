# Database

PostgreSQL 16 or newer. Three ways to create the database, all giving the same tables:

| Goal | Command (from the project root) |
|---|---|
| Empty database | `bash db/rebuild.sh` (drops and recreates `study_planner`; asks first) |
| Empty database, by hand | `createdb study_planner && psql study_planner -f db/schema.sql && psql study_planner -f db/migrations/001_ai_review.sql && psql study_planner -f db/migrations/002_feedback_unique.sql` |
| Database with demo data | `createdb study_planner && psql study_planner -f db/study_planner_dump.sql` |

To add the demo learner to an existing database, run `npm run seed` in `server/`.
The seed uses dates relative to the day it runs, so the demo always looks current.
It only touches the demo account, so running it again resets just that account.

Files:
- `schema.sql`: the base tables, constraints and indexes
- `migrations/`: changes applied after the base schema, in filename order
- `study_planner_dump.sql`: a `pg_dump` of a clean database holding the demo learner
- `rebuild.sh`: drops and rebuilds a database from `schema.sql` and the migrations
Note: `study_planner_dump.sql` was made with PostgreSQL 17. To restore it on an older version,
first delete any `SET transaction_timeout` and `\restrict` lines from the file.
