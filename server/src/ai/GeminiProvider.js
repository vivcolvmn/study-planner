import { AIProvider, AIError, notConfiguredError, networkError, httpError } from './AIProvider.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiProvider extends AIProvider {
  #apiKey;
  #model;
  #timeoutMs;

  constructor({ apiKey, model, timeoutMs = 60000 }) {
    super();
    this.#apiKey = apiKey;
    this.#model = model;
    this.#timeoutMs = timeoutMs;
  }

  get name() { return 'gemini'; }
  get model() { return this.#model; }
  isConfigured() { return Boolean(this.#apiKey); }

  async generateText({ system, prompt }) {
    if (!this.isConfigured()) throw notConfiguredError('GEMINI_API_KEY');

    let response;
    try {
      response = await fetch(`${BASE_URL}/${encodeURIComponent(this.#model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.#apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 16384 },
        }),
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (err) {
      throw networkError(err);
    }
    if (!response.ok) {
      throw await httpError('Gemini', response, { key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' });
    }

    const data = await response.json();
    if (data.promptFeedback?.blockReason) {
      throw new AIError('BLOCKED', 'The AI service declined to process this request.');
    }
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
    if (!text) throw new AIError('EMPTY', 'The AI service returned an empty reply. Please try again.');

    return {
      text,
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount ?? null,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
      },
    };
  }
}