import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { aiProvider } from './ai/index.js';

const server = app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
  console.log(`AI provider: ${aiProvider.name} (${aiProvider.model}), configured: ${aiProvider.isConfigured()}`);
});

function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);