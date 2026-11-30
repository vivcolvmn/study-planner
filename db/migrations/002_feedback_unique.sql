-- One feedback entry per learner per target, so a rating can be changed later.
CREATE UNIQUE INDEX feedback_user_generation_uq ON feedback (user_id, generation_id) WHERE generation_id IS NOT NULL;
CREATE UNIQUE INDEX feedback_user_suggestion_uq ON feedback (user_id, suggestion_id) WHERE suggestion_id IS NOT NULL;
CREATE UNIQUE INDEX feedback_user_question_uq   ON feedback (user_id, question_id)   WHERE question_id   IS NOT NULL;
