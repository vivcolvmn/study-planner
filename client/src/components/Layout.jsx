import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } catch { /* the app is signed out locally either way */ }
    navigate('/login');
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/" className="brand">Study Planner</Link>
          <nav aria-label="Main" className="header-nav">
            {user ? (
              <>
                <NavLink to="/plans">Plans</NavLink>
                <span className="muted">{user.displayName}</span>
                <button type="button" className="btn btn-ghost" onClick={handleLogout}>Sign out</button>
              </>
            ) : (
              <>
                <NavLink to="/login">Sign in</NavLink>
                <NavLink to="/register">Create account</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="container">
        <Outlet />
      </main>
    </>
  );
}