import { z } from 'zod';
import { AIError } from './AIProvider.js';
import { parseJsonReply } from './jsonOutput.js';

// Asks the model and parses its reply against a schema. If the reply is unusable,
// asks once more and describes the problem. No database access, so it is easy to test.
export async function askModel(provider, request, schema) {
  let prompt = request.prompt;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const { text, usage } = await provider.generateText({ ...request, prompt });
    try {
      return { data: schema.parse(parseJsonReply(text)), usage };
    } catch (err) {
      const problem = err instanceof z.ZodError
        ? err.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'reply'}: ${i.message}`).join('; ')
        : err.message;
      prompt = `${request.prompt}\n\nYour previous reply could not be used (${problem}). Reply again with only the corrected JSON object.`;
    }
  }
  throw new AIError('BAD_OUTPUT', 'The AI reply could not be understood. Please try again.', { status: 502 });
}