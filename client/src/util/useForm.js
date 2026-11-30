import { useState } from 'react';
import { fieldErrors } from '../api/client.js';

// Shared state for small forms: values, field errors, a form-level error and a saving flag.
// validate(values) returns { field: message }. onSubmit(values) may throw an ApiError, whose
// field details are shown beside the matching inputs. onDone runs after a successful save.
export function useForm(initial, { validate, onSubmit, onDone }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));
  const change = (name) => (event) => set(name, event.target.value);

  async function submit(event) {
    event.preventDefault();
    const found = validate ? validate(values) : {};
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err.message);
      setSaving(false);
      return;
    }
    setSaving(false);
    onDone?.();
  }

  return { values, set, change, errors, formError, saving, submit };
}