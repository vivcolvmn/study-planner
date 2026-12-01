import { useState } from 'react';
import { api } from '../api/client.js';
import { useForm } from '../util/useForm.js';
import { TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

const PATHS = {
  generation: (id) => `/ai/generations/${id}/feedback`,
  question: (id) => `/questions/${id}/feedback`,
  suggestion: (id) => `/suggestions/${id}/feedback`,
};

export function Stars({ rating }) {
  if (!rating) return null;
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5`}>
      {'★'.repeat(rating)}{'☆'.repeat(5 - rating)}
    </span>
  );
}

function FeedbackForm({ kind, id, existing, onSaved, onCancel }) {
  const { values, change, errors, formError, saving, submit } = useForm(
    { rating: existing?.rating ? String(existing.rating) : '', correction: existing?.correction ?? '' },
    {
      validate: (v) => (v.rating || v.correction.trim() ? {} : { rating: 'Give a rating, a correction, or both.' }),
      onSubmit: (v) => api.put(PATHS[kind](id), {
        rating: v.rating ? Number(v.rating) : null,
        correction: v.correction.trim(),
      }),
      onDone: onSaved,
    },
  );

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      <fieldset className="fieldset">
        <legend>How useful was this? <span className="muted">(1 = not useful, 5 = very useful)</span></legend>
        <div className="rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="rating-option">
              <input
                type="radio"
                name={`rating-${kind}-${id}`}
                value={n}
                checked={values.rating === String(n)}
                onChange={change('rating')}
              />
              <span>{n}</span>
            </label>
          ))}
        </div>
        {errors.rating && <p className="field-error">{errors.rating}</p>}
      </fieldset>
      <TextField
        label="Correction (optional)"
        multiline
        value={values.correction}
        onChange={change('correction')}
        error={errors.correction}
        maxLength={1000}
        hint="Say what is wrong or what you would change. Your latest corrections are shown to the AI next time."
      />
      <FormActions saving={saving} submitLabel="Save feedback" onCancel={onCancel} />
    </form>
  );
}

// Shows the learner's current rating and correction, with a form to change them.
// existing: { rating, correction } or null. onSaved runs after a successful save.
export default function FeedbackBox({ kind, id, existing, onSaved }) {
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <FeedbackForm
        kind={kind}
        id={id}
        existing={existing}
        onSaved={() => { setOpen(false); onSaved(); }}
        onCancel={() => setOpen(false)}
      />
    );
  }
  return (
    <div className="feedback-line">
      {existing ? (
        <span>
          Your feedback: <Stars rating={existing.rating} />
          {existing.correction && <span className="muted"> · “{existing.correction}”</span>}
        </span>
      ) : (
        <span className="muted">Was this useful?</span>
      )}
      <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>
        {existing ? 'Edit feedback' : 'Rate or correct'}
      </button>
    </div>
  );
}