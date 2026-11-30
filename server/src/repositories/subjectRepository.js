import { pool } from '../config/db.js';
import { buildSet } from './sql.js';

const COLUMNS = `id, plan_id AS "planId", name, description, color, created_at AS "createdAt"`;
const UPDATABLE = { name: 'name', description: 'description', color: 'color' };
const OWNED_PLANS = `(SELECT id FROM plans WHERE user_id = $2)`;

export class SubjectRepository {
  constructor(db) {
    this.db = db;
  }

  // Subjects for a plan, each with its outcomes nested.
  async listByPlan(userId, planId) {
    const { rows } = await this.db.query(
      `SELECT s.id, s.plan_id AS "planId", s.name, s.description, s.color,
              s.created_at AS "createdAt",
              COALESCE((
                SELECT json_agg(json_build_object(
                         'id', o.id, 'subjectId', o.subject_id,
                         'description', o.description, 'priority', o.priority,
                         'targetDate', o.target_date, 'createdAt', o.created_at)
                       ORDER BY o.priority, o.target_date NULLS LAST, o.id)
                FROM outcomes o WHERE o.subject_id = s.id
              ), '[]'::json) AS outcomes
       FROM subjects s
       JOIN plans p ON p.id = s.plan_id
       WHERE s.plan_id = $1 AND p.user_id = $2
       ORDER BY s.created_at, s.id`,
      [planId, userId],
    );
    return rows;
  }

  async create(userId, planId, { name, description, color }) {
    const { rows } = await this.db.query(
      `INSERT INTO subjects (plan_id, name, description, color)
       SELECT id, $3::text, $4::text, $5::text FROM plans
       WHERE id = $1 AND user_id = $2
       RETURNING ${COLUMNS}`,
      [planId, userId, name, description ?? null, color ?? null],
    );
    return rows[0] ?? null;
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return null;
    const { rows } = await this.db.query(
      `UPDATE subjects SET ${sets.join(', ')}
       WHERE id = $1 AND plan_id IN ${OWNED_PLANS}
       RETURNING ${COLUMNS}`,
      [id, userId, ...values],
    );
    return rows[0] ?? null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM subjects WHERE id = $1 AND plan_id IN ${OWNED_PLANS}`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const subjectRepository = new SubjectRepository(pool);