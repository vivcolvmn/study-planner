import { pool, withTransaction } from '../config/db.js';
import { DomainError } from '../domain/errors.js';

const COLUMNS = `ss.id, ss.plan_id AS "planId", ss.session_date AS "date",
  to_char(ss.start_time, 'HH24:MI') AS "startTime",
  ss.duration_minutes AS "durationMinutes", ss.status, ss.source, ss.locked, ss.notes,
  ss.generation_id AS "generationId",
  ss.created_at AS "createdAt", ss.updated_at AS "updatedAt",
  COALESCE((SELECT json_agg(st.task_id ORDER BY st.task_id)
            FROM session_tasks st WHERE st.session_id = ss.id), '[]'::json) AS "taskIds",
  COALESCE((SELECT json_agg(sr.resource_id ORDER BY sr.resource_id)
            FROM session_resources sr WHERE sr.session_id = ss.id), '[]'::json) AS "resourceIds"`;

const FROM_OWNED = `FROM study_sessions ss JOIN plans p ON p.id = ss.plan_id`;

export class SessionRepository {
  constructor(db) {
    this.db = db;
  }

  async listByPlan(userId, planId, { from, to, status } = {}) {
    const params = [planId, userId];
    const where = ['ss.plan_id = $1', 'p.user_id = $2'];
    if (from) { params.push(from); where.push(`ss.session_date >= $${params.length}::date`); }
    if (to) { params.push(to); where.push(`ss.session_date <= $${params.length}::date`); }
    if (status) { params.push(status); where.push(`ss.status = $${params.length}`); }
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE ${where.join(' AND ')}
       ORDER BY ss.session_date, ss.start_time, ss.id`,
      params,
    );
    return rows;
  }

  async findOwned(userId, id, db = this.db) {
    const { rows } = await db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE ss.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  async #setTasks(db, sessionId, taskIds) {
    await db.query(`DELETE FROM session_tasks WHERE session_id = $1`, [sessionId]);
    if (taskIds.length) {
      await db.query(
        `INSERT INTO session_tasks (session_id, task_id)
         SELECT $1::bigint, unnest($2::bigint[])`,
        [sessionId, taskIds],
      );
    }
  }

  async #setResources(db, sessionId, resourceIds) {
    await db.query(`DELETE FROM session_resources WHERE session_id = $1`, [sessionId]);
    if (resourceIds.length) {
      await db.query(
        `INSERT INTO session_resources (session_id, resource_id)
         SELECT $1::bigint, unnest($2::bigint[])`,
        [sessionId, resourceIds],
      );
    }
  }

  create(userId, planId, s, taskIds) {
    return withTransaction(async (db) => {
      const { rows } = await db.query(
        `INSERT INTO study_sessions
           (plan_id, session_date, start_time, duration_minutes, status, source, locked, notes)
         SELECT id, $3::date, $4::time, $5::int, $6::text, $7::text, $8::boolean, $9::text
         FROM plans WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [planId, userId, s.date, s.startTime, s.durationMinutes, s.status, s.source, s.locked, s.notes],
      );
      if (!rows[0]) return null;
      await this.#setTasks(db, rows[0].id, taskIds);
      return this.findOwned(userId, rows[0].id, db);
    });
  }

  // Writes the full merged state; `taskIds` replaces the links only when provided.
  update(userId, id, s, taskIds) {
    return withTransaction(async (db) => {
      const { rowCount } = await db.query(
        `UPDATE study_sessions
         SET session_date = $3::date, start_time = $4::time, duration_minutes = $5::int,
             status = $6::text, locked = $7::boolean, notes = $8::text
         WHERE id = $1 AND plan_id IN (SELECT id FROM plans WHERE user_id = $2)`,
        [id, userId, s.date, s.startTime, s.durationMinutes, s.status, s.locked, s.notes],
      );
      if (!rowCount) return null;
      if (taskIds) await this.#setTasks(db, id, taskIds);
      return this.findOwned(userId, id, db);
    });
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM study_sessions
       WHERE id = $1 AND plan_id IN (SELECT id FROM plans WHERE user_id = $2)`,
      [id, userId],
    );
    return rowCount > 0;
  }

  // Swaps the replaceable sessions for a new set in one transaction. The delete
  // condition is the SQL form of "not kept" in StudySession.isKept(): keep the two in sync.
  // Each proposed item: { date, startTime, durationMinutes, taskIds, resourceIds?, source?, notes? }.
  // With a generationId, the AI proposal is marked accepted in the same transaction.
  replaceUnkept(userId, planId, today, proposed, { generationId = null } = {}) {
    return withTransaction(async (db) => {
      // Locking the plan row makes two simultaneous changes queue up.
      const owned = await db.query(
        `SELECT 1 FROM plans WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [planId, userId],
      );
      if (!owned.rowCount) return null;

      if (generationId) {
        const marked = await db.query(
          `UPDATE ai_generations SET review_status = 'accepted', reviewed_at = now()
           WHERE id = $1 AND plan_id = $2 AND review_status = 'pending'`,
          [generationId, planId],
        );
        if (!marked.rowCount) {
          throw new DomainError('This proposal was already reviewed.', 'ALREADY_REVIEWED');
        }
      }

      const removed = await db.query(
        `DELETE FROM study_sessions
         WHERE plan_id = $1 AND locked = false AND source <> 'manual'
           AND status = 'not_started' AND session_date >= $2::date`,
        [planId, today],
      );
      for (const s of proposed) {
        const { rows } = await db.query(
          `INSERT INTO study_sessions
             (plan_id, generation_id, session_date, start_time, duration_minutes,
              status, source, locked, notes)
           VALUES ($1, $2, $3::date, $4::time, $5::int, 'not_started', $6, false, $7)
           RETURNING id`,
          [planId, generationId, s.date, s.startTime, s.durationMinutes, s.source ?? 'scheduler', s.notes ?? null],
        );
        await this.#setTasks(db, rows[0].id, s.taskIds);
        await this.#setResources(db, rows[0].id, s.resourceIds ?? []);
      }
      return { removedCount: removed.rowCount, createdCount: proposed.length };
    });
  }
}

export const sessionRepository = new SessionRepository(pool);