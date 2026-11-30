// A labelled bar for a percentage. null means there is nothing to measure yet.
export default function ProgressBar({ label, percent }) {
  if (percent === null) {
    return <p className="muted">{label}: no tasks to measure yet</p>;
  }
  return (
    <div className="progress-row">
      <span className="progress-label">{label}</span>
      <progress value={percent} max="100" aria-label={`${label}: ${percent}% complete`} />
      <span className="progress-value">{percent}%</span>
    </div>
  );
}