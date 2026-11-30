import { pool } from '../config/db.js';

export class PlanningRepository {
  constructor(db) {
    this.db = db;
  }

  // Every task in the plan with what the Scheduler and AI need. A subtask with no
  // deadline or outcome of its own inherits its parent's.
  async tasksForPlan(userId, planId) {
    const { rows } = await this.db.query(
      `SELECT t.id, t.subject_id AS "subjectId",
              COALESCE(t.outcome_id, pt.outcome_id) AS "outcomeId",
              t.parent_task_id AS "parentTaskId", t.title,
              t.estimated_minutes AS "estimatedMinutes", t.deadline, t.status,
              COALESCE(o.priority, 2) AS priority,
              COALESCE(pt.deadline, o.target_date) AS "fallbackDeadline",
              COALESCE((SELECT json_agg(tr.resource_id ORDER BY tr.resource_id)
                        FROM task_resources tr WHERE tr.task_id = t.id), '[]'::json) AS "resourceIds"
       FROM tasks t
       JOIN subjects s ON s.id = t.subject_id
       JOIN plans p ON p.id = s.plan_id
       LEFT JOIN tasks pt ON pt.id = t.parent_task_id
       LEFT JOIN outcomes o ON o.id = COALESCE(t.outcome_id, pt.outcome_id)
       WHERE s.plan_id = $1 AND p.user_id = $2
       ORDER BY t.id`,
      [planId, userId],
    );
    return rows;
  }
}

export const planningRepository = new PlanningRepository(pool);