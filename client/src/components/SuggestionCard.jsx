import { useState } from 'react';
import { formatDate } from '../util/dates.js';
import { priorityLabel } from '../util/labels.js';
import { ACCEPT_LABELS, KIND_LABELS } from '../util/suggestionText.js';
import { formatMinutes, formatTime } from '../util/time.js';
import AdaptForm from './AdaptForm.jsx';
import FeedbackBox from './FeedbackBox.jsx';

// A plain-language description of what accepting the suggestion will do.
function Effect({ suggestion, lookups }) {
  const p = suggestion.payload;
  switch (suggestion.kind) {
    case 'prioritize': {
      const outcome = lookups.outcomeById.get(p.outcomeId);
      return (
        <p className="item-meta">
          If accepted: {outcome
            ? <>“{outcome.description}” changes from {priorityLabel(outcome.priority)} to {priorityLabel(p.priority)} priority.</>
            : 'an outcome’s priority changes.'}
        </p>
      );
    }
    case 'break_down': {
      const task = lookups.taskById.get(p.taskId);
      return (
        <>
          <p className="item-meta">If accepted: “{task?.title ?? 'a task'}” is split into {p.subtasks.length} steps:</p>
          <ul className="plain-list">
            {p.subtasks.map((s, i) => <li key={i}>{s.title} · {formatMinutes(s.estimatedMinutes)}</li>)}
          </ul>
        </>
      );
    }
    case 'focus_interval':
      return <p className="item-meta">If accepted: the focus timer uses {p.workMinutes} minutes of focus and {p.breakMinutes}-minute breaks.</p>;
    case 'review': {
      const titles = p.taskIds.map((id) => lookups.taskById.get(id)?.title).filter(Boolean);
      return (
        <p className="item-meta">
          If accepted: a review session is added on {formatDate(p.date)} at {formatTime(p.startTime)} for {formatMinutes(p.durationMinutes)}:
          {' '}“{p.focus}”{titles.length ? ` (${titles.join(', ')})` : ''}. It is kept when you rebuild your schedule.
        </p>
      );
    }
    default:
      return null;
  }
}

const RESOLVED = {
  accepted: { label: 'Accepted', cls: 'complete' },
  adapted: { label: 'Adapted by you', cls: 'active' },
  dismissed: { label: 'Dismissed', cls: 'archived' },
};

export default function SuggestionCard({ suggestion, lookups, busy, onAccept, onDismiss, onAdapt, onChanged }) {
  const [adapting, setAdapting] = useState(false);
  const pending = suggestion.status === 'pending';
  const resolved = RESOLVED[suggestion.status];

  if (adapting) {
    return (
      <article className="card">
        <h3>Adapt: {suggestion.title}</h3>
        <AdaptForm
          suggestion={suggestion}
          onSubmit={onAdapt}
          onDone={() => { setAdapting(false); onChanged(); }}
          onCancel={() => setAdapting(false)}
        />
      </article>
    );
  }

  return (
    <article className="card" aria-label={suggestion.title}>
      <div className="card-top">
        <h3>{suggestion.title}</h3>
        <span>
          <span className="badge">{KIND_LABELS[suggestion.kind]}</span>
          {resolved && <> <span className={`badge badge-${resolved.cls}`}>{resolved.label}</span></>}
        </span>
      </div>
      {suggestion.rationale && <p>{suggestion.rationale}</p>}
      {suggestion.payload && <Effect suggestion={suggestion} lookups={lookups} />}
      {pending && (
        <div className="item-actions">
          <button type="button" className="btn btn-small btn-primary" onClick={onAccept} disabled={busy}>
            {ACCEPT_LABELS[suggestion.kind]}
          </button>
          <button type="button" className="btn btn-small" onClick={() => setAdapting(true)} disabled={busy}>Adapt</button>
          <button type="button" className="btn btn-small" onClick={onDismiss} disabled={busy}>Dismiss</button>
        </div>
      )}
      <FeedbackBox kind="suggestion" id={suggestion.id} existing={suggestion.myFeedback} onSaved={onChanged} />
    </article>
  );
}