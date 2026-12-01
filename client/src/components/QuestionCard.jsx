import { useState } from 'react';
import { api } from '../api/client.js';
import { useAction } from '../util/useAction.js';
import FeedbackBox from './FeedbackBox.jsx';
import QuestionForm from './QuestionForm.jsx';
import { ErrorMessage } from './StateViews.jsx';

const REVIEW = {
  unreviewed: { label: 'Needs review', cls: 'in_progress' },
  approved: { label: 'Approved', cls: 'complete' },
  edited: { label: 'Edited by you', cls: 'active' },
  rejected: { label: 'Rejected', cls: 'archived' },
};

export default function QuestionCard({ question, subject, onChanged }) {
  const [editing, setEditing] = useState(false);
  const action = useAction();
  const outcome = subject?.outcomes.find((o) => o.id === question.outcomeId);
  const review = REVIEW[question.reviewStatus];

  async function setStatus(reviewStatus) {
    if (await action.run(() => api.patch(`/questions/${question.id}`, { reviewStatus }))) onChanged();
  }

  async function remove() {
    if (!window.confirm('Delete this question? This cannot be undone.')) return;
    if (await action.run(() => api.delete(`/questions/${question.id}`))) onChanged();
  }

  if (editing) {
    return (
      <article className="card">
        <h3>Edit question</h3>
        <QuestionForm
          initial={{
            subjectId: '',
            question: question.question,
            answer: question.answer ?? '',
            outcomeId: question.outcomeId ? String(question.outcomeId) : '',
          }}
          subject={subject}
          submitLabel="Save changes"
          onSubmit={(fields) => api.patch(`/questions/${question.id}`, {
            question: fields.question, answer: fields.answer, outcomeId: fields.outcomeId,
          })}
          onDone={() => { setEditing(false); onChanged(); }}
          onCancel={() => setEditing(false)}
        />
      </article>
    );
  }

  return (
    <article className={`card${question.reviewStatus === 'rejected' ? ' dimmed' : ''}`}>
      <div className="card-top">
        <p className="item-title">{question.question}</p>
        <span>
          <span className="badge">{question.source === 'ai' ? 'AI-written' : 'Yours'}</span>{' '}
          <span className={`badge badge-${review.cls}`}>{review.label}</span>
        </span>
      </div>
      <p className="item-meta">{subject?.name}{outcome ? ` · ${outcome.description}` : ''}</p>
      <details>
        <summary>Show answer</summary>
        <p>{question.answer || 'No answer written yet. Edit this question to add one.'}</p>
      </details>
      {question.source === 'ai' && question.reviewStatus === 'unreviewed' && (
        <p className="field-hint">Check the question and answer against your materials, then approve, edit or reject it.</p>
      )}
      {action.error && <ErrorMessage message={action.error} />}
      <div className="item-actions">
        {question.reviewStatus !== 'approved' && (
          <button type="button" className="btn btn-small" onClick={() => setStatus('approved')} disabled={action.busy}>Approve</button>
        )}
        {question.reviewStatus !== 'rejected' && (
          <button type="button" className="btn btn-small" onClick={() => setStatus('rejected')} disabled={action.busy}>Reject</button>
        )}
        {question.reviewStatus !== 'unreviewed' && (
          <button type="button" className="btn btn-small" onClick={() => setStatus('unreviewed')} disabled={action.busy}>Mark as needs review</button>
        )}
        <button type="button" className="btn btn-small" onClick={() => setEditing(true)}>Edit</button>
        <button type="button" className="btn btn-small btn-danger" onClick={remove} disabled={action.busy}>Delete</button>
      </div>
      <FeedbackBox kind="question" id={question.id} existing={question.myFeedback} onSaved={onChanged} />
    </article>
  );
}