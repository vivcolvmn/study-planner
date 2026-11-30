import { STATUS_OPTIONS, resourceTypeLabel } from '../util/labels.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

// For tasks and for steps (subtasks). `parent` is set for steps. `hasSteps` is true when this
// task already has steps, in which case its own estimate is ignored by schedules.
export default function TaskForm({ initial, outcomes, resources, parent, hasSteps, submitLabel, onSubmit, onDone, onCancel }) {
  const { values, set, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => {
      const found = {};
      if (!v.title.trim()) found.title = 'Title is required.';
      const minutes = Number(v.estimatedMinutes);
      if (v.estimatedMinutes === '' || !Number.isInteger(minutes)) {
        found.estimatedMinutes = 'Enter the estimate in whole minutes.';
      } else if (minutes < 5 || minutes > 1440) {
        found.estimatedMinutes = 'Use between 5 minutes and 24 hours (1440 minutes).';
      }
      return found;
    },
    onSubmit: (v) => onSubmit({
      title: v.title.trim(),
      notes: v.notes.trim(),
      estimatedMinutes: Number(v.estimatedMinutes),
      deadline: v.deadline || null,
      status: v.status,
      outcomeId: v.outcomeId ? Number(v.outcomeId) : null,
      resourceIds: v.resourceIds,
    }),
    onDone,
  });

  const toggleResource = (id) =>
    set('resourceIds', values.resourceIds.includes(id)
      ? values.resourceIds.filter((x) => x !== id)
      : [...values.resourceIds, id]);

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      <TextField label={parent ? 'Step title' : 'Task title'} value={values.title} onChange={change('title')} error={errors.title} maxLength={160} required />
      <TextField label="Notes (optional)" multiline value={values.notes} onChange={change('notes')} error={errors.notes} maxLength={2000} />
      <div className="form-row">
        <TextField
          label="Estimated minutes"
          type="number"
          inputMode="numeric"
          min="5"
          max="1440"
          step="5"
          value={values.estimatedMinutes}
          onChange={change('estimatedMinutes')}
          error={errors.estimatedMinutes}
          hint={hasSteps ? "This task has steps, so schedules use the steps' estimates instead." : 'How long you expect it to take.'}
        />
        <TextField
          label="Deadline (optional)"
          type="date"
          value={values.deadline}
          onChange={change('deadline')}
          error={errors.deadline}
          hint={parent ? "Leave blank to use the parent task's deadline." : "Leave blank to use the outcome's target date, or the plan's end date."}
        />
      </div>
      <div className="form-row">
        <SelectField label="Status" value={values.status} onChange={change('status')} error={errors.status}>
          {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </SelectField>
        <SelectField label="Learning outcome (optional)" value={values.outcomeId} onChange={change('outcomeId')} error={errors.outcomeId}>
          <option value="">{parent ? 'Same as the parent task' : 'None'}</option>
          {outcomes.map((o) => <option key={o.id} value={o.id}>{o.description}</option>)}
        </SelectField>
      </div>
      {resources.length > 0 ? (
        <fieldset className="fieldset">
          <legend>Resources to use (optional)</legend>
          {resources.map((r) => (
            <label key={r.id} className="check">
              <input type="checkbox" checked={values.resourceIds.includes(r.id)} onChange={() => toggleResource(r.id)} />
              <span>{r.title} <span className="muted">({resourceTypeLabel(r.type)})</span></span>
            </label>
          ))}
          {errors.resourceIds && <p className="field-error">{errors.resourceIds}</p>}
        </fieldset>
      ) : (
        <p className="field-hint">Add resources to this subject and you can link them to tasks here.</p>
      )}
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}