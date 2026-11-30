import { pool, withTransaction } from '../config/db.js';
import { buildSet, OWNED_SUBJECT_IDS } from './sql.js';

const COLUMNS = `q.id, q.subject_id AS "subjectId", s.plan_id AS "planId",
  q.outcome_id AS "outcomeId", q.generation_id AS "generationId",
  q.question, q.answer, q.source, q.review_status AS "reviewStatus",
  q.created_at AS "createdAt", q.updated_at AS "updatedAt",
  (SELECT json_build_object('rating', f.rating, 'correction', f.correction)
   FROM feedback f WHERE f.question_id = q.id AND f.user_id = p.user_id) AS "myFeedback"`;

const FROM_OWNED = `FROM practice_questions q
  JOIN subjects s ON s.id = q.subject_id
  JOIN plans p ON p.id = s.plan_id`;

const UPDATABLE = {
  question: 'question',
  answer: 'answer',
  outcomeId: 'outcome_id',
  reviewStatus: 'review_status',
};

export class QuestionRepository {
  constructor(db) {
    this.db = db;
  }

  async listByPlan(userId, planId, { subjectId, outcomeId, reviewStatus } = {}) {
    const params = [planId, userId];
    const where = ['s.plan_id = $1', 'p.user_id = $2'];
    const filters = [['q.subject_id', subjectId], ['q.outcome_id', outcomeId], ['q.review_status', reviewStatus]];
    for (const [column, value] of filters) {
      if (value !== undefined) {
        params.push(value);
        where.push(`${column} = $${params.length}`);
      }
    }
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE ${where.join(' AND ')}
       ORDER BY q.created_at DESC, q.id DESC`,
      params,
    );
    return rows;
  }

  async findOwned(userId, id) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE q.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  // Existing question texts for a subject, newest first, so the AI can avoid repeating them.
  async recentTexts(userId, subjectId, limit = 50) {
    const { rows } = await this.db.query(
      `SELECT q.question ${FROM_OWNED}
       WHERE q.subject_id = $1 AND p.user_id = $2
       ORDER BY q.id DESC LIMIT $3`,
      [subjectId, userId, limit],
    );
    return rows.map((r) => r.question);
  }

  // All-or-nothing. Returns null if the subject is not the learner's.
  createMany(userId, subjectId, items) {
    return withTransaction(async (db) => {
      const ids = [];
      for (const q of items) {
        const { rows } = await db.query(
          `INSERT INTO practice_questions
             (subject_id, outcome_id, generation_id, question, answer, source, review_status)
           SELECT s.id, $3::bigint, $4::bigint, $5::text, $6::text, $7::text, $8::text
           FROM subjects s JOIN plans p ON p.id = s.plan_id
           WHERE s.id = $1 AND p.user_id = $2
           RETURNING id`,
          [subjectId, userId, q.outcomeId ?? null, q.generationId ?? null, q.question, q.answer ?? null, q.source, q.reviewStatus],
        );
        if (!rows[0]) return null;
        ids.push(rows[0].id);
      }
      const { rows } = await db.query(
        `SELECT ${COLUMNS} ${FROM_OWNED}
         WHERE q.id = ANY($1::bigint[]) AND p.user_id = $2
         ORDER BY q.id`,
        [ids, userId],
      );
      return rows;
    });
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return this.findOwned(userId, id);
    const { rowCount } = await this.db.query(
      `UPDATE practice_questions SET ${sets.join(', ')}
       WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
      [id, userId, ...values],
    );
    return rowCount ? this.findOwned(userId, id) : null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM practice_questions WHERE id = $1 AND subject_id IN ${OWNED_SUBJECT_IDS}`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const questionRepository = new QuestionRepository(pool);