import dotenv from 'dotenv';

dotenv.config({ quiet: true });

for (const key of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

export const env = Object.freeze({
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  cookieSameSite: process.env.COOKIE_SAMESITE ?? 'lax',
  serveClient: process.env.SERVE_CLIENT === 'true',
  registrationOpen: process.env.REGISTRATION_OPEN !== 'false',
  aiProvider: (process.env.AI_PROVIDER ?? 'gemini').toLowerCase(),
  aiFakeMode: process.env.AI_FAKE_MODE ?? 'normal',
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 60000),
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash',
});