import { useId } from 'react';

function ids(hint, error) {
  return { hint: hint ? 'hint' : null, error: error ? 'error' : null };
}

// A labelled text input (or textarea) with an optional hint and error message.
export function TextField({ label, error, hint, multiline = false, ...props }) {
  const id = useId();
  const Control = multiline ? 'textarea' : 'input';
  const present = ids(hint, error);
  const describedBy = [present.hint && `${id}-hint`, present.error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function SelectField({ label, error, hint, children, ...props }) {
  const id = useId();
  const present = ids(hint, error);
  const describedBy = [present.hint && `${id}-hint`, present.error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      >
        {children}
      </select>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}