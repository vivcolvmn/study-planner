import { useState } from 'react';
import { api } from '../api/client.js';
import { subjectInitial } from '../util/formDefaults.js';
import { useAction } from '../util/useAction.js';
import OutcomeSection from './OutcomeSection.jsx';
import ResourceSection from './ResourceSection.jsx';
import { ErrorMessage } from './StateViews.jsx';
import SubjectForm from './SubjectForm.jsx';
import TaskSection from './TaskSection.jsx';

export default function SubjectCard({ subject, tasks, resources, today, reload }) {
  const [editing, setEditing] = useState(false);
  const action = useAction();

  async function remove() {
    const message = `Delete "${subject.name}"? Its outcomes, tasks, resources and practice questions are deleted too. This cannot be undone.`;
    if (!window.confirm(message)) return;
    if (await action.run(() => api.delete(`/subjects/${subject.id}`))) reload();
  }

  if (editing) {
    return (
      <article className="card">
        <h2>Edit subject</h2>
        <SubjectForm
          initial={subjectInitial(subject)}
          submitLabel="Save subject"
          onSubmit={(fields) => api.patch(`/subjects/${subject.id}`, fields)}
          onDone={() => { setEditing(false); reload(); }}
          onCancel={() => setEditing(false)}
        />
      </article>
    );
  }

  return (
    <article className="card" aria-label={subject.name}>
      <div className="card-top">
        <div>
          <h2 className="subject-title">
            {subject.color && <span className="color-dot" style={{ background: subject.color }} aria-hidden="true" />}
            {subject.name}
          </h2>
          {subject.description && <p className="muted">{subject.description}</p>}
        </div>
        <div className="item-actions">
          <button type="button" className="btn btn-small" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" className="btn btn-small btn-danger" onClick={remove} disabled={action.busy}>Delete</button>
        </div>
      </div>
      {action.error && <ErrorMessage message={action.error} />}
      <OutcomeSection subject={subject} reload={reload} />
      <TaskSection subject={subject} tasks={tasks} resources={resources} today={today} reload={reload} />
      <ResourceSection subject={subject} resources={resources} reload={reload} />
    </article>
  );
}