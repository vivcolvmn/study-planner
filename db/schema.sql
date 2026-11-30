-- Study Planner schema (PostgreSQL 17)

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Learners -------------------------------------------------------
CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

-- Plans ----------------------------------------------------------
CREATE TABLE plans (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'draft'
              CHECK (status IN ('draft', 'active', 'archived')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX plans_user_idx ON plans (user_id);
CREATE TRIGGER plans_updated BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Subjects and outcomes -----------------------------------------
CREATE TABLE subjects (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id     BIGINT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  color       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX subjects_plan_idx ON subjects (plan_id);

CREATE TABLE outcomes (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id  BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  priority    SMALLINT NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  target_date DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX outcomes_subject_idx ON outcomes (subject_id);

-- Tasks ----------------------------------------------------------
CREATE TABLE tasks (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id        BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  outcome_id        BIGINT REFERENCES outcomes(id) ON DELETE SET NULL,
  parent_task_id    BIGINT REFERENCES tasks(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  notes             TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 30 CHECK (estimated_minutes > 0),
  deadline          DATE,
  status            TEXT NOT NULL DEFAULT 'not_started'
                    CHECK (status IN ('not_started', 'in_progress', 'complete')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tasks_subject_idx ON tasks (subject_id);
CREATE INDEX tasks_outcome_idx ON tasks (outcome_id);
CREATE INDEX tasks_parent_idx  ON tasks (parent_task_id);
CREATE TRIGGER tasks_updated BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Resources ------------------------------------------------------
CREATE TABLE resources (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id        BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  outcome_id        BIGINT REFERENCES outcomes(id) ON DELETE SET NULL,
  type              TEXT NOT NULL
                    CHECK (type IN ('reading', 'video', 'note', 'exercise')),
  title             TEXT NOT NULL,
  url               TEXT,
  notes             TEXT,
  estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX resources_subject_idx ON resources (subject_id);

CREATE TABLE task_resources (
  task_id     BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  resource_id BIGINT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, resource_id)
);

-- Availability (weekly windows + date-specific exceptions) -------
CREATE TABLE availability (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id    BIGINT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('weekly', 'exception')),
  weekday    SMALLINT CHECK (weekday BETWEEN 0 AND 6),  -- 0 = Sunday
  on_date    DATE,
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  available  BOOLEAN NOT NULL DEFAULT true,             -- false = blocked time
  CHECK (end_time > start_time),
  CHECK (
    (kind = 'weekly'    AND weekday IS NOT NULL AND on_date IS NULL) OR
    (kind = 'exception' AND on_date IS NOT NULL AND weekday IS NULL)
  )
);
CREATE INDEX availability_plan_idx ON availability (plan_id);

-- AI audit log ---------------------------------------------------
CREATE TABLE ai_generations (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id       BIGINT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('plan', 'suggestions', 'questions')),
  provider      TEXT NOT NULL,
  model         TEXT NOT NULL,
  inputs        JSONB NOT NULL,
  assumptions   JSONB NOT NULL DEFAULT '[]',
  output        JSONB,
  status        TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'error')),
  error_message TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_generations_plan_idx ON ai_generations (plan_id);

-- Study sessions -------------------------------------------------
CREATE TABLE study_sessions (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id          BIGINT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  generation_id    BIGINT REFERENCES ai_generations(id) ON DELETE SET NULL,
  session_date     DATE NOT NULL,
  start_time       TIME NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  status           TEXT NOT NULL DEFAULT 'not_started'
                   CHECK (status IN ('not_started', 'in_progress', 'complete')),
  source           TEXT NOT NULL DEFAULT 'manual'
                   CHECK (source IN ('manual', 'ai', 'scheduler')),
  locked           BOOLEAN NOT NULL DEFAULT false,  -- learner edits survive re-planning
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX study_sessions_plan_date_idx ON study_sessions (plan_id, session_date);
CREATE TRIGGER study_sessions_updated BEFORE UPDATE ON study_sessions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE session_tasks (
  session_id BIGINT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
  task_id    BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, task_id)
);
CREATE INDEX session_tasks_task_idx ON session_tasks (task_id);

-- Time-management suggestions ------------------------------------
CREATE TABLE suggestions (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plan_id       BIGINT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  generation_id BIGINT REFERENCES ai_generations(id) ON DELETE SET NULL,
  kind          TEXT NOT NULL
                CHECK (kind IN ('prioritize', 'break_down', 'focus_interval', 'review', 'other')),
  title         TEXT NOT NULL,
  rationale     TEXT,
  payload       JSONB,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'accepted', 'dismissed', 'adapted')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at   TIMESTAMPTZ
);
CREATE INDEX suggestions_plan_idx ON suggestions (plan_id);

-- Practice questions ---------------------------------------------
CREATE TABLE practice_questions (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id    BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  outcome_id    BIGINT REFERENCES outcomes(id) ON DELETE SET NULL,
  generation_id BIGINT REFERENCES ai_generations(id) ON DELETE SET NULL,
  question      TEXT NOT NULL,
  answer        TEXT,
  source        TEXT NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'manual')),
  review_status TEXT NOT NULL DEFAULT 'unreviewed'
                CHECK (review_status IN ('unreviewed', 'approved', 'edited', 'rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX practice_questions_subject_idx ON practice_questions (subject_id);
CREATE TRIGGER practice_questions_updated BEFORE UPDATE ON practice_questions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Feedback (exactly one target per row) --------------------------
CREATE TABLE feedback (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  generation_id BIGINT REFERENCES ai_generations(id) ON DELETE CASCADE,
  suggestion_id BIGINT REFERENCES suggestions(id) ON DELETE CASCADE,
  question_id   BIGINT REFERENCES practice_questions(id) ON DELETE CASCADE,
  rating        SMALLINT CHECK (rating BETWEEN 1 AND 5),
  correction    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(generation_id, suggestion_id, question_id) = 1),
  CHECK (rating IS NOT NULL OR correction IS NOT NULL)
);
CREATE INDEX feedback_user_idx ON feedback (user_id);