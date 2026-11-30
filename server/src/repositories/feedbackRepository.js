import { pool } from '../config/db.js';

// Column names come from this fixed map, never from user input.
const TARGETS = {
  generation: {
    column: 'generation_id',
    owned: `SELECT g.id FROM ai_generations g WHERE g.id = $1 AND g.user_id = $2`,
  },
  suggestion: {
    column: 'suggestion_id',
    owned: `SELECT s.id FROM suggestions s JOIN plans p ON p.id = s.plan_id
            WHERE s.id = $1 AND p.user_id = $2`,
  },
  question: {
    column: 'question_id',
    owned: `SELECT q.id FROM practice_questions q
            JOIN subjects s ON s.id = q.subject_id JOIN plans p ON p.id = s.plan_id
            WHERE q.id = $1 AND p.user_id = $2`,
  },
};

const JOINS = `FROM feedback f
  LEFT JOIN ai_generations g ON g.id = f.generation_id
  LEFT JOIN practice_questions q ON q.id = f.question_id
  LEFT JOIN subjects qs ON qs.id = q.subject_id
  LEFT JOIN suggestions sg ON sg.id = f.suggestion_id`;
const IN_PLAN = `(g.plan_id = $2 OR qs.plan_id = $2 OR sg.plan_id = $2)`;

export class FeedbackRepository {
  constructor(db) {
    this.db = db;
  }

  // Saves (or replaces) the learner's feedback on one item. Null if the item is not theirs.
  async upsert(userId, type, targetId, { rating, correction }) {
    const target = TARGETS[type];
    const owned = await this.db.query(target.owned, [targetId, userId]);
    if (!owned.rowCount) return null;
    const { rows } = await this.db.query(
      `INSERT INTO feedback (user_id, ${target.column}, rating, correction)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, ${target.column}) WHERE ${target.column} IS NOT NULL
       DO UPDATE SET rating = EXCLUDED.rating, correction = EXCLUDED.correction, created_at = now()
       RETURNING id, rating, correction, created_at AS "createdAt"`,
      [userId, targetId, rating ?? null, correction ?? null],
    );
    return { type, targetId, ...rows[0] };
  }

  async listByPlan(userId, planId) {
    const { rows } = await this.db.query(
      `SELECT f.id, f.rating, f.correction, f.created_at AS "createdAt",
              f.generation_id AS "generationId", f.suggestion_id AS "suggestionId",
              f.question_id AS "questionId"
       ${JOINS}
       WHERE f.user_id = $1 AND ${IN_PLAN}
       ORDER BY f.created_at DESC, f.id DESC`,
      [userId, planId],
    );
    return rows;
  }

  // The learner's most recent corrections for a plan. They go into later AI prompts as data.
  async recentCorrections(userId, planId, limit = 5) {
    const { rows } = await this.db.query(
      `SELECT f.correction,
              CASE WHEN f.generation_id IS NOT NULL THEN g.kind || ' proposal'
                   WHEN f.question_id IS NOT NULL THEN 'practice question'
                   ELSE 'suggestion' END AS about,
              left(q.question, 120) AS "questionExcerpt"
       ${JOINS}
       WHERE f.user_id = $1 AND f.correction IS NOT NULL AND ${IN_PLAN}
       ORDER BY f.created_at DESC, f.id DESC
       LIMIT $3`,
      [userId, planId, limit],
    );
    return rows.map((r) => ({
      about: r.about,
      ...(r.questionExcerpt ? { question: r.questionExcerpt } : {}),
      correction: r.correction.slice(0, 300),
    }));
  }
}

export const feedbackRepository = new FeedbackRepository(pool);