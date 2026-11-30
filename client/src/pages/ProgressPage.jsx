import { useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import ProgressBar from '../components/ProgressBar.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import { formatDate, localNowMinutes, localToday } from '../util/dates.js';
import { formatMinutes, formatTime } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import { useTitle } from '../util/useTitle.js';

const SESSION_DATE = { weekday: 'short', month: 'short', day: 'numeric' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const dueIn = (days) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`);

export default function ProgressPage() {
  const { plan } = useOutletContext();
  useTitle(`Progress · ${plan.title}`);

  const load = useCallback(async () => {
    const clock = `today=${localToday()}&nowMinutes=${localNowMinutes()}`;
    const [report, tasks] = await Promise.all([
      api.get(`/plans/${plan.id}/progress?${clock}`),
      api.get(`/plans/${plan.id}/tasks`),
    ]);
    return { report, titles: new Map(tasks.tasks.map((t) => [t.id, t.title])) };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const action = useAction();

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading your progress…" />;

  const { report, titles } = data;
  const { overall, subjects, attention, sessions, timeline } = report;

  if (overall.taskCount === 0 && sessions.total === 0) {
    return (
      <EmptyState title="Nothing to track yet">
        <p>Progress appears here once you have tasks and study sessions. Start by adding your subjects and tasks.</p>
        <Link to={`/plans/${plan.id}/subjects`} className="btn btn-primary">Add subjects and tasks</Link>
      </EmptyState>
    );
  }

  const sessionName = (s) => s.taskIds.map((id) => titles.get(id)).filter(Boolean).join(', ') || 'Study session';
  const sessionWhen = (s) => `${formatDate(s.date, SESSION_DATE)}, ${formatTime(s.startTime)} · ${formatMinutes(s.durationMinutes)}`;
  const markComplete = (session) =>
    action.run(async () => {
      await api.patch(`/sessions/${session.id}`, { status: 'complete' });
      reload();
    });
  const scheduleLink = (date) => `/plans/${plan.id}/schedule?date=${date}`;

  const needsAttention =
    attention.overdueTasks.length + attention.upcomingTasks.length +
    attention.missedSessions.length + attention.upcomingSessions.length;

  return (
    <>
      <section className="card" aria-labelledby="overall-title">
        <h2 id="overall-title">Overall progress</h2>
        {overall.percentComplete === null ? (
          <p className="muted">There are no tasks to measure yet.</p>
        ) : (
          <>
            <p className="big-number">{overall.percentComplete}%</p>
            <progress value={overall.percentComplete} max="100" aria-label={`Overall progress: ${overall.percentComplete}% complete`} />
            <p className="muted">
              {overall.complete} of {plural(overall.taskCount, 'task')} complete · {formatMinutes(overall.completedMinutes)} of {formatMinutes(overall.totalMinutes)} done.
              Percentages are weighted by estimated time.
            </p>
          </>
        )}
        <p>Tasks: {overall.inProgress} in progress, {overall.notStarted} not started.</p>
        <hr />
        <p>
          Study sessions: {sessions.complete} of {sessions.total} complete · {formatMinutes(sessions.completedMinutes)} studied of {formatMinutes(sessions.plannedMinutes)} planned
          {sessions.missed > 0 && <> · <strong>{sessions.missed} missed</strong></>}.
        </p>
      </section>

      <section className="card" aria-labelledby="attention-title">
        <h2 id="attention-title">Needs attention</h2>
        {action.error && <ErrorMessage message={action.error} />}
        {needsAttention === 0 && <p className="muted">All clear. Nothing is overdue and nothing is due in the next 7 days.</p>}

        {attention.overdueTasks.length > 0 && (
          <div className="section">
            <h3>Overdue tasks</h3>
            <ul className="item-list">
              {attention.overdueTasks.map((t) => (
                <li key={t.id} className="item">
                  <div className="item-main">
                    <span className="item-title">{t.title}</span>
                    <span className="badge badge-overdue">{plural(t.daysOverdue, 'day')} overdue</span>
                  </div>
                  <p className="item-meta">Due {formatDate(t.deadline)} · {formatMinutes(t.estimatedMinutes)}</p>
                </li>
              ))}
            </ul>
            <Link to={`/plans/${plan.id}/subjects`}>Open tasks</Link>
          </div>
        )}

        {attention.upcomingTasks.length > 0 && (
          <div className="section">
            <h3>Due in the next 7 days</h3>
            <ul className="item-list">
              {attention.upcomingTasks.map((t) => (
                <li key={t.id} className="item">
                  <div className="item-main">
                    <span className="item-title">{t.title}</span>
                    <span className="badge">Due {dueIn(t.daysUntilDue)}</span>
                  </div>
                  <p className="item-meta">{formatDate(t.deadline)} · {formatMinutes(t.estimatedMinutes)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {attention.missedSessions.length > 0 && (
          <div className="section">
            <h3>Missed sessions</h3>
            <ul className="item-list">
              {attention.missedSessions.map((s) => (
                <li key={s.id} className="item">
                  <div className="item-main">
                    <span className="item-title">{sessionName(s)}</span>
                    <span className="badge badge-overdue">Missed</span>
                  </div>
                  <p className="item-meta">{sessionWhen(s)}</p>
                  <div className="item-actions">
                    <button type="button" className="btn btn-small" onClick={() => markComplete(s)} disabled={action.busy}>I did this: mark complete</button>
                    <Link className="btn btn-small" to={scheduleLink(s.date)}>Reschedule</Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {attention.upcomingSessions.length > 0 && (
          <div className="section">
            <h3>Coming up</h3>
            <ul className="item-list">
              {attention.upcomingSessions.map((s) => (
                <li key={s.id} className="item">
                  <div className="item-main">
                    <span className="item-title">{sessionName(s)}</span>
                    <Link to={scheduleLink(s.date)}>View in schedule</Link>
                  </div>
                  <p className="item-meta">{sessionWhen(s)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="subjects-title">
        <h2 id="subjects-title">By subject and learning outcome</h2>
        {subjects.length === 0 && <p className="muted">Add subjects to see progress for each one.</p>}
        {subjects.map((subject) => (
          <article key={subject.id} className="card" aria-label={subject.name}>
            <h3 className="subject-title">
              {subject.color && <span className="color-dot" style={{ background: subject.color }} aria-hidden="true" />}
              {subject.name}
            </h3>
            <ProgressBar label="Subject" percent={subject.percentComplete} />
            {subject.outcomes.length === 0 && <p className="muted">No learning outcomes yet.</p>}
            {subject.outcomes.map((outcome) => (
              <div key={outcome.id} className="section">
                <div className="item-main">
                  <span className="item-title">{outcome.description}</span>
                  {outcome.overdue && <span className="badge badge-overdue">Past target date</span>}
                </div>
                <ProgressBar label="Outcome" percent={outcome.percentComplete} />
                <p className="item-meta">
                  {outcome.targetDate ? `Target ${formatDate(outcome.targetDate)} · ` : ''}
                  {outcome.complete} of {plural(outcome.taskCount, 'task')} complete
                </p>
              </div>
            ))}
          </article>
        ))}
      </section>

      <section className="card" aria-labelledby="timeline-title">
        <h2 id="timeline-title">Study time by week</h2>
        {timeline.length === 0 ? (
          <p className="muted">No study sessions yet. Build a schedule to see planned and completed time.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th scope="col">Week of</th><th scope="col">Planned</th><th scope="col">Completed</th><th scope="col">Progress</th></tr>
              </thead>
              <tbody>
                {timeline.map((week) => (
                  <tr key={week.weekStart}>
                    <th scope="row">{formatDate(week.weekStart)}</th>
                    <td>{formatMinutes(week.plannedMinutes)}</td>
                    <td>{formatMinutes(week.completedMinutes)}</td>
                    <td>
                      <progress
                        value={week.completedMinutes}
                        max={week.plannedMinutes}
                        aria-label={`Week of ${formatDate(week.weekStart)}: ${formatMinutes(week.completedMinutes)} of ${formatMinutes(week.plannedMinutes)}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}