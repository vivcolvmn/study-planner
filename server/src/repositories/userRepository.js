import { pool } from '../config/db.js';

const PUBLIC_COLUMNS = `id, email, display_name AS "displayName", created_at AS "createdAt"`;

export class UserRepository {
  constructor(db) {
    this.db = db;
  }

  async create({ email, passwordHash, displayName }) {
    const { rows } = await this.db.query(
      `INSERT INTO users (email, password_hash, display_name)
       VALUES ($1, $2, $3)
       RETURNING ${PUBLIC_COLUMNS}`,
      [email, passwordHash, displayName],
    );
    return rows[0];
  }

  async findByEmail(email) {
    const { rows } = await this.db.query(
      `SELECT ${PUBLIC_COLUMNS}, password_hash AS "passwordHash"
       FROM users WHERE lower(email) = lower($1)`,
      [email],
    );
    return rows[0] ?? null;
  }

  async findById(id) {
    const { rows } = await this.db.query(
      `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }
}

export const userRepository = new UserRepository(pool);