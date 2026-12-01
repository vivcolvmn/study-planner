import { useCallback } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatRange } from '../util/dates.js';
import { useTitle } from '../util/useTitle.js';

const TABS = [
  { path: '', label: 'Overview', end: true },
  { path: 'subjects', label: 'Subjects & tasks' },
  { path: 'availability', label: 'Availability' },
  { path: 'schedule', label: 'Schedule' },
  { path: 'progress', label: 'Progress' },
  { path: 'ai-plan', label: 'AI plan' },
  { path: 'practice', label: 'Practice' },
  { path: 'suggestions', label: 'Suggestions' },
];

// Loads one plan and wraps its pages. Child pages read { plan, reload } from the outlet context.
export default function PlanLayout() {
  const { planId } = useParams();
  const load = useCallback(() => api.get(`/plans/${planId}`), [planId]);
  const { data, error, reload } = useLoad(load);
  useTitle(data?.plan.title ?? 'Plan');

  if (error?.status === 404) {
    return (
      <EmptyState title="Plan not found">
        <p>This plan does not exist, or it belongs to another account.</p>
        <Link to="/plans" className="btn btn-primary">Back to your plans</Link>
      </EmptyState>
    );
  }
  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading plan…" />;

  const { plan } = data;
  return (
    <>
      <p><Link to="/plans">← All plans</Link></p>
      <div className="page-head">
        <div>
          <h1>{plan.title}</h1>
          <p className="muted">{formatRange(plan.startDate, plan.endDate)}</p>
        </div>
        <StatusBadge status={plan.status} />
      </div>
      {TABS.length > 1 && (
        <nav className="tabs" aria-label="Plan sections">
          {TABS.map((tab) => (
            <NavLink key={tab.path} to={`/plans/${plan.id}${tab.path ? `/${tab.path}` : ''}`} end={tab.end}>
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
      <Outlet context={{ plan, reload }} />
    </>
  );
}