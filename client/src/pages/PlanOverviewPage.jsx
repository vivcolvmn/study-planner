import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import PlanForm from '../components/PlanForm.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { ErrorMessage } from '../components/StateViews.jsx';
import { formatRange } from '../util/dates.js';

export default function PlanOverviewPage() {
  const { plan, reload } = useOutletContext();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function save(values) {
    await api.patch(`/plans/${plan.id}`, values);
    reload();
    setEditing(false);
  }

  async function remove() {
    const message = `Delete "${plan.title}"? Its subjects, tasks, resources and sessions are deleted too. This cannot be undone.`;
    if (!window.confirm(message)) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.delete(`/plans/${plan.id}`);
      navigate('/plans', { replace: true });
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  if (editing) {
    const initial = {
      title: plan.title,
      description: plan.description ?? '',
      startDate: plan.startDate,
      endDate: plan.endDate,
      status: plan.status,
    };
    return (
      <section className="card" aria-labelledby="edit-plan">
        <h2 id="edit-plan">Edit plan</h2>
        <PlanForm initial={initial} submitLabel="Save changes" onSubmit={save} onCancel={() => setEditing(false)} />
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="plan-details">
      <div className="card-top">
        <h2 id="plan-details">Plan details</h2>
        <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button>
      </div>
      <dl className="details">
        <dt>Dates</dt>
        <dd>{formatRange(plan.startDate, plan.endDate)}</dd>
        <dt>Status</dt>
        <dd><StatusBadge status={plan.status} /></dd>
        <dt>Description</dt>
        <dd>{plan.description || <span className="muted">No description</span>}</dd>
        <dt>Last updated</dt>
        <dd>{new Date(plan.updatedAt).toLocaleString()}</dd>
      </dl>

      <hr />
      {deleteError && <ErrorMessage message={deleteError} />}
      <button type="button" className="btn btn-danger" onClick={remove} disabled={deleting}>
        {deleting ? 'Deleting…' : 'Delete plan'}
      </button>
    </section>
  );
}