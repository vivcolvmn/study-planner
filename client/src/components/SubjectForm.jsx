import { useForm } from '../util/useForm.js';
import { TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

export default function SubjectForm({ initial, submitLabel, onSubmit, onDone, onCancel }) {
  const { values, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => (v.name.trim() ? {} : { name: 'Name is required.' }),
    onSubmit: (v) => onSubmit({ name: v.name.trim(), description: v.description.trim(), color: v.color }),
    onDone,
  });

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      <TextField label="Subject name" value={values.name} onChange={change('name')} error={errors.name} maxLength={80} required />
      <TextField label="Description (optional)" multiline value={values.description} onChange={change('description')} error={errors.description} maxLength={1000} />
      <TextField label="Color" type="color" value={values.color} onChange={change('color')} error={errors.color} hint="Used to tell subjects apart in your schedule." />
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}