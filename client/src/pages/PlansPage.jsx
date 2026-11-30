import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import PlanForm from '../components/PlanForm.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { addDaysISO, formatRange, localToday } from '../util/dates.js';
import { useTitle } from '../util/useTitle.js';

function newPlanDefaults() {
  const today = localToday();
  return { title: '', description: '', startDate: today, endDate: addDaysISO(today, 14), status: 'active' };
}

export default function PlansPage() {
  useTitle('Your plans');
  const load = useCallback(() => api.get('/plans'), []);
  const { data, error, reload } = useLoad(load);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  async function createPlan(values) {
    const { plan } = await api.post('/plans', values);
    navigate(`/plans/${plan.id}`);
  }

  const plans = data?.plans ?? [];
  return (
    <>
      <div className="page-head">
        <h1>Your study plans</h1>
        {!creating && (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>New plan</button>
        )}
      </div>

      {creating && (
        <section className="card" aria-labelledby="new-plan">
          <h2 id="new-plan">New plan</h2>
          <PlanForm initial={newPlanDefaults()} submitLabel="Create plan" onSubmit={createPlan} onCancel={() => setCreating(false)} />
        </section>
      )}

      {error && <ErrorMessage message={error.message} onRetry={reload} />}
      {!data && !error && <Loading label="Loading your plans…" />}

      {data && plans.length === 0 && !creating && (
        <EmptyState title="No study plans yet">
          <p>A plan holds your subjects, tasks, deadlines and study schedule. Create your first one to get started.</p>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Create your first plan</button>
        </EmptyState>
      )}

      {plans.length > 0 && (
        <ul className="card-grid">
          {plans.map((plan) => (
            <li key={plan.id}>
              <Link to={`/plans/${plan.id}`} className="card card-link">
                <div className="card-top">
                  <h2>{plan.title}</h2>
                  <StatusBadge status={plan.status} />
                </div>
                <p className="muted">{formatRange(plan.startDate, plan.endDate)}</p>
                <p className="muted">
                  {plan.subjectCount === 0
                    ? 'No subjects yet'
                    : `${plan.subjectCount} subject${plan.subjectCount === 1 ? '' : 's'}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}