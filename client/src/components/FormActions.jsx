export default function FormActions({ saving, submitLabel, onCancel }) {
  return (
    <div className="form-actions">
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Saving…' : submitLabel}
      </button>
      <button type="button" className="btn" onClick={onCancel} disabled={saving}>Cancel</button>
    </div>
  );
}