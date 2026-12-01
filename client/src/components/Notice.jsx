import { Link } from 'react-router-dom';

// A dismissible result message. notice: { kind: 'success' | 'warn', title, items?, link?: { to, label } }
export default function Notice({ notice, onDismiss }) {
  if (!notice) return null;
  return (
    <div className={`alert alert-${notice.kind}`} role="status">
      <p>{notice.title}</p>
      {notice.items?.length > 0 && (
        <ul>{notice.items.map((item) => <li key={item}>{item}</li>)}</ul>
      )}
      {notice.link && <p><Link to={notice.link.to}>{notice.link.label}</Link></p>}
      <button type="button" className="btn btn-small" onClick={onDismiss}>Dismiss</button>
    </div>
  );
}