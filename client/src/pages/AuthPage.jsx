import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { fieldErrors } from '../api/client.js';
import { useAuth } from '../auth/useAuth.js';
import { TextField } from '../components/Fields.jsx';
import { ErrorMessage } from '../components/StateViews.jsx';
import { useTitle } from '../util/useTitle.js';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  useTitle(isRegister ? 'Create account' : 'Sign in');

  const { status, user, login, register } = useAuth();
  const location = useLocation();
  const from = location.state?.from ?? '/plans';

  const [values, setValues] = useState({ displayName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Already signed in (or just signed in): go where the learner was headed.
  if (status === 'ready' && user) return <Navigate to={from} replace />;

  const change = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }));

  function validate() {
    const found = {};
    if (isRegister && !values.displayName.trim()) found.displayName = 'Name is required.';
    if (!values.email.trim()) found.email = 'Email is required.';
    if (!values.password) found.password = 'Password is required.';
    else if (isRegister && values.password.length < 8) found.password = 'Password must be at least 8 characters.';
    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      if (isRegister) {
        await register({ displayName: values.displayName.trim(), email: values.email.trim(), password: values.password });
      } else {
        await login({ email: values.email.trim(), password: values.password });
      }
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err.message);
      setSaving(false);
    }
  }

  return (
    <section className="card auth-card">
      <h1>{isRegister ? 'Create your account' : 'Sign in'}</h1>
      <form onSubmit={handleSubmit} noValidate>
        {formError && <ErrorMessage message={formError} />}
        {isRegister && (
          <TextField label="Your name" value={values.displayName} onChange={change('displayName')} error={errors.displayName} autoComplete="name" maxLength={80} />
        )}
        <TextField label="Email" type="email" value={values.email} onChange={change('email')} error={errors.email} autoComplete="email" />
        <TextField
          label="Password"
          type="password"
          value={values.password}
          onChange={change('password')}
          error={errors.password}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          hint={isRegister ? 'At least 8 characters.' : undefined}
        />
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="muted">
        {isRegister ? (
          <>Already have an account? <Link to="/login">Sign in</Link></>
        ) : (
          <>New here? <Link to="/register">Create an account</Link></>
        )}
      </p>
    </section>
  );
}