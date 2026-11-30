import { PRIORITIES } from '../util/labels.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

export default function OutcomeForm({ initial, submitLabel, onSubmit, onDone, onCancel }) {
  const { values, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => (v.description.trim() ? {} : { description: 'Describe what you want to achieve.' }),
    onSubmit: (v) => onSubmit({
      description: v.description.trim(),
      priority: Number(v.priority),
      targetDate: v.targetDate || null,
    }),
    onDone,
  });

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      <TextField
        label="Learning outcome"
        value={values.description}
        onChange={change('description')}
        error={errors.description}
        maxLength={500}
        required
        hint={'For example: "Explain the stages of cellular respiration".'}
      />
      <div className="form-row">
        <SelectField label="Priority" value={values.priority} onChange={change('priority')} error={errors.priority} hint="Higher priority work is scheduled first.">
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </SelectField>
        <TextField label="Target date (optional)" type="date" value={values.targetDate} onChange={change('targetDate')} error={errors.targetDate} />
      </div>
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}