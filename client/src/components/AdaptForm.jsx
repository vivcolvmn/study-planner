import { PRIORITIES } from '../util/labels.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';

const whole = (value, min, max) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;

function validate(kind, v) {
  const found = {};
  if (!v.title.trim()) found.title = 'The title cannot be empty.';
  if (kind === 'focus_interval') {
    if (!whole(v.workMinutes, 15, 90)) found.workMinutes = 'Use 15 to 90 minutes.';
    if (!whole(v.breakMinutes, 3, 30)) found.breakMinutes = 'Use 3 to 30 minutes.';
  }
  if (kind === 'review') {
    if (!v.date) found.date = 'Choose a date.';
    if (!v.startTime) found.startTime = 'Choose a start time.';
    if (!whole(v.durationMinutes, 10, 90)) found.durationMinutes = 'Use 10 to 90 minutes.';
    if (!v.focus.trim()) found.focus = 'Say what to review.';
  }
  if (kind === 'break_down') {
    if (v.steps.length < 2 || v.steps.length > 6) found.steps = 'Use between 2 and 6 steps.';
    else if (v.steps.some((s) => !s.title.trim() || !whole(s.minutes, 5, 240))) {
      found.steps = 'Every step needs a title and 5 to 240 minutes.';
    }
  }
  return found;
}

function buildChanges(kind, v) {
  const changes = { title: v.title.trim() };
  if (kind === 'prioritize') changes.payload = { priority: Number(v.priority) };
  if (kind === 'focus_interval') changes.payload = { workMinutes: Number(v.workMinutes), breakMinutes: Number(v.breakMinutes) };
  if (kind === 'review') {
    changes.payload = { date: v.date, startTime: v.startTime, durationMinutes: Number(v.durationMinutes), focus: v.focus.trim() };
  }
  if (kind === 'break_down') {
    changes.payload = { subtasks: v.steps.map((s) => ({ title: s.title.trim(), estimatedMinutes: Number(s.minutes) })) };
  }
  return changes;
}

// Edit a suggestion before applying it. onSubmit receives { title, payload } and may throw an ApiError.
export default function AdaptForm({ suggestion, onSubmit, onDone, onCancel }) {
  const kind = suggestion.kind;
  const p = suggestion.payload ?? {};
  const { values, set, change, errors, formError, saving, submit } = useForm(
    {
      title: suggestion.title,
      priority: String(p.priority ?? 1),
      workMinutes: String(p.workMinutes ?? 25),
      breakMinutes: String(p.breakMinutes ?? 5),
      date: p.date ?? '',
      startTime: p.startTime ?? '',
      durationMinutes: String(p.durationMinutes ?? 30),
      focus: p.focus ?? '',
      steps: (p.subtasks ?? []).map((s) => ({ title: s.title, minutes: String(s.estimatedMinutes) })),
    },
    { validate: (v) => validate(kind, v), onSubmit: (v) => onSubmit(buildChanges(kind, v)), onDone },
  );

  // The server reports payload problems under names like changes.payload.workMinutes.
  const err = (name) => errors[name] ?? errors[`changes.${name}`] ?? errors[`changes.payload.${name}`];
  const setStep = (i, patch) => set('steps', values.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const removeStep = (i) => set('steps', values.steps.filter((_, j) => j !== i));
  const addStep = () => set('steps', [...values.steps, { title: '', minutes: '30' }]);
  const messages = Object.values(errors);

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && (
        <div className="alert alert-error" role="alert">
          <p>{formError}</p>
          {messages.length > 0 && <ul>{messages.map((m) => <li key={m}>{m}</li>)}</ul>}
        </div>
      )}
      <TextField label="Title" value={values.title} onChange={change('title')} error={err('title')} maxLength={160} />

      {kind === 'prioritize' && (
        <SelectField label="New priority" value={values.priority} onChange={change('priority')} error={err('priority')}>
          {PRIORITIES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
        </SelectField>
      )}

      {kind === 'focus_interval' && (
        <div className="form-row">
          <TextField label="Focus minutes" type="number" inputMode="numeric" min="15" max="90" value={values.workMinutes} onChange={change('workMinutes')} error={err('workMinutes')} />
          <TextField label="Break minutes" type="number" inputMode="numeric" min="3" max="30" value={values.breakMinutes} onChange={change('breakMinutes')} error={err('breakMinutes')} />
        </div>
      )}

      {kind === 'review' && (
        <>
          <div className="form-row">
            <TextField label="Date" type="date" value={values.date} onChange={change('date')} error={err('date')} />
            <TextField label="Start time" type="time" value={values.startTime} onChange={change('startTime')} error={err('startTime')} />
          </div>
          <TextField label="Length in minutes" type="number" inputMode="numeric" min="10" max="90" value={values.durationMinutes} onChange={change('durationMinutes')} error={err('durationMinutes')} />
          <TextField label="What to review" value={values.focus} onChange={change('focus')} error={err('focus')} maxLength={200} />
        </>
      )}

      {kind === 'break_down' && (
        <fieldset className="fieldset">
          <legend>Steps (2 to 6)</legend>
          {values.steps.map((step, i) => (
            <div key={i} className="section">
              <div className="form-row">
                <TextField label={`Step ${i + 1}`} value={step.title} onChange={(event) => setStep(i, { title: event.target.value })} maxLength={160} />
                <TextField label="Minutes" type="number" inputMode="numeric" min="5" max="240" step="5" value={step.minutes} onChange={(event) => setStep(i, { minutes: event.target.value })} />
              </div>
              <button type="button" className="btn btn-small" onClick={() => removeStep(i)} disabled={values.steps.length <= 2}>
                Remove step {i + 1}
              </button>
            </div>
          ))}
          <div className="section">
            <button type="button" className="btn btn-small" onClick={addStep} disabled={values.steps.length >= 6}>Add a step</button>
          </div>
          {(err('steps') ?? err('subtasks')) && <p className="field-error">{err('steps') ?? err('subtasks')}</p>}
        </fieldset>
      )}

      <FormActions saving={saving} submitLabel="Apply my version" onCancel={onCancel} />
    </form>
  );
}