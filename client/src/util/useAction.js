import { useState } from 'react';

// Runs a one-off action (delete, quick status change). Tracks whether one is running and the
// last error, which the page shows in a banner. run() resolves true when it succeeded.
export function useAction() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, run };
}