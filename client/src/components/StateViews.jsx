export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorMessage({ message, onRetry }) {
  return (
    <div className="alert alert-error" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <section className="empty">
      <h2>{title}</h2>
      {children}
    </section>
  );
}