import { Link } from 'react-router-dom';
import { EmptyState } from '../components/StateViews.jsx';
import { useTitle } from '../util/useTitle.js';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <EmptyState title="Page not found">
      <p>That page does not exist.</p>
      <Link to="/" className="btn btn-primary">Go to your plans</Link>
    </EmptyState>
  );
}