import { AIProvider } from './AIProvider.js';
import { toHHMM, toMinutes } from '../domain/dates.js';

// Offline stand-in for a real model, for development, tests and demos. It is NOT AI:
// it places tasks greedily by deadline. Mode "sloppy" misbehaves on purpose (invalid
// sessions, one task left out) so validation and gap-filling can be seen working.
export class FakeProvider extends AIProvider {
  #mode;

  constructor({ mode = 'normal' } = {}) {
    super();
    this.#mode = mode;
  }

  get name() { return 'fake'; }
  get model() { return `fake-${this.#mode}`; }
  isConfigured() { return true; }

  #questions(context) {
    const topic = context.outcome?.description ?? context.subject.name;
    const offset = context.existingQuestions?.length ?? 0;
    const questions = Array.from({ length: context.count }, (_, i) => ({
      outcomeId: context.outcome?.id ?? context.outcomes?.[0]?.id ?? null,
      question: `Practice question ${offset + i + 1} (${context.difficulty}): explain a key idea of "${topic}".`,
      answer: `Mock answer ${offset + i + 1}: this comes from the offline mock provider, not a real AI model.`,
    }));
    return { text: JSON.stringify({ questions }), usage: { inputTokens: null, outputTokens: null } };
  }

  #suggestions(context) {
    const suggestions = [{
      kind: 'focus_interval',
      title: 'Work in 25-minute focus blocks',
      rationale: 'Short focused blocks with a break after each keep attention up.',
      payload: { workMinutes: 25, breakMinutes: 5 },
    }];

    const big = context.tasks
      .filter((t) => t.canBreakDown)
      .sort((a, b) => b.estimatedMinutes - a.estimatedMinutes)[0];
    if (big) {
      const part = Math.max(5, Math.floor(big.estimatedMinutes / 3 / 5) * 5);
      suggestions.push({
        kind: 'break_down',
        title: `Break "${big.title}" into 3 steps`,
        rationale: 'Smaller steps are easier to start and easier to fit into short sessions.',
        payload: {
          taskId: big.id,
          subtasks: ['Part 1', 'Part 2', 'Part 3'].map((name) => ({ title: `${big.title}: ${name}`, estimatedMinutes: part })),
        },
      });
    }

    const late = context.progress.outcomes.find((o) => o.overdue && o.priority > 1);
    if (late) {
      suggestions.push({
        kind: 'prioritize',
        title: `Make "${late.description}" a top priority`,
        rationale: 'Its target date has passed with work still open.',
        payload: { outcomeId: late.id, priority: 1 },
      });
    }

    const done = context.recentlyCompleted[0];
    const hasRoom = (w) => toMinutes(w.end) - toMinutes(w.start) >= 30;
    const day = context.freeWindows.find((d) => d.windows.some(hasRoom));
    if (done && day) {
      suggestions.push({
        kind: 'review',
        title: `Review "${done.title}"`,
        rationale: 'Revisiting finished work soon after helps it stick.',
        payload: {
          date: day.date, startTime: day.windows.find(hasRoom).start, durationMinutes: 30,
          taskIds: [done.id], focus: `Review: ${done.title}`,
        },
      });
    }

    if (this.#mode === 'sloppy') {
      suggestions.push(
        { kind: 'break_down', title: 'Break down a task that does not exist', rationale: 'Deliberately invalid.', payload: { taskId: 999999, subtasks: [{ title: 'A', estimatedMinutes: 30 }, { title: 'B', estimatedMinutes: 30 }] } },
        { kind: 'review', title: 'Review at 3 a.m.', rationale: 'Deliberately invalid: outside free time.', payload: { date: day?.date ?? context.freeWindows[0]?.date ?? '2026-12-01', startTime: '03:00', durationMinutes: 30, taskIds: [done?.id ?? 1], focus: 'Night review' } },
      );
    }

    return {
      text: JSON.stringify({ suggestions, assumptions: ['This reply comes from the offline mock provider, not a real AI model.'] }),
      usage: { inputTokens: null, outputTokens: null },
    };
  }

  async generateText({ context }) {
    if (context.kind === 'questions') return this.#questions(context);
    if (context.kind === 'suggestions') return this.#suggestions(context);
    const free = context.freeWindows.map((day) => ({
      date: day.date,
      windows: day.windows.map((w) => ({ start: toMinutes(w.start), end: toMinutes(w.end) })),
    }));
    const tasks = [...context.tasks].sort(
      (a, b) => a.deadline.localeCompare(b.deadline) || a.priority - b.priority || a.id - b.id,
    );
    const skipped = this.#mode === 'sloppy' && tasks.length > 1 ? tasks.at(-1) : null;
    const sessions = [];

    for (const task of tasks) {
      if (task === skipped) continue;
      let need = task.remainingMinutes;
      for (const day of free) {
        if (day.date > task.deadline || need <= 0) break;
        for (const w of day.windows) {
          while (need > 0 && w.end - w.start >= Math.min(30, need)) {
            const take = Math.min(need, 60, w.end - w.start);
            sessions.push({
              date: day.date,
              startTime: toHHMM(w.start),
              durationMinutes: take,
              taskIds: [task.id],
              resourceIds: task.resourceIds ?? [],
              focus: `Work on: ${task.title}`,
              rationale: `Due ${task.deadline}; placed in your earliest free time.`,
            });
            w.start += take;
            need -= take;
          }
        }
      }
    }

    if (this.#mode === 'sloppy' && free.length && tasks.length) {
      sessions.push(
        { date: free[0].date, startTime: '03:00', durationMinutes: 60, taskIds: [tasks[0].id], resourceIds: [], focus: 'Early-morning study', rationale: 'Deliberately invalid: outside free time.' },
        { date: free[0].date, startTime: '18:00', durationMinutes: 30, taskIds: [999999], resourceIds: [], focus: 'Unknown task', rationale: 'Deliberately invalid: unknown task.' },
      );
    }

    return {
      text: JSON.stringify({
        sessions,
        assumptions: [
          'This reply comes from the offline mock provider, not a real AI model.',
          'Tasks are placed in deadline order into the earliest free windows.',
          'Sessions are at most 60 minutes, and chunks under 30 minutes are avoided.',
        ],
        risks: [],
      }),
      usage: { inputTokens: null, outputTokens: null },
    };
  }
}