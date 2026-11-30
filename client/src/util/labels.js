export const PRIORITIES = [
  { value: 1, label: 'High' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'Low' },
];
export const priorityLabel = (p) => PRIORITIES.find((x) => x.value === p)?.label ?? '';

export const RESOURCE_TYPES = [
  { value: 'reading', label: 'Reading' },
  { value: 'video', label: 'Video' },
  { value: 'note', label: 'Note' },
  { value: 'exercise', label: 'Exercise' },
];
export const resourceTypeLabel = (t) => RESOURCE_TYPES.find((x) => x.value === t)?.label ?? t;

export const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'complete', label: 'Complete' },
];