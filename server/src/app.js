import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { notFound, errorHandler } from './middleware/errors.js';
import authRoutes from './routes/authRoutes.js';
import planRoutes from './routes/planRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import outcomeRoutes from './routes/outcomeRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import availabilityRoutes from './routes/availabilityRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import questionRoutes from './routes/questionRoutes.js';
import suggestionRoutes from './routes/suggestionRoutes.js';

const app = express();

if (env.isProd) app.set('trust proxy', 1); // behind Render's proxy

app.use(helmet({
  // "upgrade-insecure-requests" would break testing the built app over plain http://localhost.
  contentSecurityPolicy: { directives: env.isProd ? {} : { 'upgrade-insecure-requests': null } },
}));
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// For the hosting platform's checks. It never touches the database, so it never wakes it.
app.get('/healthz', (req, res) => res.json({ status: 'ok' }));
app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/outcomes', outcomeRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/suggestions', suggestionRoutes);

// In production the API also serves the built React app, so everything shares one origin.
if (env.serveClient) {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  const indexFile = path.join(dist, 'index.html');
  if (!fs.existsSync(indexFile)) {
    throw new Error('SERVE_CLIENT is on but client/dist/index.html is missing. Run "npm run build" in client first.');
  }
  app.use(express.static(dist, {
    index: false,
    setHeaders(res, filePath) {
      // Vite puts a content hash in the file names under assets/, so those can be cached for a year.
      const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  }));
  // Any other page request gets the React app, so refreshing on /plans/3 still works.
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) return next();
    res.sendFile(indexFile, { headers: { 'Cache-Control': 'no-cache' } });
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;