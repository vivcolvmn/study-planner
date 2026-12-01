import { useEffect, useRef, useState } from 'react';

const clock = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

// A work/break countdown. The parent remounts it (with a key) when the lengths change.
// It counts against the clock, so it stays accurate even if the tab is in the background.
export default function FocusTimer({ workMinutes, breakMinutes, fromSuggestion }) {
  const workMs = workMinutes * 60000;
  const breakMs = breakMinutes * 60000;
  const [phase, setPhase] = useState('work');
  const [remaining, setRemaining] = useState(workMs);
  const [running, setRunning] = useState(false);
  const [rounds, setRounds] = useState(0);
  const endsAt = useRef(0);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const left = endsAt.current - Date.now();
      if (left > 0) {
        setRemaining(left);
        return;
      }
      const next = phase === 'work' ? 'break' : 'work';
      const nextMs = next === 'work' ? workMs : breakMs;
      if (phase === 'work') setRounds((r) => r + 1);
      endsAt.current = Date.now() + nextMs;
      setPhase(next);
      setRemaining(nextMs);
    }, 250);
    return () => clearInterval(id);
  }, [running, phase, workMs, breakMs]);

  function start() {
    endsAt.current = Date.now() + remaining;
    setRunning(true);
  }
  function pause() {
    setRemaining(Math.max(0, endsAt.current - Date.now()));
    setRunning(false);
  }
  function reset() {
    setRunning(false);
    setPhase('work');
    setRemaining(workMs);
    setRounds(0);
  }

  return (
    <section className="card timer" aria-labelledby="timer-title">
      <h2 id="timer-title">Focus timer</h2>
      <p className="muted">
        {workMinutes} minutes of focus, then a {breakMinutes}-minute break.{' '}
        {fromSuggestion ? 'These are the settings you accepted.' : 'Accept a focus-interval suggestion below to change them.'}
      </p>
      <p className="timer-phase">{phase === 'work' ? 'Focus' : 'Break'}</p>
      <p className="timer-display" role="timer">{clock(remaining)}</p>
      <p className="sr-only" role="status">
        {running ? (phase === 'work' ? 'Focus time started.' : 'Break time started.') : 'Timer paused.'}
      </p>
      <div className="form-actions">
        {running ? (
          <button type="button" className="btn btn-primary" onClick={pause}>Pause</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={start}>Start</button>
        )}
        <button type="button" className="btn" onClick={reset}>Reset</button>
      </div>
      <p className="muted">{rounds} focus block{rounds === 1 ? '' : 's'} completed this visit.</p>
    </section>
  );
}