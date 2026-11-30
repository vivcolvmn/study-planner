import { useCallback } from 'react';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import { localNowMinutes, localToday } from '../util/dates.js';
import { formatMinutes } from '../util/time.js';
import { ErrorMessage, Loading } from './StateViews.jsx';

function Result({ result }) {
  const { summary, conflicts } = result;
  if (summary.taskCount === 0) {
    return (
      <p className="muted">
        Nothing is left to schedule: your tasks are either finished or already covered by sessions you kept.
        Add tasks with deadlines and this check will tell you whether your free time is enough.
      </p>
    );
  }
  return (
    <>
      <p>
        {summary.taskCount} unfinished task{summary.taskCount === 1 ? '' : 's'} still need{summary.taskCount === 1 ? 's' : ''}{' '}
        <strong>{formatMinutes(summary.totalMinutesNeeded)}</strong> of study time that is not scheduled yet.
      </p>
      {conflicts.length === 0 ? (
        <div className="alert alert-success" role="status">
          <p>Your available time covers it. Everything fits before its deadline.</p>
        </div>
      ) : (
        <div className="alert alert-warn" role="status">
          <p>Some work will not fit:</p>
          <ul>
            {conflicts.map((c, i) => <li key={`${c.type}-${c.taskId ?? i}`}>{c.message}</li>)}
          </ul>
        </div>
      )}
      <p className="field-hint">This is a preview. Nothing changes until you build or edit a schedule.</p>
    </>
  );
}

// Asks the server whether the remaining work fits the available time before each deadline.
// `trigger` is anything that changes when the plan's data changes, which reruns the check.
export default function WorkloadCheck({ planId, trigger }) {
  const load = useCallback(
    () => api.post(`/plans/${planId}/schedule/preview`, { today: localToday(), nowMinutes: localNowMinutes() }),
    [planId],
  );
  const { data, error, reload } = useLoad(load, trigger);

  let body;
  if (error) {
    // A 409 here is a rule, such as an archived plan, not a failure.
    body = error.status === 409
      ? <p className="muted">{error.message}</p>
      : <ErrorMessage message={error.message} onRetry={reload} />;
  } else if (!data) {
    body = <Loading label="Checking your workload…" />;
  } else {
    body = <Result result={data} />;
  }

  return (
    <section className="card" aria-labelledby="workload-title">
      <h2 id="workload-title">Workload check</h2>
      {body}
    </section>
  );
}