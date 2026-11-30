import { useEffect, useRef } from 'react';
import SessionForm from './SessionForm.jsx';

const SOURCE_LABELS = {
  manual: 'Added by you',
  scheduler: 'Built by the scheduler',
  ai: 'From an AI proposal',
};

// Unfinished tasks that do the work themselves (not containers for steps), plus any already attached.
function taskGroups(subjects, tasks, session) {
  const attached = new Set(session?.taskIds ?? []);
  const parentIds = new Set(tasks.map((t) => t.parentTaskId).filter((id) => id !== null));
  return subjects
    .map((subject) => ({
      subject,
      tasks: tasks.filter(
        (t) => t.subjectId === subject.id && !parentIds.has(t.id) && (t.status !== 'complete' || attached.has(t.id)),
      ),
    }))
    .filter((group) => group.tasks.length > 0);
}

// The add/edit form, shown above the schedule. Remount it (with a key) to switch sessions.
export default function SessionPanel({ session, defaults, subjects, tasks, onSave, onDelete, onClose }) {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus(); // also scrolls the panel into view
  }, []);

  return (
    <section className="card" aria-labelledby="session-panel-title">
      <div className="card-top">
        <h2 id="session-panel-title" tabIndex={-1} ref={headingRef}>
          {session ? 'Edit session' : 'Add a session'}
        </h2>
        {session && <span className="muted">{SOURCE_LABELS[session.source]}</span>}
      </div>
      <SessionForm
        session={session}
        defaults={defaults}
        taskGroups={taskGroups(subjects, tasks, session)}
        onSubmit={onSave}
        onDone={onClose}
        onCancel={onClose}
      />
      {session && (
        <>
          <hr />
          <button type="button" className="btn btn-danger" onClick={() => onDelete(session)}>Delete session</button>
        </>
      )}
    </section>
  );
}