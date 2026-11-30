const LABELS = {
  draft: 'Draft',
  active: 'Active',
  archived: 'Archived',
  not_started: 'Not started',
  in_progress: 'In progress',
  complete: 'Complete',
};

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{LABELS[status] ?? status}</span>;
}