// Raised for anything that goes wrong talking to an AI service.
// The message is written for learners, so the error handler is allowed to show it.
export class AIError extends Error {
  constructor(code, message, { status = 502, cause } = {}) {
    super(message, { cause });
    this.name = 'AIError';
    this.code = code;
    this.status = status;
    this.expose = true;
  }
}

// Abstract base class. A subclass talks to one AI service and returns plain text.
export class AIProvider {
  constructor() {
    if (new.target === AIProvider) throw new TypeError('AIProvider is abstract.');
  }

  get name() { throw new Error('Subclasses must define name.'); }
  get model() { throw new Error('Subclasses must define model.'); }
  isConfigured() { throw new Error('Subclasses must define isConfigured().'); }

  // request: { system, prompt, context }. Returns { text, usage: { inputTokens, outputTokens } }.
  async generateText() { throw new Error('Subclasses must define generateText().'); }
}

export function notConfiguredError(keyName) {
  return new AIError('NOT_CONFIGURED', `AI is not set up on this server yet. Add ${keyName} to the server settings.`, { status: 503 });
}

export function networkError(err) {
  const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
  return new AIError(
    timedOut ? 'TIMEOUT' : 'UNREACHABLE',
    timedOut
      ? 'The AI service took too long to respond. Please try again.'
      : 'Could not reach the AI service. Please try again.',
    { status: 503, cause: err },
  );
}

// Turns a failed HTTP response into a learner-safe error. Details go to the server log only.
export async function httpError(label, response, hint) {
  let detail = 'no details';
  try {
    const body = await response.json();
    detail = body?.error?.message ?? JSON.stringify(body).slice(0, 300);
  } catch { /* keep the default */ }
  console.error(`[ai] ${label} returned HTTP ${response.status}: ${detail}`);

  const { status } = response;
  if (status === 429) {
    return new AIError('RATE_LIMITED', 'The AI service is busy or its usage limit has been reached. Please try again in a few minutes.', { status: 429 });
  }
  if (status === 404) {
    return new AIError('MODEL_NOT_FOUND', `The AI model was not found. Check ${hint.model} on the server.`, { status: 503 });
  }
  if (status === 400 || status === 401 || status === 403) {
    return new AIError('REJECTED', `The AI service rejected the request. Check ${hint.key} and ${hint.model} on the server.`, { status: 503 });
  }
  return new AIError('UPSTREAM', 'The AI service had a problem. Please try again.', { status: 502 });
}