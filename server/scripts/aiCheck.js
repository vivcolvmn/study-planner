import { aiProvider } from '../src/ai/index.js';

console.log(`Provider: ${aiProvider.name}   Model: ${aiProvider.model}   Configured: ${aiProvider.isConfigured()}`);
try {
  const started = Date.now();
  const { text, usage } = await aiProvider.generateText({
    system: 'You reply with JSON only.',
    prompt: 'Reply with exactly this JSON object: {"ok": true}',
    context: { tasks: [], freeWindows: [] },
  });
  console.log(`Reply after ${Date.now() - started} ms:`, text.trim().slice(0, 200));
  console.log('Tokens:', usage);
} catch (err) {
  console.error(`FAILED: ${err.message}`);
  process.exitCode = 1;
}