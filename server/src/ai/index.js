import { env } from '../config/env.js';
import { GeminiProvider } from './GeminiProvider.js';
import { FakeProvider } from './FakeProvider.js';

// Picks the provider from AI_PROVIDER. An unknown value stops the server at startup.
export function createProvider(config = env) {
  switch (config.aiProvider) {
    case 'gemini':
      return new GeminiProvider({ apiKey: config.geminiApiKey, model: config.geminiModel, timeoutMs: config.aiTimeoutMs });
    case 'fake':
      return new FakeProvider({ mode: config.aiFakeMode });
    default:
      throw new Error(`Unknown AI_PROVIDER "${config.aiProvider}". Use gemini or fake.`);
  }
}

export const aiProvider = createProvider();