import { useId, useState } from 'react';
import { useNotify } from '../context/NoticeContext.jsx';
import { ErrorMessage } from './Feedback.jsx';

function Field({ field, defaultValue, error }) {
  const id = useId();
  const { label, type = 'text', help, options, ...attributes } = field;
  const hint = error ?? help;
  const props = {
    id,
    defaultValue,
    className: 'input',
    'aria-invalid': Boolean(error),
    'aria-describedby': hint ? `${id}-hint` : undefined,
    ...attributes,
  };

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {!field.required && (
          <span className="font-normal text-slate-500"> (optional)</span>
        )}
      </label>
      {type === 'textarea' && <textarea rows={3} {...props} />}
      {type === 'select' && (
        <select {...props}>
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
      {type !== 'textarea' && type !== 'select' && (
        <input type={type} {...props} />
      )}
      {hint && (
        <p
          id={`${id}-hint`}
          className={`text-xs ${error ? 'text-red-700' : 'text-slate-500'}`}
        >
          {hint}
        </p>
      )}
    </div>
  );
}

// fields: [{ name, label, type, required, help, ...input attributes }]
// onSubmit receives the values by field name. If it throws, the message is
// shown and the entered values stay in place.
export default function Form({
  fields,
  initialValues = {},
  submitLabel,
  pendingLabel = 'Saving…',
  resetOnSuccess = false,
  onSubmit,
}) {
  const notify = useNotify();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setPending(true);
    setError(null);
    notify(null); // an old success message must not appear next to a new error
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      if (resetOnSuccess) form.reset();
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-lg space-y-4">
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          defaultValue={initialValues[field.name] ?? ''}
          error={error?.fields?.[field.name]}
        />
      ))}
      <ErrorMessage error={error} hideFields />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
