import { pool } from '../config/db.js';
import { buildSet } from './sql.js';

// to_char keeps times as 'HH:MM' strings, matching what the API accepts.
const COLUMNS = `a.id, a.plan_id AS "planId", a.kind, a.weekday, a.on_date AS "onDate",
  to_char(a.start_time, 'HH24:MI') AS "startTime",
  to_char(a.end_time, 'HH24:MI') AS "endTime", a.available`;

const FROM_OWNED = `FROM availability a JOIN plans p ON p.id = a.plan_id`;

const UPDATABLE = {
  weekday: 'weekday',
  onDate: 'on_date',
  startTime: 'start_time',
  endTime: 'end_time',
  available: 'available',
};

export class AvailabilityRepository {
  constructor(db) {
    this.db = db;
  }

  async listByPlan(userId, planId) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED}
       WHERE a.plan_id = $1 AND p.user_id = $2
       ORDER BY a.kind DESC, a.weekday, a.on_date, a.start_time`,
      [planId, userId],
    );
    return rows;
  }

  async findOwned(userId, id) {
    const { rows } = await this.db.query(
      `SELECT ${COLUMNS} ${FROM_OWNED} WHERE a.id = $1 AND p.user_id = $2`,
      [id, userId],
    );
    return rows[0] ?? null;
  }

  // True if another window of the same kind, day and type overlaps these times.
  async hasOverlap({ planId, kind, weekday, onDate, available, startTime, endTime, excludeId }) {
    const { rowCount } = await this.db.query(
      `SELECT 1 FROM availability
       WHERE plan_id = $1 AND kind = $2
         AND weekday IS NOT DISTINCT FROM $3::smallint
         AND on_date IS NOT DISTINCT FROM $4::date
         AND available = $5
         AND ($6::bigint IS NULL OR id <> $6::bigint)
         AND start_time < $8::time AND end_time > $7::time`,
      [planId, kind, weekday ?? null, onDate ?? null, available, excludeId ?? null, startTime, endTime],
    );
    return rowCount > 0;
  }

  async create(userId, planId, entry) {
    const { kind, weekday, onDate, startTime, endTime, available } = entry;
    const { rows } = await this.db.query(
      `INSERT INTO availability (plan_id, kind, weekday, on_date, start_time, end_time, available)
       SELECT id, $3::text, $4::smallint, $5::date, $6::time, $7::time, $8::boolean
       FROM plans WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [planId, userId, kind, weekday ?? null, onDate ?? null, startTime, endTime, available],
    );
    return rows[0] ? this.findOwned(userId, rows[0].id) : null;
  }

  async update(userId, id, patch) {
    const { sets, values } = buildSet(patch, UPDATABLE, 3);
    if (!sets.length) return this.findOwned(userId, id);
    const { rowCount } = await this.db.query(
      `UPDATE availability SET ${sets.join(', ')}
       WHERE id = $1 AND plan_id IN (SELECT id FROM plans WHERE user_id = $2)`,
      [id, userId, ...values],
    );
    return rowCount ? this.findOwned(userId, id) : null;
  }

  async remove(userId, id) {
    const { rowCount } = await this.db.query(
      `DELETE FROM availability
       WHERE id = $1 AND plan_id IN (SELECT id FROM plans WHERE user_id = $2)`,
      [id, userId],
    );
    return rowCount > 0;
  }
}

export const availabilityRepository = new AvailabilityRepository(pool);