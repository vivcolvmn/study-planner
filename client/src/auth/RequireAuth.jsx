import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth.js';
import { ErrorMessage, Loading } from '../components/StateViews.jsx';

// Wraps every page that needs a signed-in learner.
export default function RequireAuth() {
  const { status, user, error, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Loading label="Checking your session…" />;
  if (status === 'error') return <ErrorMessage message={error} onRetry={retry} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}