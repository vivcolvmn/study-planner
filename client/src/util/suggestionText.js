export const KIND_LABELS = {
  prioritize: 'Priority change',
  break_down: 'Break down a task',
  focus_interval: 'Focus intervals',
  review: 'Review session',
  other: 'Advice',
};

export const ACCEPT_LABELS = {
  prioritize: 'Apply this change',
  break_down: 'Create these steps',
  focus_interval: 'Use these settings',
  review: 'Add to my schedule',
  other: 'Got it',
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Turns the server's answer to "resolve a suggestion" into a message for the Notice component.
export function describeResult({ suggestion, applied, warnings = [] }, planId) {
  const items = warnings.map((w) => w.message);
  const kind = items.length ? 'warn' : 'success';

  if (suggestion.status === 'dismissed') {
    return { kind: 'success', title: 'Dismissed. This idea will not be suggested again.', items: [] };
  }
  switch (applied?.type) {
    case 'subtasks_created':
      return {
        kind, items,
        title: `Done: ${plural(applied.tasks.length, 'step')} added to the task.`,
        link: { to: `/plans/${planId}/subjects`, label: 'See them in Subjects & tasks' },
      };
    case 'priority_changed':
      return {
        kind, items,
        title: 'Priority updated. Build or rebuild your schedule so it takes effect.',
        link: { to: `/plans/${planId}/schedule`, label: 'Go to the schedule' },
      };
    case 'session_created':
      return {
        kind, items,
        title: 'Review session added to your schedule.',
        link: { to: `/plans/${planId}/schedule?date=${applied.session.date}`, label: 'View it in the schedule' },
      };
    default:
      return {
        kind, items,
        title: suggestion.kind === 'focus_interval' ? 'Saved. The focus timer now uses these settings.' : 'Noted.',
      };
  }
}