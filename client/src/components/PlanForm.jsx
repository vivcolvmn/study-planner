import { useState } from 'react';
import { fieldErrors } from '../api/client.js';
import { SelectField, TextField } from './Fields.jsx';
import { ErrorMessage } from './StateViews.jsx';

// Used for creating and editing a plan. `onSubmit` receives the values and may throw an ApiError.
export default function PlanForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));

  function validate() {
    const found = {};
    if (!values.title.trim()) found.title = 'Title is required.';
    if (!values.startDate) found.startDate = 'Choose a start date.';
    if (!values.endDate) found.endDate = 'Choose an end date.';
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      found.endDate = 'End date must be on or after the start date.';
    }
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        startDate: values.startDate,
        endDate: values.endDate,
        status: values.status,
      });
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && <ErrorMessage message={formError} />}
      <TextField label="Title" value={values.title} onChange={change('title')} error={errors.title} maxLength={120} required />
      <TextField label="Description (optional)" multiline value={values.description} onChange={change('description')} error={errors.description} maxLength={2000} />
      <div className="form-row">
        <TextField label="Start date" type="date" value={values.startDate} onChange={change('startDate')} error={errors.startDate} required />
        <TextField label="End date" type="date" value={values.endDate} onChange={change('endDate')} error={errors.endDate} required />
      </div>
      <SelectField
        label="Status"
        value={values.status}
        onChange={change('status')}
        error={errors.status}
        hint="Draft: still planning. Active: studying now. Archived: finished, so it can no longer be scheduled."
      >
        <option value="draft">Draft</option>
        <option value="active">Active</option>
        <option value="archived">Archived</option>
      </SelectField>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}