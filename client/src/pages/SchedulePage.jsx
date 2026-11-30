import { useCallback, useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import ScheduleList from '../components/ScheduleList.jsx';
import SchedulePlanner from '../components/SchedulePlanner.jsx';
import SessionPanel from '../components/SessionPanel.jsx';
import { ErrorMessage, Loading } from '../components/StateViews.jsx';
import WeekGrid from '../components/WeekGrid.jsx';
import { windowsOn } from '../util/availability.js';
import { toHHMM } from '../util/clock.js';
import { addDaysISO, formatDate, localNowMinutes, localToday, mondayOf } from '../util/dates.js';
import { buildLookups } from '../util/sessionView.js';
import { formatMinutes } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import { useTitle } from '../util/useTitle.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Start on the week that holds today, or the nearest week inside the plan's dates.
function initialWeek(plan, requested) {
  if (requested && ISO_DATE.test(requested)) return mondayOf(requested);
  const today = localToday();
  return mondayOf(today < plan.startDate ? plan.startDate : today > plan.endDate ? plan.endDate : today);
}

export default function SchedulePage() {
  const { plan } = useOutletContext();
  useTitle(`Schedule · ${plan.title}`);
  const [params] = useSearchParams();
  const [weekStart, setWeekStart] = useState(() => initialWeek(plan, params.get('date')));
  const [view, setView] = useState(() => (window.matchMedia('(max-width: 40rem)').matches ? 'list' : 'week'));
  const [panel, setPanel] = useState(null); // null, { mode: 'new', defaults }, or { mode: 'edit', id }
  const [notice, setNotice] = useState(null);
  const action = useAction();

  const load = useCallback(async () => {
    const [sessions, tasks, subjects, availability] = await Promise.all([
      api.get(`/plans/${plan.id}/sessions`),
      api.get(`/plans/${plan.id}/tasks`),
      api.get(`/plans/${plan.id}/subjects`),
      api.get(`/plans/${plan.id}/availability`),
    ]);
    return {
      sessions: sessions.sessions,
      tasks: tasks.tasks,
      subjects: subjects.subjects,
      availability: availability.availability,
      today: localToday(),
      nowMinutes: localNowMinutes(),
    };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const lookups = useMemo(() => (data ? buildLookups(data.subjects, data.tasks) : null), [data]);

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading your schedule…" />;

  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
  const weekSessions = data.sessions.filter((s) => s.date >= days[0] && s.date <= days[6]);
  const plannedMinutes = weekSessions.reduce((n, s) => n + s.durationMinutes, 0);
  const doneMinutes = weekSessions.filter((s) => s.status === 'complete').reduce((n, s) => n + s.durationMinutes, 0);
  const editing = panel?.mode === 'edit' ? data.sessions.find((s) => s.id === panel.id) ?? null : null;
  const panelOpen = panel?.mode === 'new' || editing !== null;
  const weekLabel = `${formatDate(days[0], { month: 'short', day: 'numeric' })} – ${formatDate(days[6], { month: 'short', day: 'numeric', year: 'numeric' })}`;

  function afterSave(result) {
    const warnings = result.warnings ?? [];
    setNotice(warnings.length ? { kind: 'warn', title: 'Saved. Heads up:', items: warnings.map((w) => w.message) } : null);
    reload();
  }

  const saveNew = async (payload) => afterSave(await api.post(`/plans/${plan.id}/sessions`, payload));
  const saveEdit = async (id, payload) => afterSave(await api.patch(`/sessions/${id}`, payload));

  // Drag-and-drop changes. Failures (an overlap, say) show in a banner and nothing changes.
  const moveSession = (session, to) => action.run(async () => afterSave(await api.patch(`/sessions/${session.id}`, to)));
  const resizeSession = (session, durationMinutes) =>
    action.run(async () => afterSave(await api.patch(`/sessions/${session.id}`, { durationMinutes })));

  const changeStatus = (session, status) =>
    action.run(async () => {
      await api.patch(`/sessions/${session.id}`, { status });
      reload();
    });

  async function deleteSession(session) {
    if (!window.confirm('Delete this session? This cannot be undone.')) return;
    if (await action.run(() => api.delete(`/sessions/${session.id}`))) {
      setPanel(null);
      reload();
    }
  }

  function openNew(date, startTime) {
    const day = date ?? (days.includes(data.today) ? data.today : days[0]);
    const firstWindow = windowsOn(day, data.availability)[0]; // default to the start of free time
    setPanel({ mode: 'new', defaults: { date: day, startTime: startTime ?? (firstWindow ? toHHMM(firstWindow.start) : '18:00') } });
  }

  function applied(result) {
    const next = result.sessions.find((s) => s.date >= data.today);
    if (next) setWeekStart(mondayOf(next.date));
    const plural = (n) => (n === 1 ? '' : 's');
    setNotice({
      kind: result.conflicts.length ? 'warn' : 'success',
      title: `Schedule built: ${result.createdCount} session${plural(result.createdCount)} added, ${result.removedCount} replaced.`,
      items: result.conflicts.map((c) => c.message),
    });
    reload();
  }

  return (
    <>
      <SchedulePlanner planId={plan.id} onApplied={applied} />

      <div className="toolbar">
        <div className="toolbar-group">
          <button type="button" className="btn btn-small" onClick={() => setWeekStart(addDaysISO(weekStart, -7))}>← Previous</button>
          <button type="button" className="btn btn-small" onClick={() => setWeekStart(mondayOf(data.today))}>This week</button>
          <button type="button" className="btn btn-small" onClick={() => setWeekStart(addDaysISO(weekStart, 7))}>Next →</button>
        </div>
        <h2 className="toolbar-title" aria-live="polite">{weekLabel}</h2>
        <div className="toolbar-group">
          <div className="toolbar-group" role="group" aria-label="View">
            <button type="button" className="btn btn-small" aria-pressed={view === 'week'} onClick={() => setView('week')}>Week</button>
            <button type="button" className="btn btn-small" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          </div>
          <button type="button" className="btn btn-primary btn-small" onClick={() => openNew()}>Add session</button>
        </div>
      </div>
      <p className="muted">
        {weekSessions.length === 0
          ? 'No sessions this week.'
          : `This week: ${weekSessions.length} session${weekSessions.length === 1 ? '' : 's'}, ${formatMinutes(plannedMinutes)} planned, ${formatMinutes(doneMinutes)} done.`}
      </p>

      {action.error && <ErrorMessage message={action.error} />}
      {notice && (
        <div className={`alert alert-${notice.kind}`} role="status">
          <p>{notice.title}</p>
          {notice.items.length > 0 && <ul>{notice.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          <button type="button" className="btn btn-small" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      {panelOpen && (
        <SessionPanel
          key={editing ? `s${editing.id}` : `n${panel.defaults.date}-${panel.defaults.startTime}`}
          session={editing}
          defaults={panel.defaults}
          subjects={data.subjects}
          tasks={data.tasks}
          onSave={(payload) => (editing ? saveEdit(editing.id, payload) : saveNew(payload))}
          onDelete={deleteSession}
          onClose={() => setPanel(null)}
        />
      )}

      {data.sessions.length === 0 && (
        <p className="muted">
          No study sessions yet. Use “Build a schedule” above to place your tasks automatically, or click an empty spot on the grid to add one yourself.
        </p>
      )}

      {view === 'week' ? (
        <>
          <p className="field-hint">
            Click an empty spot to add a session. Drag a session to move it, or drag its bottom edge to resize it.
            Click a session to edit it. On a touch screen, tap a session, or switch to the List view.
          </p>
          <WeekGrid
            days={days}
            sessions={weekSessions}
            lookups={lookups}
            availability={data.availability}
            planStart={plan.startDate}
            planEnd={plan.endDate}
            today={data.today}
            selectedId={editing?.id ?? null}
            onSelect={(session) => setPanel({ mode: 'edit', id: session.id })}
            onAddAt={openNew}
            onMove={moveSession}
            onResize={resizeSession}
          />
        </>
      ) : (
        <ScheduleList
          days={days}
          sessions={weekSessions}
          lookups={lookups}
          today={data.today}
          nowMinutes={data.nowMinutes}
          onSelect={(session) => setPanel({ mode: 'edit', id: session.id })}
          onStatus={changeStatus}
          busy={action.busy}
        />
      )}
    </>
  );
}