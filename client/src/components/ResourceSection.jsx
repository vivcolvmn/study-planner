import { useState } from 'react';
import { api } from '../api/client.js';
import { resourceInitial } from '../util/formDefaults.js';
import { resourceTypeLabel } from '../util/labels.js';
import { formatMinutes } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import ResourceForm from './ResourceForm.jsx';
import { ErrorMessage } from './StateViews.jsx';

export default function ResourceSection({ subject, resources, reload }) {
  const [editing, setEditing] = useState(null); // 'new', or the id of the resource being edited
  const action = useAction();
  const headingId = `resources-${subject.id}`;
  const mine = resources.filter((r) => r.subjectId === subject.id);
  const outcomeById = new Map(subject.outcomes.map((o) => [o.id, o]));

  const done = () => {
    setEditing(null);
    reload();
  };

  async function remove(resource) {
    if (!window.confirm(`Delete "${resource.title}"? It is removed from any task that uses it.`)) return;
    if (await action.run(() => api.delete(`/resources/${resource.id}`))) reload();
  }

  return (
    <section className="section" aria-labelledby={headingId}>
      <div className="section-head">
        <h3 id={headingId}>Resources</h3>
        {editing !== 'new' && (
          <button type="button" className="btn btn-small" onClick={() => setEditing('new')}>Add resource</button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}

      {editing === 'new' && (
        <ResourceForm
          initial={resourceInitial(null)}
          outcomes={subject.outcomes}
          submitLabel="Add resource"
          onSubmit={(fields) => api.post(`/subjects/${subject.id}/resources`, fields)}
          onDone={done}
          onCancel={() => setEditing(null)}
        />
      )}

      {mine.length === 0 && editing !== 'new' && (
        <p className="muted">No resources yet. Add readings, videos, notes or exercises you plan to use.</p>
      )}

      <ul className="item-list">
        {mine.map((resource) => (
          <li key={resource.id} className={editing === resource.id ? undefined : 'item'}>
            {editing === resource.id ? (
              <ResourceForm
                initial={resourceInitial(resource)}
                outcomes={subject.outcomes}
                submitLabel="Save resource"
                onSubmit={(fields) => api.patch(`/resources/${resource.id}`, fields)}
                onDone={done}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <>
                <div className="item-main">
                  <span className="item-title">
                    {resource.url ? (
                      <a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title}</a>
                    ) : resource.title}
                  </span>
                  <span className="badge">{resourceTypeLabel(resource.type)}</span>
                </div>
                <p className="item-meta">
                  {[
                    resource.estimatedMinutes ? formatMinutes(resource.estimatedMinutes) : null,
                    outcomeById.get(resource.outcomeId) ? `Outcome: ${outcomeById.get(resource.outcomeId).description}` : null,
                  ].filter(Boolean).join(' · ') || 'No estimate or outcome'}
                </p>
                {resource.notes && <p className="item-meta">{resource.notes}</p>}
                <div className="item-actions">
                  <button type="button" className="btn btn-small" onClick={() => setEditing(resource.id)}>Edit</button>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => remove(resource)} disabled={action.busy}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}