// How a proposal (an AI generation) is labelled. cls matches the badge colors in index.css.
export function proposalStatus(generation) {
  if (generation.status === 'error') return { label: 'Failed', cls: 'overdue' };
  switch (generation.reviewStatus) {
    case 'pending': return { label: 'Needs your review', cls: 'in_progress' };
    case 'accepted': return { label: 'Accepted', cls: 'complete' };
    case 'rejected': return { label: 'Rejected', cls: 'archived' };
    case 'superseded': return { label: 'Replaced by a newer proposal', cls: 'archived' };
    default: return { label: generation.reviewStatus, cls: 'archived' };
  }
}