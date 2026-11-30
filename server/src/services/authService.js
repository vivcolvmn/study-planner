import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errors.js';
import { userRepository } from '../repositories/userRepository.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so response time doesn't reveal
// whether an account exists.
const DUMMY_HASH = await bcrypt.hash('not-a-real-password', BCRYPT_ROUNDS);

export class AuthService {
  constructor(users) {
    this.users = users;
  }

  async register({ email, password, displayName }) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      return await this.users.create({ email, passwordHash, displayName });
    } catch (err) {
      if (err.code === '23505') {
        throw new AppError(409, 'An account with that email already exists.');
      }
      throw err;
    }
  }

  async login({ email, password }) {
    const row = await this.users.findByEmail(email);
    const matches = await bcrypt.compare(password, row?.passwordHash ?? DUMMY_HASH);
    if (!row || !matches) {
      throw new AppError(401, 'Invalid email or password.');
    }
    const { passwordHash, ...user } = row; // eslint-disable-line no-unused-vars
    return user;
  }

  getUser(id) {
    return this.users.findById(id);
  }

  issueToken(user) {
    return jwt.sign({ sub: String(user.id) }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });
  }

  verifyToken(token) {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  }
}

export const authService = new AuthService(userRepository);