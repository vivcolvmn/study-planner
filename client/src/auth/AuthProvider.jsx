import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api/client.js';
import { AuthContext } from './AuthContext.js';

const LOADING = { status: 'loading', user: null, error: null };
const SIGNED_OUT = { status: 'ready', user: null, error: null };

// Asks the server who is signed in. 401 means nobody; anything else is a real problem.
async function fetchSession() {
  try {
    const { user } = await api.get('/auth/me');
    return { status: 'ready', user, error: null };
  } catch (err) {
    if (err.status === 401) return SIGNED_OUT;
    return { status: 'error', user: null, error: err.message };
  }
}

export function AuthProvider({ children }) {
  const [state, setState] = useState(LOADING);

  useEffect(() => {
    let cancelled = false;
    fetchSession().then((next) => { if (!cancelled) setState(next); });
    // If a later request says the session ended, fall back to signed out.
    setUnauthorizedHandler(() => setState(SIGNED_OUT));
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const { user } = await api.post('/auth/login', credentials);
    setState({ status: 'ready', user, error: null });
  }, []);

  const register = useCallback(async (details) => {
    const { user } = await api.post('/auth/register', details);
    setState({ status: 'ready', user, error: null });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setState(SIGNED_OUT);
    }
  }, []);

  const retry = useCallback(() => {
    setState(LOADING);
    fetchSession().then(setState);
  }, []);

  const value = useMemo(
    () => ({ ...state, login, register, logout, retry }),
    [state, login, register, logout, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}