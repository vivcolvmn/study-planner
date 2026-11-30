import { useState } from 'react';
import { api } from '../api/client.js';
import { weeklyInitial } from '../util/formDefaults.js';
import { WEEKDAYS, formatMinutes, formatTime, minutesBetween, weekdayName } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import AvailabilityForm from './AvailabilityForm.jsx';
import { ErrorMessage } from './StateViews.jsx';

const DAY_ORDER = new Map(WEEKDAYS.map((d, i) => [d.value, i]));

export default function WeeklyWindows({ planId, windows, reload }) {
  const [editing, setEditing] = useState(null); // 'new', or the id of the window being edited
  const action = useAction();

  const sorted = [...windows].sort(
    (a, b) => DAY_ORDER.get(a.weekday) - DAY_ORDER.get(b.weekday) || a.startTime.localeCompare(b.startTime),
  );
  const total = sorted.reduce((n, w) => n + minutesBetween(w.startTime, w.endTime), 0);

  const done = () => {
    setEditing(null);
    reload();
  };

  async function remove(window_) {
    if (!window.confirm(`Remove ${weekdayName(window_.weekday)} ${formatTime(window_.startTime)} – ${formatTime(window_.endTime)}?`)) return;
    if (await action.run(() => api.delete(`/availability/${window_.id}`))) reload();
  }

  return (
    <section className="card" aria-labelledby="weekly-title">
      <div className="card-top">
        <div>
          <h2 id="weekly-title">Weekly study windows</h2>
          <p className="muted">The days and times you can usually study. These repeat every week.</p>
        </div>
        {editing !== 'new' && (
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>Add window</button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}

      {editing === 'new' && (
        <AvailabilityForm
          kind="weekly"
          initial={weeklyInitial(null)}
          submitLabel="Add window"
          onSubmit={(fields) => api.post(`/plans/${planId}/availability`, { kind: 'weekly', ...fields })}
          onDone={done}
          onCancel={() => setEditing(null)}
        />
      )}

      {sorted.length === 0 && editing !== 'new' && (
        <p className="muted">No weekly windows yet. Add the days and times you can study, for example Mondays 6–8 PM.</p>
      )}

      <ul className="item-list">
        {sorted.map((w) => (
          <li key={w.id} className={editing === w.id ? undefined : 'item'}>
            {editing === w.id ? (
              <AvailabilityForm
                kind="weekly"
                initial={weeklyInitial(w)}
                submitLabel="Save window"
                onSubmit={(fields) => api.patch(`/availability/${w.id}`, fields)}
                onDone={done}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                <div className="item-main">
                  <span>
                    <span className="item-title">{weekdayName(w.weekday)}</span>
                    {formatTime(w.startTime)} – {formatTime(w.endTime)}
                  </span>
                  <span className="muted">{formatMinutes(minutesBetween(w.startTime, w.endTime))}</span>
                </div>
                <div className="item-actions">
                  <button type="button" className="btn btn-small" onClick={() => setEditing(w.id)}>Edit</button>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => remove(w)} disabled={action.busy}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {sorted.length > 0 && <p className="muted">About {formatMinutes(total)} of study time per week.</p>}
    </section>
  );
}