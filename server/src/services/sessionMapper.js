import { StudySession } from '../domain/studySession.js';
import { toMinutes } from '../domain/dates.js';

// Database row -> domain object. Shared by the session and progress services.
export const toDomainSession = (row) =>
  new StudySession({
    id: row.id,
    date: row.date,
    startMinutes: toMinutes(row.startTime),
    durationMinutes: row.durationMinutes,
    status: row.status,
    source: row.source,
    locked: row.locked,
    taskIds: row.taskIds,
  });