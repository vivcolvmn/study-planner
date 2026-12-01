import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../api/useLoad.js';
import AIStatusNotice from '../components/AIStatusNotice.jsx';
import { TextField } from '../components/Fields.jsx';
import FocusTimer from '../components/FocusTimer.jsx';
import Notice from '../components/Notice.jsx';
import { ErrorMessage, Loading } from '../components/StateViews.jsx';
import SuggestionCard from '../components/SuggestionCard.jsx';
import { localNowMinutes, localToday } from '../util/dates.js';
import { describeResult } from '../util/suggestionText.js';
import { useAction } from '../util/useAction.js';
import { useTitle } from '../util/useTitle.js';

export default function SuggestionsPage() {
  const { plan } = useOutletContext();
  useTitle(`Suggestions · ${plan.title}`);

  const load = useCallback(async () => {
    const [status, suggestions, subjects, tasks] = await Promise.all([
      api.get('/ai/status'),
      api.get(`/plans/${plan.id}/suggestions`),
      api.get(`/plans/${plan.id}/subjects`),
      api.get(`/plans/${plan.id}/tasks`),
    ]);
    return { status, suggestions: suggestions.suggestions, subjects: subjects.subjects, tasks: tasks.tasks };
  }, [plan.id]);
  const { data, error, reload } = useLoad(load);
  const [guidance, setGuidance] = useState('');
  const [notice, setNotice] = useState(null);
  const generating = useAction();
  const resolving = useAction();

  if (error) return <ErrorMessage message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading suggestions…" />;

  const lookups = {
    outcomeById: new Map(data.subjects.flatMap((s) => s.outcomes).map((o) => [o.id, o])),
    taskById: new Map(data.tasks.map((t) => [t.id, t])),
  };
  const pending = data.suggestions.filter((s) => s.status === 'pending');
  const history = data.suggestions.filter((s) => s.status !== 'pending');
  // The list is newest first, so the first match is the most recently accepted focus interval.
  const focus = data.suggestions.find(
    (s) => s.kind === 'focus_interval' && (s.status === 'accepted' || s.status === 'adapted'),
  );
  const work = focus?.payload.workMinutes ?? 25;
  const rest = focus?.payload.breakMinutes ?? 5;

  async function generate(event) {
    event.preventDefault();
    setNotice(null);
    await generating.run(async () => {
      const result = await api.post(`/plans/${plan.id}/suggestions/generate`, {
        today: localToday(),
        nowMinutes: localNowMinutes(),
        guidance: guidance.trim(),
      });
      const skipped = result.skipped.rejected + result.skipped.malformed;
      setNotice({
        kind: 'success',
        title: result.message ?? `Added ${result.suggestions.length} suggestion${result.suggestions.length === 1 ? '' : 's'}.`,
        items: skipped ? [`${skipped} idea${skipped === 1 ? '' : 's'} did not fit your plan and ${skipped === 1 ? 'was' : 'were'} left out.`] : [],
      });
    });
    reload();
  }

  async function accept(suggestion) {
    setNotice(null);
    const ok = await resolving.run(async () => {
      const result = await api.post(`/suggestions/${suggestion.id}/resolve`, { action: 'accept' });
      setNotice(describeResult(result, plan.id));
    });
    if (ok) reload();
  }

  async function dismiss(suggestion) {
    setNotice(null);
    const ok = await resolving.run(async () => {
      const result = await api.post(`/suggestions/${suggestion.id}/resolve`, { action: 'dismiss' });
      setNotice(describeResult(result, plan.id));
    });
    if (ok) reload();
  }

  // Throws on failure, so the adapt form can show field errors.
  async function adapt(suggestion, changes) {
    const result = await api.post(`/suggestions/${suggestion.id}/resolve`, { action: 'adapt', changes });
    setNotice(describeResult(result, plan.id));
  }

  return (
    <>
      <p className="muted">
        Practical ideas for using your time: splitting big tasks, reprioritising, adding review time, and working in focus
        blocks. Accept an idea to apply it, adapt it first if it is close, or dismiss it. Dismissed ideas are not suggested again.
      </p>

      <FocusTimer key={`${work}-${rest}`} workMinutes={work} breakMinutes={rest} fromSuggestion={Boolean(focus)} />

      <AIStatusNotice status={data.status} />
      <section className="card" aria-labelledby="suggest-title">
        <h2 id="suggest-title">Get suggestions</h2>
        <form onSubmit={generate} noValidate>
          <TextField
            label="Preferences (optional)"
            multiline
            value={guidance}
            onChange={(event) => setGuidance(event.target.value)}
            maxLength={500}
            hint="For example: “I get tired after 45 minutes” or “Exams matter most to me”."
          />
          {generating.error && <ErrorMessage message={generating.error} />}
          <button type="submit" className="btn btn-primary" disabled={generating.busy || !data.status.configured}>
            {generating.busy ? 'Thinking…' : 'Suggest ideas'}
          </button>
          {generating.busy && <Loading label="Asking the AI. This can take up to a minute." />}
        </form>
      </section>

      <Notice notice={notice} onDismiss={() => setNotice(null)} />
      {resolving.error && <ErrorMessage message={resolving.error} />}

      <section aria-labelledby="pending-title">
        <h2 id="pending-title">Waiting for your decision</h2>
        {pending.length === 0 && (
          <p className="muted">No suggestions waiting. Ask for ideas above, ideally after your tasks and schedule are set up.</p>
        )}
        {pending.map((s) => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            lookups={lookups}
            busy={resolving.busy}
            onAccept={() => accept(s)}
            onDismiss={() => dismiss(s)}
            onAdapt={(changes) => adapt(s, changes)}
            onChanged={reload}
          />
        ))}
      </section>

      {history.length > 0 && (
        <section aria-labelledby="history-title">
          <details>
            <summary id="history-title">Earlier suggestions ({history.length})</summary>
            {history.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} lookups={lookups} busy onChanged={reload} />
            ))}
          </details>
        </section>
      )}
    </>
  );
}