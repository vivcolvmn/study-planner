import { useCallback, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import AIStatusNotice from '../components/AIStatusNotice.jsx';
import { SelectField } from '../components/Fields.jsx';
import Notice from '../components/Notice.jsx';
import QuestionCard from '../components/QuestionCard.jsx';
import QuestionForm from '../components/QuestionForm.jsx';
import QuestionGenerator from '../components/QuestionGenerator.jsx';
import { EmptyState, ErrorMessage, Loading } from '../components/StateViews.jsx';
import { useTitle } from '../util/useTitle.js';

export default function PracticePage() {
  const { plan } = useOutletContext();
  useTitle(`Practice · ${plan.title}`);

  const load = useCallback(async () => {
    const [status, subjects, questions] = await Promise.all([
      api.get('/ai/status'),
      api.get(`/plans/${plan.id}/subjects`),
      api.get(`/plans/${plan.id}/questions`),
    ]);
    return { status, subjects: subjects.subjects, questions: questions.questions };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState(null);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading practice questions…" />;

  if (data.subjects.length === 0) {
    return (
      <EmptyState title="Add a subject first">
        <p>Practice questions belong to a subject or learning outcome. Add one, then come back to generate questions.</p>
        <Link to={`/plans/${plan.id}/subjects`} className="btn btn-primary">Add a subject</Link>
      </EmptyState>
    );
  }

  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const shown = data.questions.filter(
    (q) => (!subjectFilter || q.subjectId === Number(subjectFilter)) && (!statusFilter || q.reviewStatus === statusFilter),
  );

  function generated({ questions, skipped }) {
    const items = [];
    if (skipped.duplicates) items.push(`${skipped.duplicates} repeat${skipped.duplicates === 1 ? '' : 's'} of questions you already have were left out.`);
    if (skipped.malformed) items.push(`${skipped.malformed} unusable question${skipped.malformed === 1 ? '' : 's'} were skipped.`);
    setNotice({
      kind: 'success',
      title: `Added ${questions.length} question${questions.length === 1 ? '' : 's'}. AI-written answers can be wrong, so review each one below.`,
      items,
    });
    setStatusFilter('');
    reload();
  }

  return (
    <>
      <p className="muted">
        Generate practice questions, then review them: approve what is good, edit what is close, and reject what is wrong.
        Ratings and corrections you leave are shown to the AI next time.
      </p>
      <AIStatusNotice status={data.status} />
      <QuestionGenerator subjects={data.subjects} configured={data.status.configured} onGenerated={generated} />
      <Notice notice={notice} onDismiss={() => setNotice(null)} />

      <div className="page-head">
        <h2>Your questions</h2>
        {!adding && <button type="button" className="btn" onClick={() => setAdding(true)}>Add your own</button>}
      </div>

      {adding && (
        <section className="card" aria-labelledby="add-question">
          <h3 id="add-question">Add a question</h3>
          <QuestionForm
            initial={{ subjectId: String(data.subjects[0].id), question: '', answer: '', outcomeId: '' }}
            subjects={data.subjects}
            submitLabel="Add question"
            onSubmit={({ subjectId, question, answer, outcomeId }) =>
              api.post(`/subjects/${subjectId}/questions`, { question, answer, outcomeId })}
            onDone={() => { setAdding(false); reload(); }}
            onCancel={() => setAdding(false)}
          />
        </section>
      )}

      {data.questions.length > 0 && (
        <div className="form-row">
          <SelectField label="Subject" value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}>
            <option value="">All subjects</option>
            {data.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <SelectField label="Review status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All</option>
            <option value="unreviewed">Needs review</option>
            <option value="approved">Approved</option>
            <option value="edited">Edited by you</option>
            <option value="rejected">Rejected</option>
          </SelectField>
        </div>
      )}

      {data.questions.length === 0 && !adding && (
        <EmptyState title="No practice questions yet">
          <p>Generate some above, or add your own.</p>
        </EmptyState>
      )}
      {data.questions.length > 0 && (
        <p className="muted" aria-live="polite">Showing {shown.length} of {data.questions.length} question{data.questions.length === 1 ? '' : 's'}.</p>
      )}
      {data.questions.length > 0 && shown.length === 0 && <p className="muted">No questions match these filters.</p>}

      {shown.map((q) => (
        <QuestionCard key={q.id} question={q} subject={subjectById.get(q.subjectId)} onChanged={reload} />
      ))}
    </>
  );
}