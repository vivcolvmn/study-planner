import { useCallback, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import AIStatusNotice from '../components/AIStatusNotice.jsx';
import { TextField } from '../components/Fields.jsx';
import ProposalDetail from '../components/ProposalDetail.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import { localNowMinutes, localToday } from '../util/dates.js';
import { proposalStatus } from '../util/proposalStatus.js';
import { formatMinutes } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import { useTitle } from '../util/useTitle.js';

export default function AIPlanPage() {
  const { plan } = useOutletContext();
  useTitle(`AI plan · ${plan.title}`);

  const load = useCallback(async () => {
    const [status, generations, tasks, resources] = await Promise.all([
      api.get('/ai/status'),
      api.get(`/plans/${plan.id}/ai/generations`),
      api.get(`/plans/${plan.id}/tasks`),
      api.get(`/plans/${plan.id}/resources`),
    ]);
    return { status, generations: generations.generations, tasks: tasks.tasks, resources: resources.resources };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const [selectedId, setSelectedId] = useState(null);
  const [version, setVersion] = useState(0);
  const [guidance, setGuidance] = useState('');
  const action = useAction();

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading AI proposals…" />;

  const { generations } = data;
  const defaultId = (generations.find((g) => g.reviewStatus === 'pending') ?? generations[0])?.id ?? null;
  const activeId = generations.some((g) => g.id === selectedId) ? selectedId : defaultId;
  const changed = () => { setVersion((v) => v + 1); reload(); };

  async function generate(event) {
    event.preventDefault();
    await action.run(async () => {
      const { generation } = await api.post(`/plans/${plan.id}/ai/plan`, {
        today: localToday(),
        nowMinutes: localNowMinutes(),
        guidance: guidance.trim(),
      });
      setSelectedId(generation.id);
    });
    reload(); // a failed attempt is recorded too
  }

  return (
    <>
      <p className="muted">
        The AI proposes a study schedule from your tasks, deadlines and free time. You review it first: nothing changes
        until you accept.
      </p>
      <AIStatusNotice status={data.status} />

      <section className="card" aria-labelledby="generate-title">
        <h2 id="generate-title">Ask for a new proposal</h2>
        <p className="muted">
          It needs tasks with time estimates (<Link to={`/plans/${plan.id}/subjects`}>Subjects &amp; tasks</Link>) and
          your study times (<Link to={`/plans/${plan.id}/availability`}>Availability</Link>).
        </p>
        <form onSubmit={generate} noValidate>
          <TextField
            label="Preferences (optional)"
            multiline
            value={guidance}
            onChange={(event) => setGuidance(event.target.value)}
            maxLength={500}
            hint="For example: “Prefer sessions of 45 minutes or less” or “Leave a review session before each deadline”."
          />
          {action.error && <ErrorMessage message={action.error} />}
          <button type="submit" className="btn btn-primary" disabled={action.busy || !data.status.configured}>
            {action.busy ? 'Generating…' : 'Generate a proposal'}
          </button>
          {action.busy && <Loading label="Asking the AI. This can take up to a minute." />}
        </form>
      </section>

      {generations.length === 0 ? (
        <EmptyState title="No proposals yet">
          <p>Generate your first proposal above. It appears here for you to review, accept or reject.</p>
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="history-title">
            <h2 id="history-title">Your proposals</h2>
            <ul className="item-list">
              {generations.map((g) => {
                const status = proposalStatus(g);
                const s = g.summary;
                return (
                  <li key={g.id} className={`item${g.id === activeId ? ' selected' : ''}`}>
                    <div className="item-main">
                      <span>
                        <span className="item-title">{new Date(g.createdAt).toLocaleString()}</span>
                        <span className={`badge badge-${status.cls}`}>{status.label}</span>
                      </span>
                      <button type="button" className="btn btn-small" aria-current={g.id === activeId ? 'true' : undefined} onClick={() => setSelectedId(g.id)}>
                        {g.id === activeId ? 'Viewing' : 'View'}
                      </button>
                    </div>
                    <p className="item-meta">
                      {g.provider === 'fake' ? 'Demo generator' : `${g.provider} · ${g.model}`}
                      {s ? ` · ${s.aiSessionCount + s.fillSessionCount} sessions, ${formatMinutes(s.aiMinutes + s.fillMinutes)}` : ''}
                      {g.status === 'error' && g.errorMessage ? ` · ${g.errorMessage}` : ''}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          {activeId && (
            <ProposalDetail
              key={activeId}
              id={activeId}
              plan={plan}
              tasks={data.tasks}
              resources={data.resources}
              refreshKey={version}
              onChanged={changed}
            />
          )}
        </>
      )}
    </>
  );
}