import { pool } from '../config/db.js';
import { buildSet, OWNED_SUBJECT_IDS } from './sql.js';

const COLUMNS = `r.id, r.subject_id AS "subjectId", s.plan_id AS "planId",
  r.outcome_id AS "outcomeId", r.type, r.title, r.url, r.notes,
  r.estimated_minutes AS "estimatedMinutes", r.created_at AS "createdAt"`;

const FROM_OWNED = `FROM resources r
  JOIN subjects s ON s.id = r.subject_id
  JOIN plans p ON p.id = s.plan_id`;

const UPDATABLE = {
  type: 'type',
  title: 'title',
  url: 'url',
  notes: 'notes',
  estimatedMinutes: 'estimated_minutes',
  outcomeId: 'outcome_id',
};

export class ResourceRepository {
  constructor(db) {
    this.db = db;
  }

  async listByPlan(userId, planId, { type, subjectId } = {}) {
    const params = [planId, userId];
    const where = ['s.plan_id = $1', 'p.user_id = $2'];
    for (const [column, value] of [['r.type', type], ['r.subject_id', subjectId]]) {
      if (value !== undefined) {
        params.push(value);
        where.push(`${column} = $${params.length}`);
      }
    }
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE ${where.join(' AND ')}
       ORDER BY r.created_at, r.id`,
      params,
    );
    return rows;
  }

  async findOwned(userId, id) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE r.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  async create(userId, subjectId, data) {
    const { type, title, url, notes, estimatedMinutes, outcomeId } = data;
    const { rows } = await this.db.query(
      `INSERT INTO resources (subject_id, outcome_id, type, title, url, notes, estimated_minutes)
       SELECT s.id, $3::bigint, $4::text, $5::text, $6::text, $7::text, $8::int
       FROM subjects s JOIN plans p ON p.id = s.plan_id
       WHERE s.id = $1 AND p.user_id = $2
       RETURNING id`,
      [
        subjectId, userId, outcomeId ?? null, type, title,
        url ?? null, notes ?? null, estimatedMinutes ?? null,
      ],
    );
    return rows[0] ? this.findOwned(userId, rows[0].id) : null;
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return this.findOwned(userId, id);
    const { rowCount } = await this.db.query(
      `UPDATE resources SET ${sets.join(', ')}
       WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
      [id, userId, ...values],
    );
    return rowCount ? this.findOwned(userId, id) : null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM resources WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const resourceRepository = new ResourceRepository(pool);