import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import SubjectCard from '../components/SubjectCard.jsx';
import SubjectForm from '../components/SubjectForm.jsx';
import WorkloadCheck from '../components/WorkloadCheck.jsx';
import { localToday } from '../util/dates.js';
import { subjectInitial } from '../util/formDefaults.js';
import { useTitle } from '../util/useTitle.js';

export default function SubjectsPage() {
  const { plan } = useOutletContext();
  useTitle(`Subjects · ${plan.title}`);

  const load = useCallback(async () => {
    const [subjects, tasks, resources] = await Promise.all([
      api.get(`/plans/${plan.id}/subjects`),
      api.get(`/plans/${plan.id}/tasks`),
      api.get(`/plans/${plan.id}/resources`),
    ]);
    return { subjects: subjects.subjects, tasks: tasks.tasks, resources: resources.resources };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const [adding, setAdding] = useState(false);

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading subjects…" />;

  const today = localToday();
  const done = () => {
    setAdding(false);
    reload();
  };

  return (
    <>
      {data.subjects.length > 0 && <WorkloadCheck planId={plan.id} trigger={data} />}

      <div className="page-head">
        <h2>Subjects</h2>
        {!adding && (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>Add subject</button>
        )}
      </div>

      {adding && (
        <section className="card" aria-labelledby="new-subject">
          <h2 id="new-subject">New subject</h2>
          <SubjectForm
            initial={subjectInitial(null)}
            submitLabel="Add subject"
            onSubmit={(fields) => api.post(`/plans/${plan.id}/subjects`, fields)}
            onDone={done}
            onCancel={() => setAdding(false)}
          />
        </section>
      )}

      {data.subjects.length === 0 && !adding && (
        <EmptyState title="No subjects yet">
          <p>
            A subject is a course or topic you are studying. Add one, then list what you want to achieve in it
            (learning outcomes), the tasks to get there, and the resources you will use.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>Add your first subject</button>
        </EmptyState>
      )}

      {data.subjects.map((subject) => (
        <SubjectCard
          key={subject.id}
          subject={subject}
          tasks={data.tasks}
          resources={data.resources}
          today={today}
          reload={reload}
        />
      ))}
    </>
  );
}