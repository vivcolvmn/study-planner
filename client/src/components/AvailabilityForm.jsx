import { WEEKDAYS } from '../util/time.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

// kind "weekly": a window that repeats every week. kind "exception": one date, either blocked
// time or extra study time. The page adds { kind } when creating.
export default function AvailabilityForm({ kind, initial, submitLabel, onSubmit, onDone, onCancel }) {
  const weekly = kind === 'weekly';
  const { values, set, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => {
      const found = {};
      if (!weekly && !v.onDate) found.onDate = 'Choose a date.';
      const wholeDay = !weekly && v.mode === 'blocked' && v.allDay;
      if (!wholeDay) {
        if (!v.startTime) found.startTime = 'Choose a start time.';
        if (!v.endTime) found.endTime = 'Choose an end time.';
        if (v.startTime && v.endTime && v.endTime <= v.startTime) {
          found.endTime = 'End time must be after the start time.';
        }
      }
      return found;
    },
    onSubmit: (v) => {
      if (weekly) {
        return onSubmit({ weekday: Number(v.weekday), startTime: v.startTime, endTime: v.endTime });
      }
      const wholeDay = v.mode === 'blocked' && v.allDay;
      return onSubmit({
        onDate: v.onDate,
        startTime: wholeDay ? '00:00' : v.startTime,
        endTime: wholeDay ? '23:59' : v.endTime,
        available: v.mode === 'extra',
      });
    },
    onDone,
  });
  const wholeDay = !weekly && values.mode === 'blocked' && values.allDay;

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      {weekly ? (
        <SelectField label="Day of the week" value={values.weekday} onChange={change('weekday')} error={errors.weekday}>
          {WEEKDAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </SelectField>
      ) : (
        <div className="form-row">
          <TextField label="Date" type="date" value={values.onDate} onChange={change('onDate')} error={errors.onDate} required />
          <SelectField label="What happens on this date?" value={values.mode} onChange={change('mode')} error={errors.available}>
            <option value="blocked">I cannot study (block time)</option>
            <option value="extra">I have extra time to study</option>
          </SelectField>
        </div>
      )}
      {!weekly && values.mode === 'blocked' && (
        <label className="check">
          <input type="checkbox" checked={values.allDay} onChange={(e) => set('allDay', e.target.checked)} />
          <span>Block the whole day</span>
        </label>
      )}
      {!wholeDay && (
        <div className="form-row">
          <TextField label="From" type="time" value={values.startTime} onChange={change('startTime')} error={errors.startTime} />
          <TextField label="Until" type="time" value={values.endTime} onChange={change('endTime')} error={errors.endTime} />
        </div>
      )}
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}