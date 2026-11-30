import { useState } from 'react';
import { api } from '../api/client.js';
import { localNowMinutes, localToday } from '../util/dates.js';
import { formatMinutes } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import { ErrorMessage } from './StateViews.jsx';

const clock = () => ({ today: localToday(), nowMinutes: localNowMinutes() });

// Preview, then apply, the built-in scheduler. Nothing changes until "Apply".
export default function SchedulePlanner({ planId, onApplied }) {
  const [preview, setPreview] = useState(null);
  const action = useAction();

  async function runPreview() {
    setPreview(null);
    await action.run(async () => setPreview(await api.post(`/plans/${planId}/schedule/preview`, clock())));
  }

  async function apply() {
    await action.run(async () => {
      const result = await api.post(`/plans/${planId}/schedule`, clock());
      setPreview(null);
      onApplied(result);
    });
  }

  return (
    <section className="card" aria-labelledby="planner-title">
      <div className="card-top">
        <div>
          <h2 id="planner-title">Build a schedule</h2>
          <p className="muted">
            The built-in scheduler places your unfinished tasks into your free time, earliest deadline first.
            It keeps sessions you moved, locked, started or finished.
          </p>
        </div>
        {!preview && (
          <button type="button" className="btn btn-primary" onClick={runPreview} disabled={action.busy}>
            {action.busy ? 'Working…' : 'Preview schedule'}
          </button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}

      {preview && (
        <div className="section">
          <p>
            {preview.proposed.length === 0
              ? 'There is nothing new to schedule.'
              : `Would add ${preview.proposed.length} session${preview.proposed.length === 1 ? '' : 's'} (${formatMinutes(preview.summary.totalMinutesScheduled)}).`}{' '}
            Keeps {preview.keptCount} session{preview.keptCount === 1 ? '' : 's'}, replaces {preview.wouldReplaceCount} unlocked one{preview.wouldReplaceCount === 1 ? '' : 's'}.
          </p>
          {preview.conflicts.length === 0 ? (
            <div className="alert alert-success" role="status"><p>Everything fits before its deadline.</p></div>
          ) : (
            <div className="alert alert-warn" role="status">
              <p>Some work will not fit:</p>
              <ul>
                {preview.conflicts.map((c, i) => <li key={`${c.type}-${c.taskId ?? i}`}>{c.message}</li>)}
              </ul>
            </div>
          )}
          <details>
            <summary>How this schedule is built</summary>
            <ul>{preview.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
          </details>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={apply} disabled={action.busy}>
              {action.busy ? 'Applying…' : 'Apply this schedule'}
            </button>
            <button type="button" className="btn" onClick={() => setPreview(null)} disabled={action.busy}>Discard preview</button>
          </div>
        </div>
      )}
    </section>
  );
}