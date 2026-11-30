import { AIError } from '../ai/AIProvider.js';
import { askModel } from '../ai/askModel.js';

// Runs one AI request for a plan. If it fails, the failure is recorded in ai_generations
// before the error is rethrown. On success the caller records the generation, because
// only the caller knows what review state it needs.
export async function runModel({ provider, generations, userId, planId, kind, inputs, request, schema }) {
  const started = Date.now();
  try {
    const { data, usage } = await askModel(provider, request, schema);
    return { data, usage, durationMs: Date.now() - started };
  } catch (err) {
    if (err instanceof AIError) {
      try {
        await generations.create(userId, planId, {
          kind, provider: provider.name, model: provider.model, inputs, assumptions: [], output: null,
          status: 'error', errorMessage: err.message, reviewStatus: 'not_applicable',
          durationMs: Date.now() - started,
        });
      } catch (logError) {
        console.error('Could not record a failed AI request', logError);
      }
    }
    throw err;
  }
}