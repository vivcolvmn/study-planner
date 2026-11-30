import { pool, withTransaction } from '../config/db.js';

const SUMMARY_COLUMNS = `g.id, g.plan_id AS "planId", g.kind, g.provider, g.model, g.status,
  g.review_status AS "reviewStatus", g.error_message AS "errorMessage",
  g.duration_ms AS "durationMs", g.created_at AS "createdAt", g.reviewed_at AS "reviewedAt",
  (SELECT json_build_object('rating', f.rating, 'correction', f.correction)
   FROM feedback f WHERE f.generation_id = g.id AND f.user_id = g.user_id) AS "myFeedback"`;
const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, g.assumptions, g.inputs, g.output`;

const json = (value) => (value === null || value === undefined ? null : JSON.stringify(value));

export class GenerationRepository {
  constructor(db) {
    this.db = db;
  }

  async listByPlan(userId, planId, { kind = 'plan', limit = 20 } = {}) {
    const { rows } = await this.db.query(
      `SELECT ${SUMMARY_COLUMNS}, g.output -> 'summary' AS summary
       FROM ai_generations g
       WHERE g.plan_id = $1 AND g.user_id = $2 AND g.kind = $3
       ORDER BY g.created_at DESC, g.id DESC
       LIMIT $4`,
      [planId, userId, kind, limit],
    );
    return rows;
  }

  async findOwned(userId, id, db = this.db) {
    const { rows } = await db.query(
      `SELECT ${DETAIL_COLUMNS} FROM ai_generations g WHERE g.id = $1 AND g.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  // A new pending proposal supersedes any older pending one of the same kind.
  create(userId, planId, g) {
    return withTransaction(async (db) => {
      if (g.reviewStatus === 'pending') {
        await db.query(
          `UPDATE ai_generations SET review_status = 'superseded', reviewed_at = now()
           WHERE plan_id = $1 AND user_id = $2 AND kind = $3 AND review_status = 'pending'`,
          [planId, userId, g.kind],
        );
      }
      const { rows } = await db.query(
        `INSERT INTO ai_generations
           (plan_id, user_id, kind, provider, model, inputs, assumptions, output,
            status, error_message, review_status, duration_ms)
         SELECT p.id, p.user_id, $3::text, $4::text, $5::text, $6::jsonb, $7::jsonb, $8::jsonb,
                $9::text, $10::text, $11::text, $12::int
         FROM plans p WHERE p.id = $1 AND p.user_id = $2
         RETURNING id`,
        [
          planId, userId, g.kind, g.provider, g.model, json(g.inputs), json(g.assumptions ?? []),
          json(g.output), g.status, g.errorMessage ?? null, g.reviewStatus, g.durationMs ?? null,
        ],
      );
      return rows[0] ? this.findOwned(userId, rows[0].id, db) : null;
    });
  }

  async markRejected(userId, id) {
    const { rowCount } = await this.db.query(
      `UPDATE ai_generations SET review_status = 'rejected', reviewed_at = now()
       WHERE id = $1 AND user_id = $2 AND review_status = 'pending'`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const generationRepository = new GenerationRepository(pool);