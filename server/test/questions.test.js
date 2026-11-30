import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { askModel } from '../src/ai/askModel.js';
import { AIError } from '../src/ai/AIProvider.js';
import { FakeProvider } from '../src/ai/FakeProvider.js';
import { aiQuestionEnvelopeSchema, aiQuestionSchema, updateQuestionSchema } from '../src/validation/questionSchemas.js';
import { feedbackSchema } from '../src/validation/feedbackSchemas.js';

// A stand-in provider that replies with the given texts, in order.
const scripted = (...replies) => {
  const calls = [];
  return {
    calls,
    generateText: async (request) => {
      calls.push(request.prompt);
      return { text: replies[calls.length - 1], usage: {} };
    },
  };
};
const schema = z.object({ ok: z.boolean() });

test('askModel returns parsed data from a good first reply', async () => {
  const provider = scripted('{"ok": true}');
  const { data } = await askModel(provider, { prompt: 'Go' }, schema);
  assert.deepEqual(data, { ok: true });
  assert.equal(provider.calls.length, 1);
});

test('askModel retries once and describes the problem to the model', async () => {
  const provider = scripted('I cannot do that', '{"ok": true}');
  const { data } = await askModel(provider, { prompt: 'Go' }, schema);
  assert.deepEqual(data, { ok: true });
  assert.equal(provider.calls.length, 2);
  assert.ok(provider.calls[1].includes('could not be used'));
});

test('askModel gives up after two unusable replies', async () => {
  const provider = scripted('nope', '{"ok": "yes"}');
  await assert.rejects(
    () => askModel(provider, { prompt: 'Go' }, schema),
    (err) => err instanceof AIError && err.code === 'BAD_OUTPUT',
  );
  assert.equal(provider.calls.length, 2);
});

test('AI question schemas trim, truncate and tolerate bad items', () => {
  const parsed = aiQuestionSchema.parse({ question: '  What is ATP?  ', answer: 'x'.repeat(5000) });
  assert.equal(parsed.question, 'What is ATP?');
  assert.equal(parsed.answer.length, 2000);
  assert.equal(aiQuestionSchema.safeParse({ question: '   ', answer: 'A' }).success, false);
  assert.ok(aiQuestionEnvelopeSchema.safeParse({ questions: [{ x: 1 }, 'junk'] }).success);
});

test('feedback needs a rating from 1 to 5, a correction, or both', () => {
  assert.ok(feedbackSchema.safeParse({ rating: 4 }).success);
  assert.ok(feedbackSchema.safeParse({ correction: 'The answer is wrong.' }).success);
  assert.equal(feedbackSchema.safeParse({}).success, false);
  assert.equal(feedbackSchema.safeParse({ correction: '   ' }).success, false);
  assert.equal(feedbackSchema.safeParse({ rating: 6 }).success, false);
});

test('learners can set only unreviewed, approved or rejected', () => {
  assert.equal(updateQuestionSchema.safeParse({}).success, false);
  assert.equal(updateQuestionSchema.safeParse({ reviewStatus: 'edited' }).success, false);
  assert.ok(updateQuestionSchema.safeParse({ reviewStatus: 'approved' }).success);
});

test('the offline mock provider writes the requested number of questions', async () => {
  const context = {
    kind: 'questions', count: 3, difficulty: 'easy', subject: { name: 'Biology' },
    outcome: null, outcomes: [{ id: 2, description: 'Respiration' }], existingQuestions: [],
  };
  const { text } = await new FakeProvider().generateText({ context });
  const { questions } = aiQuestionEnvelopeSchema.parse(JSON.parse(text));
  assert.equal(questions.length, 3);
  for (const q of questions) assert.ok(aiQuestionSchema.safeParse(q).success);
});