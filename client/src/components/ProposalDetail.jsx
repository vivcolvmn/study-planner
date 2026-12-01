import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import { formatDate, localNowMinutes, localToday } from '../util/dates.js';
import { proposalStatus } from '../util/proposalStatus.js';
import { endTimeOf } from '../util/sessionView.js';
import { formatMinutes, formatTime } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import FeedbackBox from './FeedbackBox.jsx';
import { ErrorMessage, Loading } from './StateViews.jsx';

const DAY = { weekday: 'long', month: 'long', day: 'numeric' };
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const TIME_OK = /^([01]\d|2[0-3]):[0-5]\d$/;

// Rejected items can be malformed, so only format what looks valid.
function whenText(session) {
  if (!session || !DATE_OK.test(session.date ?? '') || !TIME_OK.test(session.startTime ?? '')) return null;
  return `${formatDate(session.date)} at ${formatTime(session.startTime)}`;
}

export default function ProposalDetail({ id, plan, tasks, resources, refreshKey, onChanged }) {
  const load = useCallback(() => api.get(`/ai/generations/${id}`), [id]);
  const { data, error, reload } = useLoad(load, refreshKey);
  const action = useAction();
  const [result, setResult] = useState(null);

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading proposal…" />;

  const g = data.generation;
  const status = proposalStatus(g);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const resourceById = new Map(resources.map((r) => [r.id, r]));
  const names = (ids, lookup) => ids.map((x) => lookup.get(x)?.title).filter(Boolean);
  const who = g.provider === 'fake' ? 'the offline demo generator' : `${g.provider} (${g.model})`;
  const header = (
    <div className="card-top">
      <div>
        <h2>Proposal from {who}</h2>
        <p className="muted">
          {new Date(g.createdAt).toLocaleString()}
          {g.durationMs ? ` · took ${(g.durationMs / 1000).toFixed(1)} seconds` : ''}
        </p>
      </div>
      <span className={`badge badge-${status.cls}`}>{status.label}</span>
    </div>
  );

  if (g.status === 'error') {
    return (
      <section className="card">
        {header}
        <div className="alert alert-error" role="alert">
          <p>This request failed, so nothing was proposed: {g.errorMessage}</p>
        </div>
      </section>
    );
  }

  const { output } = g;
  const sessions = output.sessions;
  const byDay = new Map();
  for (const s of sessions) {
    if (!byDay.has(s.date)) byDay.set(s.date, []);
    byDay.get(s.date).push(s);
  }
  const pending = g.reviewStatus === 'pending';
  const summary = output.summary;
  const inputs = g.inputs ?? {};

  async function accept() {
    const ok = await action.run(async () => {
      setResult(await api.post(`/ai/generations/${id}/accept`, { today: localToday(), nowMinutes: localNowMinutes() }));
    });
    if (ok) onChanged();
  }

  async function reject() {
    if (!window.confirm('Reject this proposal? Your current schedule stays as it is.')) return;
    if (await action.run(() => api.post(`/ai/generations/${id}/reject`))) onChanged();
  }

  return (
    <>
      <section className="card">
        {header}
        {result && (
          <div className="alert alert-success" role="status">
            <p>
              Accepted: {result.createdCount} session{result.createdCount === 1 ? '' : 's'} added,{' '}
              {result.removedCount} replaced.{' '}
              {sessions.length > 0 && (
                <Link to={`/plans/${plan.id}/schedule?date=${sessions[0].date}`}>View them in the schedule</Link>
              )}
            </p>
          </div>
        )}
        <p>
          {sessions.length === 0
            ? 'The proposal contains no sessions.'
            : `${sessions.length} session${sessions.length === 1 ? '' : 's'} covering ${formatMinutes(summary.aiMinutes + summary.fillMinutes)} of the ${formatMinutes(summary.totalMinutesNeeded)} still to schedule.`}
        </p>
        <p className="item-meta">
          {summary.aiSessionCount} from the AI · {summary.fillSessionCount} added by the built-in scheduler ·{' '}
          {summary.rejectedCount} removed by the checks · {summary.warningCount} warning{summary.warningCount === 1 ? '' : 's'}
        </p>

        {output.conflicts.length > 0 && (
          <div className="alert alert-warn" role="status">
            <p>Some work will not fit:</p>
            <ul>{output.conflicts.map((c, i) => <li key={`${c.type}-${c.taskId ?? i}`}>{c.message}</li>)}</ul>
          </div>
        )}
        {output.risks.length > 0 && (
          <div className="alert alert-warn" role="status">
            <p>The AI flagged:</p>
            <ul>{output.risks.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="assumptions-title">
        <h3 id="assumptions-title">Assumptions behind this plan</h3>
        <p className="muted">What the AI said it assumed:</p>
        <ul className="plain-list">{g.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        <p className="muted">What this app did to check and complete the proposal:</p>
        <ul className="plain-list">{output.systemNotes.map((n) => <li key={n}>{n}</li>)}</ul>
      </section>

      <section className="card" aria-labelledby="sessions-title">
        <h3 id="sessions-title">Proposed sessions</h3>
        {sessions.length === 0 && <p className="muted">Nothing to show.</p>}
        {[...byDay].map(([day, list]) => (
          <div key={day} className="section">
            <h4>{formatDate(day, DAY)}</h4>
            <ul className="item-list">
              {list.map((s) => {
                const taskNames = names(s.taskIds, taskById);
                const resourceNames = names(s.resourceIds, resourceById);
                return (
                  <li key={`${s.date}-${s.startTime}`} className="item">
                    <div className="item-main">
                      <span>
                        <span className="item-title">{formatTime(s.startTime)} – {formatTime(endTimeOf(s))}</span>
                        <span className="muted">{formatMinutes(s.durationMinutes)}</span>
                      </span>
                      <span className="badge">{s.source === 'ai' ? 'AI' : 'Scheduler'}</span>
                    </div>
                    <p>{s.focus ?? (taskNames.join(', ') || 'Study session')}</p>
                    <p className="item-meta">
                      {[taskNames.length ? `Tasks: ${taskNames.join(', ')}` : null, resourceNames.length ? `Resources: ${resourceNames.join(', ')}` : null]
                        .filter(Boolean).join(' · ')}
                    </p>
                    {s.rationale && <p className="item-meta">Why: {s.rationale}</p>}
                    {s.warnings.map((w) => <p key={w.message} className="item-meta warn-text">Heads up: {w.message}</p>)}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {output.rejected.length > 0 && (
          <details>
            <summary>{output.rejected.length} proposed session{output.rejected.length === 1 ? ' was' : 's were'} removed by the checks</summary>
            <ul className="plain-list">
              {output.rejected.map((r) => (
                <li key={r.index}>
                  {[whenText(r.session), typeof r.session?.focus === 'string' ? `“${r.session.focus}”` : null].filter(Boolean).join(': ') || 'A session'}
                  {' '}was removed. {r.reason}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {pending && sessions.length > 0 && (
        <section className="card" aria-labelledby="decision-title">
          <h3 id="decision-title">Your decision</h3>
          <p>
            Accepting replaces your unlocked, unstarted sessions with this proposal. Sessions you moved, added, started
            or finished are kept. After accepting you can still drag, resize or delete any session on the Schedule tab.
          </p>
          {action.error && <ErrorMessage message={action.error} />}
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={accept} disabled={action.busy}>
              {action.busy ? 'Working…' : 'Accept this proposal'}
            </button>
            <button type="button" className="btn" onClick={reject} disabled={action.busy}>Reject</button>
          </div>
        </section>
      )}
      {pending && sessions.length === 0 && (
        <section className="card">
          <p>There is nothing to accept. Reject this proposal and try again after changing your tasks or availability.</p>
          {action.error && <ErrorMessage message={action.error} />}
          <button type="button" className="btn" onClick={reject} disabled={action.busy}>Reject</button>
        </section>
      )}

      <section className="card" aria-labelledby="given-title">
        <h3 id="given-title">How this was made</h3>
        <details>
          <summary>What the AI was given</summary>
          <p className="muted">
            Only plan, subject, outcome, task and resource titles, dates, estimates and your free time were sent. No name or email.
          </p>
          <ul className="plain-list">
            <li>{inputs.tasks?.length ?? 0} unfinished task{inputs.tasks?.length === 1 ? '' : 's'}</li>
            <li>{inputs.resources?.length ?? 0} resource{inputs.resources?.length === 1 ? '' : 's'}</li>
            <li>Free time on {inputs.freeWindows?.length ?? 0} day{inputs.freeWindows?.length === 1 ? '' : 's'}</li>
            <li>{inputs.learnerCorrections?.length ?? 0} earlier correction{inputs.learnerCorrections?.length === 1 ? '' : 's'} from you</li>
            {inputs.guidance && <li>Your preferences: “{inputs.guidance}”</li>}
          </ul>
          <pre className="pre-json">{JSON.stringify(inputs, null, 2)}</pre>
        </details>
        <FeedbackBox kind="generation" id={g.id} existing={g.myFeedback} onSaved={onChanged} />
      </section>
    </>
  );
}