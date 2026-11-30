-- Review state for AI proposals, plus resources attached to sessions.
ALTER TABLE ai_generations
  ADD COLUMN review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'accepted', 'rejected', 'superseded', 'not_applicable')),
  ADD COLUMN reviewed_at TIMESTAMPTZ,
  ADD COLUMN duration_ms INTEGER;

CREATE INDEX ai_generations_plan_kind_idx ON ai_generations (plan_id, kind, created_at DESC);

CREATE TABLE session_resources (
  session_id  BIGINT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
  resource_id BIGINT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  PRIMARY KEY (session_id, resource_id)
);
CREATE INDEX session_resources_resource_idx ON session_resources (resource_id);
