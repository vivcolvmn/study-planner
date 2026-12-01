import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import FormActions from './FormActions.jsx';
import { ErrorMessage } from './StateViews.jsx';

// To add a question, pass `subjects` (the learner picks one). To edit one, pass its `subject`.
export default function QuestionForm({ initial, subjects, subject, submitLabel, onSubmit, onDone, onCancel }) {
  const { values, set, change, errors, formError, saving, submit } = useForm(initial, {
    validate: (v) => {
      const found = {};
      if (subjects && !v.subjectId) found.subjectId = 'Choose a subject.';
      if (!v.question.trim()) found.question = 'Write the question.';
      return found;
    },
    onSubmit: (v) => onSubmit({
      subjectId: v.subjectId ? Number(v.subjectId) : undefined,
      question: v.question.trim(),
      answer: v.answer.trim(),
      outcomeId: v.outcomeId ? Number(v.outcomeId) : null,
    }),
    onDone,
  });
  const chosen = subjects ? subjects.find((s) => s.id === Number(values.subjectId)) : subject;
  const outcomes = chosen?.outcomes ?? [];

  return (
    <form onSubmit={submit} noValidate className="inline-form">
      {formError && <ErrorMessage message={formError} />}
      {subjects && (
        <SelectField
          label="Subject"
          value={values.subjectId}
          onChange={(event) => { set('subjectId', event.target.value); set('outcomeId', ''); }}
          error={errors.subjectId}
        >
          <option value="">Choose a subject…</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SelectField>
      )}
      <TextField label="Question" multiline value={values.question} onChange={change('question')} error={errors.question} maxLength={1000} required />
      <TextField label="Answer (optional)" multiline value={values.answer} onChange={change('answer')} error={errors.answer} maxLength={2000} />
      <SelectField label="Learning outcome (optional)" value={values.outcomeId} onChange={change('outcomeId')} error={errors.outcomeId}>
        <option value="">None</option>
        {outcomes.map((o) => <option key={o.id} value={o.id}>{o.description}</option>)}
      </SelectField>
      <FormActions saving={saving} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}