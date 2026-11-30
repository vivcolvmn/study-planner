import { pool } from '../config/db.js';
import { buildSet } from './sql.js';

const COLUMNS = `id, subject_id AS "subjectId", description, priority,
  target_date AS "targetDate", created_at AS "createdAt"`;
const UPDATABLE = { description: 'description', priority: 'priority', targetDate: 'target_date' };
const OWNED_SUBJECTS = `(SELECT s.id FROM subjects s
  JOIN plans p ON p.id = s.plan_id WHERE p.user_id = $2)`;

export class OutcomeRepository {
  constructor(db) {
    this.db = db;
  }

  async create(userId, subjectId, { description, priority, targetDate }) {
    const { rows } = await this.db.query(
      `INSERT INTO outcomes (subject_id, description, priority, target_date)
       SELECT s.id, $3::text, $4::smallint, $5::date
       FROM subjects s JOIN plans p ON p.id = s.plan_id
       WHERE s.id = $1 AND p.user_id = $2
       RETURNING ${COLUMNS}`,
      [subjectId, userId, description, priority, targetDate ?? null],
    );
    return rows[0] ?? null;
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return null;
    const { rows } = await this.db.query(
      `UPDATE outcomes SET ${sets.join(', ')}
       WHERE id = $1 AND subject_id IN ${OWNED_SUBJECTS}
       RETURNING ${COLUMNS}`,
      [id, userId, ...values],
    );
    return rows[0] ?? null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM outcomes WHERE id = $1 AND subject_id IN ${OWNED_SUBJECTS}`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const outcomeRepository = new OutcomeRepository(pool);