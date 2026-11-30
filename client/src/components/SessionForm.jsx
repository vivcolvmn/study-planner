import { toMinutes } from '../util/clock.js';
import { STATUS_OPTIONS } from '../util/labels.js';
import { formatMinutes } from '../util/time.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

const sameIds = (a, b) => JSON.stringify([...a].sort((x, y) => x - y)) === JSON.stringify([...b].sort((x, y) => x - y));

// Only the fields that changed are sent. Sending an unchanged date or time would count as a
// move, and a move locks the session.
function buildPatch(session, v) {
  const patch = {};
  const minutes = Number(v.durationMinutes);
  if (v.date !== session.date) patch.date = v.date;
  if (v.startTime !== session.startTime) patch.startTime = v.startTime;
  if (minutes !== session.durationMinutes) patch.durationMinutes = minutes;
  if (v.status !== session.status) patch.status = v.status;
  if (!sameIds(v.taskIds, session.taskIds)) patch.taskIds = v.taskIds;
  if (v.notes.trim() !== (session.notes ?? '')) patch.notes = v.notes.trim();
  if (v.locked !== session.locked) patch.locked = v.locked;
  return patch;
}

// session is null when adding. taskGroups: [{ subject, tasks }].
export default function SessionForm({ session, defaults, taskGroups, onSubmit, onDone, onCancel }) {
  const initial = {
    date: session?.date ?? defaults.date,
    startTime: session?.startTime ?? defaults.startTime,
    durationMinutes: String(session?.durationMinutes ?? 60),
    status: session?.status ?? 'not_started',
    taskIds: session?.taskIds ?? [],
    notes: session?.notes ?? '',
    locked: session?.locked ?? true,
  };

  const { values, set, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => {
      const found = {};
      if (!v.date) found.date = 'Choose a date.';
      if (!v.startTime) found.startTime = 'Choose a start time.';
      const minutes = Number(v.durationMinutes);
      if (v.durationMinutes === '' || !Number.isInteger(minutes)) {
        found.durationMinutes = 'Enter the length in whole minutes.';
      } else if (minutes < 5 || minutes > 480) {
        found.durationMinutes = 'Use between 5 minutes and 8 hours (480 minutes).';
      } else if (v.startTime && toMinutes(v.startTime) + minutes > 1440) {
        found.durationMinutes = 'A session cannot run past midnight.';
      }
      return found;
    },
    onSubmit: (v) => {
      if (!session) {
        return onSubmit({
          date: v.date,
          startTime: v.startTime,
          durationMinutes: Number(v.durationMinutes),
          taskIds: v.taskIds,
          notes: v.notes.trim(),
        });
      }
      const patch = buildPatch(session, v);
      return Object.keys(patch).length ? onSubmit(patch) : undefined; // nothing changed: just close
    },
    onDone,
  });

  // A completed session cannot be moved or resized until it is reopened.
  const frozen = session?.status === 'complete' && values.status === 'complete';
  const toggleTask = (id) =>
    set('taskIds', values.taskIds.includes(id) ? values.taskIds.filter((x) => x !== id) : [...values.taskIds, id]);

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      {frozen && <p className="field-hint">This session is complete, so its time is fixed. Change the status to reopen it.</p>}
      <div className="form-row">
        <TextField label="Date" type="date" value={values.date} onChange={change('date')} error={errors.date} disabled={frozen} required />
        <TextField label="Start time" type="time" value={values.startTime} onChange={change('startTime')} error={errors.startTime} disabled={frozen} required />
      </div>
      <div className="form-row">
        <TextField
          label="Length in minutes"
          type="number"
          inputMode="numeric"
          min="5"
          max="480"
          step="5"
          value={values.durationMinutes}
          onChange={change('durationMinutes')}
          error={errors.durationMinutes}
          disabled={frozen}
        />
        {session && (
          <SelectField label="Status" value={values.status} onChange={change('status')} error={errors.status}>
            {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </SelectField>
        )}
      </div>

      <fieldset className="fieldset">
        <legend>Tasks to work on (optional)</legend>
        {taskGroups.length === 0 && (
          <p className="field-hint">Add tasks on the Subjects &amp; tasks tab, and you can attach them to sessions here.</p>
        )}
        {taskGroups.map(({ subject, tasks }) => (
          <div key={subject.id}>
            <p className="item-meta">{subject.name}</p>
            {tasks.map((task) => (
              <label key={task.id} className="check">
                <input type="checkbox" checked={values.taskIds.includes(task.id)} onChange={() => toggleTask(task.id)} />
                <span>{task.title} <span className="muted">({formatMinutes(task.estimatedMinutes)})</span></span>
              </label>
            ))}
          </div>
        ))}
        {errors.taskIds && <p className="field-error">{errors.taskIds}</p>}
      </fieldset>

      <TextField label="Notes (optional)" multiline value={values.notes} onChange={change('notes')} error={errors.notes} maxLength={1000} />

      {session && (
        <label className="check">
          <input
            type="checkbox"
            checked={values.locked}
            onChange={(e) => set('locked', e.target.checked)}
            disabled={session.source === 'manual'}
          />
          <span>
            Keep this session when the schedule is rebuilt
            {session.source === 'manual' && <span className="muted"> (sessions you add yourself are always kept)</span>}
          </span>
        </label>
      )}
      <FormActions saving={saving} submitLabel={session ? 'Save changes' : 'Add session'} onCancel={onCancel} />
    </form>
  );
}