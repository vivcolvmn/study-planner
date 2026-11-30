import { useState } from 'react';
import { api } from '../api/client.js';
import { formatDate } from '../util/dates.js';
import { exceptionInitial, isAllDay } from '../util/formDefaults.js';
import { formatTime } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import AvailabilityForm from './AvailabilityForm.jsx';
import { ErrorMessage } from './StateViews.jsx';

const DATE_FORMAT = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };

function describe(entry) {
  if (isAllDay(entry)) return 'Blocked all day';
  const range = `${formatTime(entry.startTime)} – ${formatTime(entry.endTime)}`;
  return entry.available ? `Extra study time, ${range}` : `Blocked, ${range}`;
}

export default function DateExceptions({ planId, entries, today, reload }) {
  const [editing, setEditing] = useState(null); // 'new', or the id of the entry being edited
  const action = useAction();

  const sorted = [...entries].sort((a, b) => a.onDate.localeCompare(b.onDate) || a.startTime.localeCompare(b.startTime));

  const done = () => {
    setEditing(null);
    reload();
  };

  async function remove(entry) {
    if (!window.confirm(`Remove this exception on ${formatDate(entry.onDate)}?`)) return;
    if (await action.run(() => api.delete(`/availability/${entry.id}`))) reload();
  }

  return (
    <section className="card" aria-labelledby="exceptions-title">
      <div className="card-top">
        <div>
          <h2 id="exceptions-title">Date exceptions</h2>
          <p className="muted">One-off changes: block a day you are away, or add extra study time on a date.</p>
        </div>
        {editing !== 'new' && (
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>Add exception</button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}

      {editing === 'new' && (
        <AvailabilityForm
          kind="exception"
          initial={exceptionInitial(null)}
          submitLabel="Add exception"
          onSubmit={(fields) => api.post(`/plans/${planId}/availability`, { kind: 'exception', ...fields })}
          onDone={done}
          onCancel={() => setEditing(null)}
        />
      )}

      {sorted.length === 0 && editing !== 'new' && (
        <p className="muted">No exceptions. Your weekly windows apply every week.</p>
      )}

      <ul className="item-list">
        {sorted.map((entry) => (
          <li key={entry.id} className={editing === entry.id ? undefined : 'item'}>
            {editing === entry.id ? (
              <AvailabilityForm
                kind="exception"
                initial={exceptionInitial(entry)}
                submitLabel="Save exception"
                onSubmit={(fields) => api.patch(`/availability/${entry.id}`, fields)}
                onDone={done}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                <div className="item-main">
                  <span className="item-title">{formatDate(entry.onDate, DATE_FORMAT)}</span>
                  <span className={entry.onDate < today ? 'muted' : undefined}>
                    {describe(entry)}{entry.onDate < today ? ' (past)' : ''}
                  </span>
                </div>
                <div className="item-actions">
                  <button type="button" className="btn btn-small" onClick={() => setEditing(entry.id)}>Edit</button>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => remove(entry)} disabled={action.busy}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}