import { pool } from '../config/db.js';
import { buildSet } from './sql.js';

const COLUMNS = `id, title, description, start_date AS "startDate", end_date AS "endDate",
  status, created_at AS "createdAt", updated_at AS "updatedAt"`;

const UPDATABLE = {
  title: 'title',
  description: 'description',
  startDate: 'start_date',
  endDate: 'end_date',
  status: 'status',
};

export class PlanRepository {
  constructor(db) {
    this.db = db;
  }

  async listByUser(userId) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS},
              (SELECT count(*)::int FROM subjects s WHERE s.plan_id = plans.id) AS "subjectCount"
       FROM plans WHERE user_id = $1
       ORDER BY updated_at DESC, id DESC`,
      [userId],
    );
    return rows;
  }

  async findById(userId, id) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} FROM plans WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  async create(userId, { title, description, startDate, endDate, status }) {
    const { rows } = await this.db.query(
      `INSERT INTO plans (user_id, title, description, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${COLUMNS}`,
      [userId, title, description ?? null, startDate, endDate, status],
    );
    return rows[0];
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return this.findById(userId, id);
    const { rows } = await this.db.query(
      `UPDATE plans SET ${sets.join(', ')}
       WHERE id = $1 AND user_id = $2
       RETURNING ${COLUMNS}`,
      [id, userId, ...values],
    );
    return rows[0] ?? null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM plans WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const planRepository = new PlanRepository(pool);