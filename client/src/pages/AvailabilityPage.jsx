import { useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import DateExceptions from '../components/DateExceptions.jsx';
import { ErrorMessage, Loading } from '../components/StateViews.jsx';
import WeeklyWindows from '../components/WeeklyWindows.jsx';
import WorkloadCheck from '../components/WorkloadCheck.jsx';
import { localToday } from '../util/dates.js';
import { useTitle } from '../util/useTitle.js';

export default function AvailabilityPage() {
  const { plan } = useOutletContext();
  useTitle(`Availability · ${plan.title}`);

  const load = useCallback(() => api.get(`/plans/${plan.id}/availability`), [plan.id]);
  const { data, error, reload } = useLoad(load);

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading your availability…" />;

  const windows = data.availability.filter((a) => a.kind === 'weekly');
  const exceptions = data.availability.filter((a) => a.kind === 'exception');

  return (
    <>
      <p className="muted">
        Tell the planner when you can study. It uses this, together with your deadlines, to build and check your schedule.
      </p>
      <WorkloadCheck planId={plan.id} trigger={data} />
      <WeeklyWindows planId={plan.id} windows={windows} reload={reload} />
      <DateExceptions planId={plan.id} entries={exceptions} today={localToday()} reload={reload} />
    </>
  );
}