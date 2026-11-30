import { pool, withTransaction } from '../config/db.js';
import { buildSet, OWNED_SUBJECT_IDS } from './sql.js';

const COLUMNS = `t.id, t.subject_id AS "subjectId", s.plan_id AS "planId",
  t.outcome_id AS "outcomeId", t.parent_task_id AS "parentTaskId",
  t.title, t.notes, t.estimated_minutes AS "estimatedMinutes", t.deadline, t.status,
  t.created_at AS "createdAt", t.updated_at AS "updatedAt",
  COALESCE((SELECT json_agg(tr.resource_id ORDER BY tr.resource_id)
            FROM task_resources tr WHERE tr.task_id = t.id), '[]'::json) AS "resourceIds"`;

const FROM_OWNED = `FROM tasks t
  JOIN subjects s ON s.id = t.subject_id
  JOIN plans p ON p.id = s.plan_id`;

const UPDATABLE = {
  title: 'title',
  notes: 'notes',
  estimatedMinutes: 'estimated_minutes',
  deadline: 'deadline',
  status: 'status',
  outcomeId: 'outcome_id',
  parentTaskId: 'parent_task_id',
};

export class TaskRepository {
  constructor(db) {
    this.db = db;
  }

  async listSubtasks(userId, parentId) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE t.parent_task_id = $1 AND p.user_id = $2`,
      [parentId, userId],
    );
    return rows;
  }

  async listByPlan(userId, planId, { status, subjectId, outcomeId } = {}) {
    const params = [planId, userId];
    const where = ['s.plan_id = $1', 'p.user_id = $2'];
    const filters = [
      ['t.status', status],
      ['t.subject_id', subjectId],
      ['t.outcome_id', outcomeId],
    ];
    for (const [column, value] of filters) {
      if (value !== undefined) {
        params.push(value);
        where.push(`${column} = $${params.length}`);
      }
    }
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE ${where.join(' AND ')}
       ORDER BY t.deadline NULLS LAST, t.id`,
      params,
    );
    return rows;
  }

  async findOwned(userId, id, db = this.db) {
    const { rows } = await db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE t.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  async #setResources(db, taskId, resourceIds) {
    await db.query(`DELETE FROM task_resources WHERE task_id = $1`, [taskId]);
    if (resourceIds.length) {
      await db.query(
        `INSERT INTO task_resources (task_id, resource_id)
         SELECT $1::bigint, unnest($2::bigint[])`,
        [taskId, resourceIds],
      );
    }
  }

  create(userId, subjectId, data, resourceIds) {
    const { title, notes, estimatedMinutes, deadline, status, outcomeId, parentTaskId } = data;
    return withTransaction(async (db) => {
      const { rows } = await db.query(
        `INSERT INTO tasks (subject_id, outcome_id, parent_task_id, title, notes,
                            estimated_minutes, deadline, status)
         SELECT s.id, $3::bigint, $4::bigint, $5::text, $6::text, $7::int, $8::date, $9::text
         FROM subjects s JOIN plans p ON p.id = s.plan_id
         WHERE s.id = $1 AND p.user_id = $2
         RETURNING id`,
        [
          subjectId, userId, outcomeId ?? null, parentTaskId ?? null, title,
          notes ?? null, estimatedMinutes, deadline ?? null, status,
        ],
      );
      if (!rows[0]) return null;
      await this.#setResources(db, rows[0].id, resourceIds);
      return this.findOwned(userId, rows[0].id, db);
    });
  }

  update(userId, id, patch) {
    const { resourceIds, ...fields } = patch;
    return withTransaction(async (db) => {
      const { sets, values } = buildSet(fields, UPDATABLE, 3);
      if (sets.length) {
        const { rowCount } = await db.query(
          `UPDATE tasks SET ${sets.join(', ')}
           WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
          [id, userId, ...values],
        );
        if (!rowCount) return null;
      } else if (!(await this.findOwned(userId, id, db))) {
        return null;
      }
      if (resourceIds) await this.#setResources(db, id, resourceIds);
      return this.findOwned(userId, id, db);
    });
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM tasks WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const taskRepository = new TaskRepository(pool);