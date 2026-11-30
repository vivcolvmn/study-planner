import { pool, withTransaction } from '../config/db.js';
import { DomainError } from '../domain/errors.js';

const COLUMNS = `sg.id, sg.plan_id AS "planId", sg.generation_id AS "generationId", sg.kind,
  sg.title, sg.rationale, sg.payload, sg.status,
  sg.created_at AS "createdAt", sg.resolved_at AS "resolvedAt",
  (SELECT json_build_object('rating', f.rating, 'correction', f.correction)
   FROM feedback f WHERE f.suggestion_id = sg.id AND f.user_id = p.user_id) AS "myFeedback"`;

const FROM_OWNED = `FROM suggestions sg JOIN plans p ON p.id = sg.plan_id`;
const json = (value) => (value === null || value === undefined ? null : JSON.stringify(value));

export class SuggestionRepository {
  constructor(db) {
    this.db = db;
  }

  // Pending suggestions first, then newest.
  async listByPlan(userId, planId, { status, kind } = {}) {
    const params = [planId, userId];
    const where = ['sg.plan_id = $1', 'p.user_id = $2'];
    for (const [column, value] of [['sg.status', status], ['sg.kind', kind]]) {
      if (value !== undefined) {
        params.push(value);
        where.push(`${column} = $${params.length}`);
      }
    }
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE ${where.join(' AND ')}
       ORDER BY (sg.status = 'pending') DESC, sg.created_at DESC, sg.id DESC`,
      params,
    );
    return rows;
  }

  async findOwned(userId, id, db = this.db) {
    const { rows } = await db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE sg.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  // Every earlier suggestion (any status), used to avoid repeating ideas.
  async listForDedupe(userId, planId, limit = 100) {
    const { rows } = await this.db.query(
      `SELECT sg.kind, sg.title, sg.payload, sg.status ${FROM_OWNED}
       WHERE sg.plan_id = $1 AND p.user_id = $2
       ORDER BY sg.id DESC LIMIT $3`,
      [planId, userId, limit],
    );
    return rows;
  }

  // All-or-nothing. Returns null if the plan is not the learner's.
  createMany(userId, planId, generationId, items) {
    return withTransaction(async (db) => {
      const ids = [];
      for (const s of items) {
        const { rows } = await db.query(
          `INSERT INTO suggestions (plan_id, generation_id, kind, title, rationale, payload)
           SELECT p.id, $3::bigint, $4::text, $5::text, $6::text, $7::jsonb
           FROM plans p WHERE p.id = $1 AND p.user_id = $2
           RETURNING id`,
          [planId, userId, generationId, s.kind, s.title, s.rationale || null, json(s.payload)],
        );
        if (!rows[0]) return null;
        ids.push(rows[0].id);
      }
      const { rows } = await db.query(
        `SELECT ${COLUMNS} ${FROM_OWNED}
         WHERE sg.id = ANY($1::bigint[]) AND p.user_id = $2
         ORDER BY sg.id`,
        [ids, userId],
      );
      return rows;
    });
  }

  // Locks the suggestion, runs the effect inside the same transaction, then records the
  // outcome. If the effect throws, nothing changes and the suggestion stays pending.
  resolve(userId, id, { status, title, payload }, effect = null) {
    return withTransaction(async (db) => {
      const { rows } = await db.query(
        `SELECT sg.id, sg.plan_id AS "planId", sg.status
         ${FROM_OWNED}
         WHERE sg.id = $1 AND p.user_id = $2
         FOR UPDATE OF sg`,
        [id, userId],
      );
      if (!rows[0]) return null;
      if (rows[0].status !== 'pending') {
        throw new DomainError(`This suggestion was already ${rows[0].status}.`, 'ALREADY_RESOLVED');
      }
      if (effect) await effect(db);
      await db.query(
        `UPDATE suggestions
         SET status = $2, title = $3, payload = $4::jsonb, resolved_at = now()
         WHERE id = $1`,
        [id, status, title, json(payload)],
      );
      return this.findOwned(userId, id, db);
    });
  }

  // Effects. Each takes the transaction's client so it commits or rolls back with the resolve.
  async taskForBreakDown(db, userId, taskId) {
    const { rows } = await db.query(
      `SELECT t.id, t.subject_id AS "subjectId", s.plan_id AS "planId",
              t.parent_task_id AS "parentTaskId", t.status,
              t.estimated_minutes AS "estimatedMinutes",
              EXISTS (SELECT 1 FROM tasks c WHERE c.parent_task_id = t.id) AS "hasSubtasks"
       FROM tasks t
       JOIN subjects s ON s.id = t.subject_id
       JOIN plans p ON p.id = s.plan_id
       WHERE t.id = $1 AND p.user_id = $2`,
      [taskId, userId],
    );
    return rows[0] ?? null;
  }

  async createSubtasks(db, parent, subtasks) {
    const created = [];
    for (const sub of subtasks) {
      const { rows } = await db.query(
        `INSERT INTO tasks (subject_id, parent_task_id, title, estimated_minutes, status)
         VALUES ($1, $2, $3, $4, 'not_started')
         RETURNING id, title, estimated_minutes AS "estimatedMinutes"`,
        [parent.subjectId, parent.id, sub.title, sub.estimatedMinutes],
      );
      created.push(rows[0]);
    }
    return created;
  }

  async setOutcomePriority(db, userId, planId, outcomeId, priority) {
    const { rows } = await db.query(
      `UPDATE outcomes o SET priority = $4
       FROM subjects s JOIN plans p ON p.id = s.plan_id
       WHERE o.id = $1 AND s.id = o.subject_id AND p.user_id = $2 AND s.plan_id = $3
       RETURNING o.id, o.priority`,
      [outcomeId, userId, planId, priority],
    );
    return rows[0] ?? null;
  }
}

export const suggestionRepository = new SuggestionRepository(pool);