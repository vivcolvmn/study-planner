import { formatDate } from '../util/dates.js';
import { STATUS_OPTIONS } from '../util/labels.js';
import { endTimeOf, isMissed, sessionTitle } from '../util/sessionView.js';
import { formatMinutes, formatTime } from '../util/time.js';

const DAY_FORMAT = { weekday: 'long', month: 'long', day: 'numeric' };

// The same week as a plain agenda: easy to use on a phone and with a screen reader.
export default function ScheduleList({ days, sessions, lookups, today, nowMinutes, onSelect, onStatus, busy }) {
  const groups = days
    .map((day) => ({ day, items: sessions.filter((s) => s.date === day) }))
    .filter((group) => group.items.length > 0);

  if (groups.length === 0) return <p className="muted">No sessions this week.</p>;

  return (
    <>
      {groups.map(({ day, items }) => (
        <section key={day} className="section" aria-labelledby={`day-${day}`}>
          <h3 id={`day-${day}`}>{formatDate(day, DAY_FORMAT)}{day === today && ' (today)'}</h3>
          <ul className="item-list">
            {items.map((s) => {
              const title = sessionTitle(s, lookups);
              return (
                <li key={s.id} className="item">
                  <div className="item-main">
                    <span>
                      <span className="item-title">{title}</span>
                      {isMissed(s, today, nowMinutes) && <span className="badge badge-overdue">Missed</span>}
                      {s.locked && <span className="badge">Kept</span>}
                    </span>
                    <select
                      className="status-select"
                      aria-label={`Status of ${title} on ${formatDate(day, DAY_FORMAT)}`}
                      value={s.status}
                      onChange={(event) => onStatus(s, event.target.value)}
                      disabled={busy}
                    >
                      {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <p className="item-meta">
                    {formatTime(s.startTime)} – {formatTime(endTimeOf(s))} · {formatMinutes(s.durationMinutes)}
                  </p>
                  {s.notes && <p className="item-meta">{s.notes}</p>}
                  <div className="item-actions">
                    <button type="button" className="btn btn-small" onClick={() => onSelect(s)}>Edit</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}