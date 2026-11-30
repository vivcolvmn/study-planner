import { RESOURCE_TYPES } from '../util/labels.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ResourceForm({ initial, outcomes, submitLabel, onSubmit, onDone, onCancel }) {
  const { values, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => {
      const found = {};
      if (!v.title.trim()) found.title = 'Title is required.';
      if (v.url.trim() && !isHttpUrl(v.url.trim())) found.url = 'Enter a link starting with http:// or https://.';
      if (v.estimatedMinutes !== '') {
        const minutes = Number(v.estimatedMinutes);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
          found.estimatedMinutes = 'Use whole minutes between 1 and 1440.';
        }
      }
      return found;
    },
    onSubmit: (v) => onSubmit({
      type: v.type,
      title: v.title.trim(),
      url: v.url.trim(),
      notes: v.notes.trim(),
      estimatedMinutes: v.estimatedMinutes === '' ? null : Number(v.estimatedMinutes),
      outcomeId: v.outcomeId ? Number(v.outcomeId) : null,
    }),
    onDone,
  });

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      <div className="form-row">
        <SelectField label="Type" value={values.type} onChange={change('type')} error={errors.type}>
          {RESOURCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </SelectField>
        <TextField label="Title" value={values.title} onChange={change('title')} error={errors.title} maxLength={160} required />
      </div>
      <TextField label="Link (optional)" type="url" value={values.url} onChange={change('url')} error={errors.url} maxLength={2000} placeholder="https://" />
      <div className="form-row">
        <TextField
          label="Estimated minutes (optional)"
          type="number"
          inputMode="numeric"
          min="1"
          max="1440"
          value={values.estimatedMinutes}
          onChange={change('estimatedMinutes')}
          error={errors.estimatedMinutes}
          hint="For a video, its running time."
        />
        <SelectField label="Learning outcome (optional)" value={values.outcomeId} onChange={change('outcomeId')} error={errors.outcomeId}>
          <option value="">None</option>
          {outcomes.map((o) => <option key={o.id} value={o.id}>{o.description}</option>)}
        </SelectField>
      </div>
      <TextField label="Notes (optional)" multiline value={values.notes} onChange={change('notes')} error={errors.notes} maxLength={2000} />
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}