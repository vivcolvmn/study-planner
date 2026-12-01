import { api } from '../api/client.js';
import { useForm } from '../util/useForm.js';
import { SelectField, TextField } from './Fields.jsx';
import { ErrorMessage, Loading } from './StateViews.jsx';

export default function QuestionGenerator({ subjects, configured, onGenerated }) {
  const { values, set, change, errors, formError, saving, submit } = useForm(
    { subjectId: String(subjects[0].id), outcomeId: '', count: '5', difficulty: 'medium' },
    {
      validate: (v) => {
        const count = Number(v.count);
        return v.count !== '' && Number.isInteger(count) && count >= 1 && count <= 10
          ? {}
          : { count: 'Ask for between 1 and 10 questions.' };
      },
      onSubmit: async (v) => {
        const result = await api.post(`/subjects/${v.subjectId}/questions/generate`, {
          outcomeId: v.outcomeId ? Number(v.outcomeId) : null,
          count: Number(v.count),
          difficulty: v.difficulty,
        });
        onGenerated(result);
      },
    },
  );
  const outcomes = subjects.find((s) => s.id === Number(values.subjectId))?.outcomes ?? [];

  return (
    <section className="card" aria-labelledby="generate-title">
      <h2 id="generate-title">Generate practice questions</h2>
      <p className="muted">Pick a subject or one learning outcome, and the AI writes questions with model answers for you to review.</p>
      <form onSubmit={submit} noValidate>
        {formError && <ErrorMessage message={formError} />}
        <div className="form-row">
          <SelectField
            label="Subject"
            value={values.subjectId}
            onChange={(event) => { set('subjectId', event.target.value); set('outcomeId', ''); }}
          >
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <SelectField label="Learning outcome" value={values.outcomeId} onChange={change('outcomeId')} error={errors.outcomeId}>
            <option value="">Any outcome in this subject</option>
            {outcomes.map((o) => <option key={o.id} value={o.id}>{o.description}</option>)}
          </SelectField>
        </div>
        <div className="form-row">
          <TextField label="How many?" type="number" inputMode="numeric" min="1" max="10" value={values.count} onChange={change('count')} error={errors.count} />
          <SelectField label="Difficulty" value={values.difficulty} onChange={change('difficulty')}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </SelectField>
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving || !configured}>
          {saving ? 'Generating…' : 'Generate questions'}
        </button>
        {saving && <Loading label="Asking the AI. This can take up to a minute." />}
      </form>
    </section>
  );
}