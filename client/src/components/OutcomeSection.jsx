import { useState } from 'react';
import { api } from '../api/client.js';
import { formatDate } from '../util/dates.js';
import { outcomeInitial } from '../util/formDefaults.js';
import { priorityLabel } from '../util/labels.js';
import { useAction } from '../util/useAction.js';
import OutcomeForm from './OutcomeForm.jsx';
import { ErrorMessage } from './StateViews.jsx';

export default function OutcomeSection({ subject, reload }) {
  const [editing, setEditing] = useState(null); // 'new', or the id of the outcome being edited
  const action = useAction();
  const headingId = `outcomes-${subject.id}`;

  const done = () => {
    setEditing(null);
    reload();
  };

  async function remove(outcome) {
    const message = `Delete this outcome? Tasks and resources linked to it are kept but become unlinked.\n\n"${outcome.description}"`;
    if (!window.confirm(message)) return;
    if (await action.run(() => api.delete(`/outcomes/${outcome.id}`))) reload();
  }

  return (
    <section className="section" aria-labelledby={headingId}>
      <div className="section-head">
        <h3 id={headingId}>Learning outcomes</h3>
        {editing !== 'new' && (
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>Add outcome</button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}

      {editing === 'new' && (
        <OutcomeForm
          initial={outcomeInitial(null)}
          submitLabel="Add outcome"
          onSubmit={(fields) => api.post(`/subjects/${subject.id}/outcomes`, fields)}
          onDone={done}
          onCancel={() => setEditing(null)}
        />
      )}

      {subject.outcomes.length === 0 && editing !== 'new' && (
        <p className="muted">No outcomes yet. Say what you want to be able to do by the end, for example “Solve quadratic equations”.</p>
      )}

      <ul className="item-list">
        {subject.outcomes.map((outcome) => (
          <li key={outcome.id} className={editing === outcome.id ? undefined : 'item'}>
            {editing === outcome.id ? (
              <OutcomeForm
                initial={outcomeInitial(outcome)}
                submitLabel="Save outcome"
                onSubmit={(fields) => api.patch(`/outcomes/${outcome.id}`, fields)}
                onDone={done}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                <div className="item-main">
                  <span className="item-title">{outcome.description}</span>
                  <span className="badge">{priorityLabel(outcome.priority)} priority</span>
                </div>
                <p className="item-meta">
                  {outcome.targetDate ? `Target date: ${formatDate(outcome.targetDate)}` : 'No target date'}
                </p>
                <div className="item-actions">
                  <button type="button" className="btn btn-small" onClick={() => setEditing(outcome.id)}>Edit</button>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => remove(outcome)} disabled={action.busy}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}