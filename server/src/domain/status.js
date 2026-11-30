import { DomainError } from './errors.js';

export const ProgressStatus = Object.freeze({
  NOT_STARTED: 'not_started',
  IN_PROGRESS: 'in_progress',
  COMPLETE: 'complete',
});

const VALID = new Set(Object.values(ProgressStatus));

// Learners may move freely between statuses (including reopening completed work);
// the rules that restrict this live on Task and StudySession.
export function assertValidStatus(status) {
  if (!VALID.has(status)) {
    throw new DomainError(`"${status}" is not a valid status.`, 'INVALID_STATUS');
  }
}