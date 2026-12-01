// Tells the learner honestly what is behind the AI features right now.
export default function AIStatusNotice({ status }) {
  if (!status.configured) {
    return (
      <div className="alert alert-warn" role="status">
        <p>AI is not set up on this server yet, so generating is unavailable. Everything else still works.</p>
      </div>
    );
  }
  if (status.provider === 'fake') {
    return (
      <div className="alert alert-warn" role="status">
        <p>Demo mode: results come from a simple built-in generator, not a real AI model.</p>
      </div>
    );
  }
  return (
    <p className="field-hint">
      AI provider: {status.provider} ({status.model}). Only plan, subject and task titles, dates and availability
      are sent, never your name or email. AI-written content can be wrong, so review it before relying on it.
    </p>
  );
}