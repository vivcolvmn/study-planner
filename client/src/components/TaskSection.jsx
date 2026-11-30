import { useState } from 'react';
import { api } from '../api/client.js';
import { formatDate } from '../util/dates.js';
import { taskInitial } from '../util/formDefaults.js';
import { STATUS_OPTIONS } from '../util/labels.js';
import { formatMinutes } from '../util/time.js';
import { useAction } from '../util/useAction.js';
import { ErrorMessage } from './StateViews.jsx';
import StatusBadge from './StatusBadge.jsx';
import TaskForm from './TaskForm.jsx';

// What the learner is doing right now: null, { mode: 'new', parent }, or { mode: 'edit', task }.
const isEditing = (editing, task) => editing?.mode === 'edit' && editing.task.id === task.id;
const isAddingStepTo = (editing, task) => editing?.mode === 'new' && editing.parent?.id === task.id;

export default function TaskSection({ subject, tasks, resources, today, reload }) {
  const [editing, setEditing] = useState(null);
  const action = useAction();
  const headingId = `tasks-${subject.id}`;

  const mine = tasks.filter((t) => t.subjectId === subject.id);
  const topLevel = mine.filter((t) => t.parentTaskId === null);
  const stepsOf = (task) => mine.filter((t) => t.parentTaskId === task.id);
  const outcomeById = new Map(subject.outcomes.map((o) => [o.id, o]));
  const subjectResources = resources.filter((r) => r.subjectId === subject.id);
  const resourceById = new Map(subjectResources.map((r) => [r.id, r]));

  const done = () => {
    setEditing(null);
    reload();
  };
  const cancel = () => setEditing(null);

  async function changeStatus(task, status) {
    if (await action.run(() => api.patch(`/tasks/${task.id}`, { status }))) reload();
  }

  async function remove(task, stepCount) {
    const extra = stepCount ? ` Its ${stepCount} step${stepCount === 1 ? '' : 's'} will be deleted too.` : '';
    if (!window.confirm(`Delete "${task.title}"?${extra} This cannot be undone.`)) return;
    if (await action.run(() => api.delete(`/tasks/${task.id}`))) reload();
  }

  function renderForm(parent, task) {
    return (
      <TaskForm
        initial={taskInitial(task ?? null)}
        outcomes={subject.outcomes}
        resources={subjectResources}
        parent={parent}
        hasSteps={task ? stepsOf(task).length > 0 : false}
        submitLabel={task ? 'Save changes' : parent ? 'Add step' : 'Add task'}
        onSubmit={(fields) =>
          task
            ? api.patch(`/tasks/${task.id}`, fields)
            : api.post(`/subjects/${subject.id}/tasks`, parent ? { ...fields, parentTaskId: parent.id } : fields)}
        onDone={done}
        onCancel={cancel}
      />
    );
  }

  function renderTask(task, parent) {
    if (isEditing(editing, task)) return <li key={task.id}>{renderForm(parent, task)}</li>;

    const steps = stepsOf(task);
    const isContainer = steps.length > 0;
    const stepsDone = steps.filter((s) => s.status === 'complete').length;
    const derived = !isContainer
      ? task.status
      : stepsDone === steps.length
        ? 'complete'
        : steps.some((s) => s.status !== 'not_started') ? 'in_progress' : 'not_started';
    const overdue = !isContainer && task.status !== 'complete' && task.deadline && task.deadline < today;

    const outcome = outcomeById.get(task.outcomeId);
    const linked = task.resourceIds.map((id) => resourceById.get(id)?.title).filter(Boolean);
    const meta = [
      isContainer
        ? `${stepsDone} of ${steps.length} steps done · ${formatMinutes(steps.reduce((n, s) => n + s.estimatedMinutes, 0))} in total`
        : formatMinutes(task.estimatedMinutes),
      task.deadline ? `Due ${formatDate(task.deadline)}` : null,
      outcome ? `Outcome: ${outcome.description}` : null,
      linked.length ? `Resources: ${linked.join(', ')}` : null,
    ].filter(Boolean).join(' · ');

    return (
      <li key={task.id} className="item">
        <div className="item-main">
          <span>
            <span className="item-title">{task.title}</span>
            {overdue && <span className="badge badge-overdue">Overdue</span>}
          </span>
          {isContainer ? (
            <StatusBadge status={derived} />
          ) : (
            <select
              className="status-select"
              aria-label={`Status of ${task.title}`}
              value={task.status}
              onChange={(event) => changeStatus(task, event.target.value)}
              disabled={action.busy}
            >
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          )}
        </div>
        <p className="item-meta">{meta}</p>
        {task.notes && <p className="item-meta">{task.notes}</p>}
        <div className="item-actions">
          <button type="button" className="btn btn-small" onClick={() => setEditing({ mode: 'edit', task })}>Edit</button>
          {!parent && (
            <button type="button" className="btn btn-small" onClick={() => setEditing({ mode: 'new', parent: task })}>Add step</button>
          )}
          <button type="button" className="btn btn-small btn-danger" onClick={() => remove(task, steps.length)} disabled={action.busy}>Delete</button>
        </div>
        {(isContainer || isAddingStepTo(editing, task)) && (
          <ul className="subitems">
            {steps.map((step) => renderTask(step, task))}
            {isAddingStepTo(editing, task) && <li>{renderForm(task, null)}</li>}
          </ul>
        )}
      </li>
    );
  }

  const addingTopLevel = editing?.mode === 'new' && !editing.parent;
  return (
    <section className="section" aria-labelledby={headingId}>
      <div className="section-head">
        <h3 id={headingId}>Tasks</h3>
        {!addingTopLevel && (
          <button type="button" className="btn btn-small" onClick={() => setEditing({ mode: 'new', parent: null })}>Add task</button>
        )}
      </div>
      {action.error && <ErrorMessage message={action.error} />}
      {addingTopLevel && renderForm(null, null)}

      {topLevel.length === 0 && !addingTopLevel && (
        <p className="muted">No tasks yet. Add the things you need to do for this subject, with a time estimate and a deadline.</p>
      )}
      <ul className="item-list">{topLevel.map((task) => renderTask(task, null))}</ul>
    </section>
  );
}