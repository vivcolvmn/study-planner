import { pool } from '../config/db.js';

export class ScopeRepository {
  constructor(db) {
    this.db = db;
  }

  async countTasksInPlan(taskIds, planId) {
    const { rows } = await this.db.query(
      `SELECT count(*)::int AS n
       FROM tasks t JOIN subjects s ON s.id = t.subject_id
       WHERE t.id = ANY($1::bigint[]) AND s.plan_id = $2`,
      [taskIds, planId],
    );
    return rows[0].n;
  }

  async subject(userId, subjectId) {
    const { rows } = await this.db.query(
      `SELECT s.id, s.plan_id AS "planId" FROM subjects s
       JOIN plans p ON p.id = s.plan_id
       WHERE s.id = $1 AND p.user_id = $2`,
      [subjectId, userId],
    );
    return rows[0] ?? null;
  }

  async outcomeInSubject(outcomeId, subjectId) {
    const { rowCount } = await this.db.query(
      `SELECT 1 FROM outcomes WHERE id = $1 AND subject_id = $2`,
      [outcomeId, subjectId],
    );
    return rowCount > 0;
  }

  async topLevelTaskInSubject(taskId, subjectId) {
    const { rowCount } = await this.db.query(
      `SELECT 1 FROM tasks WHERE id = $1 AND subject_id = $2 AND parent_task_id IS NULL`,
      [taskId, subjectId],
    );
    return rowCount > 0;
  }

  async hasSubtasks(taskId) {
    const { rowCount } = await this.db.query(
      `SELECT 1 FROM tasks WHERE parent_task_id = $1 LIMIT 1`,
      [taskId],
    );
    return rowCount > 0;
  }

  async countResourcesInPlan(resourceIds, planId) {
    const { rows } = await this.db.query(
      `SELECT count(*)::int AS n
       FROM resources r JOIN subjects s ON s.id = r.subject_id
       WHERE r.id = ANY($1::bigint[]) AND s.plan_id = $2`,
      [resourceIds, planId],
    );
    return rows[0].n;
  }
}

export const scopeRepository = new ScopeRepository(pool);