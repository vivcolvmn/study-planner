import { useRef, useState } from 'react';
import { windowsOn } from '../util/availability.js';
import { clamp, snap, toHHMM, toMinutes } from '../util/clock.js';
import { formatDate } from '../util/dates.js';
import { describeSession, endTimeOf, sessionColor, sessionTitle } from '../util/sessionView.js';
import { formatTime } from '../util/time.js';

const HOUR_PX = 48;
const PX_PER_MIN = HOUR_PX / 60;
const STEP = 15;
const LABEL_FORMAT = { month: 'short', day: 'numeric' };

// A seven-day grid. Sessions are drag-and-drop with a mouse or pen: drag to move, drag the bottom
// edge to resize. Touch users tap a session to edit it (or use the list view). While dragging, a
// dashed ghost shows the drop spot, and the change is saved when the pointer is released.
export default function WeekGrid({
  days, sessions, lookups, availability, planStart, planEnd, today,
  selectedId, onSelect, onAddAt, onMove, onResize,
}) {
  const columns = useRef([]);
  const dragRef = useRef(null);
  const dropRef = useRef(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState(null);

  // Show 7:00-22:00, widened to include any session or availability outside those hours.
  const bands = days.map((day) => windowsOn(day, availability));
  let first = 7 * 60;
  let last = 22 * 60;
  for (const s of sessions) {
    first = Math.min(first, toMinutes(s.startTime));
    last = Math.max(last, toMinutes(s.startTime) + s.durationMinutes);
  }
  for (const list of bands) {
    for (const w of list) {
      first = Math.min(first, w.start);
      last = Math.max(last, w.end);
    }
  }
  const gridStart = Math.floor(first / 60) * 60;
  const hours = (Math.ceil(last / 60) * 60 - gridStart) / 60;
  const topOf = (minutes) => (minutes - gridStart) * PX_PER_MIN;

  function columnIndexAt(x) {
    const rects = columns.current.map((el) => el.getBoundingClientRect());
    const found = rects.findIndex((r) => x >= r.left && x < r.right);
    if (found !== -1) return found;
    return x < rects[0].left ? 0 : rects.length - 1;
  }

  function beginDrag(event, session, kind, dayIndex) {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    event.stopPropagation();
    suppressClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = toMinutes(session.startTime);
    const rect = columns.current[dayIndex].getBoundingClientRect();
    dragRef.current = {
      session, kind, dayIndex, start, moved: false,
      originX: event.clientX, originY: event.clientY,
      grab: event.clientY - (rect.top + topOf(start)), // where inside the block it was grabbed
    };
    dropRef.current = null;
  }

  function moveDrag(event) {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(event.clientX - d.originX, event.clientY - d.originY) < 5) return;
    d.moved = true;
    const { session } = d;
    let next;
    if (d.kind === 'move') {
      const index = columnIndexAt(event.clientX);
      const rect = columns.current[index].getBoundingClientRect();
      const raw = gridStart + (event.clientY - d.grab - rect.top) / PX_PER_MIN;
      next = {
        date: days[index],
        startMinutes: clamp(snap(raw, STEP), 0, 1440 - session.durationMinutes),
        durationMinutes: session.durationMinutes,
      };
    } else {
      const rect = columns.current[d.dayIndex].getBoundingClientRect();
      const end = snap(gridStart + (event.clientY - rect.top) / PX_PER_MIN, STEP);
      next = {
        date: session.date,
        startMinutes: d.start,
        durationMinutes: clamp(end - d.start, STEP, Math.min(480, 1440 - d.start)),
      };
    }
    dropRef.current = next;
    setDrag({ id: session.id, kind: d.kind, ...next });
  }

  function endDrag() {
    const d = dragRef.current;
    if (!d) return;
    const drop = dropRef.current;
    dragRef.current = null;
    dropRef.current = null;
    setDrag(null);
    if (!d.moved) return; // a plain click: the click handler opens the editor
    suppressClick.current = true; // the click that follows a drag must not open the editor
    if (!drop) return;
    const { session } = d;
    if (d.kind === 'move') {
      const startTime = toHHMM(drop.startMinutes);
      if (drop.date !== session.date || startTime !== session.startTime) {
        onMove(session, { date: drop.date, startTime });
      }
    } else if (drop.durationMinutes !== session.durationMinutes) {
      onResize(session, drop.durationMinutes);
    }
  }

  function cancelDrag() {
    dragRef.current = null;
    dropRef.current = null;
    setDrag(null);
  }

  function handleClick(session) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onSelect(session);
  }

  function handleColumnClick(event, day) {
    if (event.target !== event.currentTarget) return; // only clicks on empty space
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = gridStart + (event.clientY - rect.top) / PX_PER_MIN;
    onAddAt(day, toHHMM(clamp(Math.floor(raw / STEP) * STEP, 0, 1440 - 30)));
  }

  const pointerHandlers = { onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: cancelDrag };

  return (
    <div className="wg-scroll">
      <div className="wg" style={{ '--hour-px': `${HOUR_PX}px`, '--hours': hours }} role="group" aria-label="Weekly schedule">
        <div className="wg-corner" />
        {days.map((day) => {
          const outside = day < planStart || day > planEnd;
          return (
            <div key={day} className={`wg-dayhead${day === today ? ' today' : ''}${outside ? ' outside' : ''}`}>
              <span>{formatDate(day, { weekday: 'short' })}</span>
              <strong>{formatDate(day, LABEL_FORMAT)}</strong>
              {outside && <span className="wg-note">outside plan dates</span>}
            </div>
          );
        })}

        <div className="wg-gutter" aria-hidden="true">
          {Array.from({ length: hours }, (_, i) => (
            <span key={i} style={{ top: i * HOUR_PX }}>{formatTime(toHHMM(gridStart + i * 60))}</span>
          ))}
        </div>

        {days.map((day, index) => (
          <div
            key={day}
            ref={(el) => { columns.current[index] = el; }}
            className={`wg-col${day === today ? ' today' : ''}${day < planStart || day > planEnd ? ' outside' : ''}`}
            onClick={(event) => handleColumnClick(event, day)}
          >
            {bands[index].map((w) => (
              <div
                key={w.start}
                className="wg-avail"
                aria-hidden="true"
                style={{ top: topOf(w.start), height: (w.end - w.start) * PX_PER_MIN }}
              />
            ))}

            {sessions.filter((s) => s.date === day).map((s) => (
              <div
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={describeSession(s, lookups)}
                aria-current={s.id === selectedId ? 'true' : undefined}
                className={`wg-session ${s.status}${s.id === selectedId ? ' selected' : ''}${drag?.id === s.id ? ' dragging' : ''}`}
                style={{
                  top: topOf(toMinutes(s.startTime)),
                  height: Math.max(s.durationMinutes * PX_PER_MIN, 22),
                  '--c': sessionColor(s, lookups),
                }}
                onClick={() => handleClick(s)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(s);
                  }
                }}
                onPointerDown={(event) => beginDrag(event, s, 'move', index)}
                {...pointerHandlers}
              >
                <span className="wg-title">
                  {s.status === 'complete' && '✓ '}
                  {sessionTitle(s, lookups)}
                  {s.locked && ' 🔒'}
                </span>
                <span className="wg-time">{formatTime(s.startTime)} – {formatTime(endTimeOf(s))}</span>
                <span
                  className="wg-resize"
                  aria-hidden="true"
                  onPointerDown={(event) => beginDrag(event, s, 'resize', index)}
                  {...pointerHandlers}
                />
              </div>
            ))}

            {drag && drag.date === day && (
              <div
                className="wg-ghost"
                aria-hidden="true"
                style={{ top: topOf(drag.startMinutes), height: Math.max(drag.durationMinutes * PX_PER_MIN, 22) }}
              >
                {formatTime(toHHMM(drag.startMinutes))} – {formatTime(toHHMM(drag.startMinutes + drag.durationMinutes))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}