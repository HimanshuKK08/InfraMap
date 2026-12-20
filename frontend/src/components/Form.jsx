import { Eye, EyeOff } from 'lucide-react';
import { useId, useState } from 'react';
import { useNotify } from '../context/NoticeContext.jsx';
import { ErrorMessage } from './Feedback.jsx';

function Field({ field, defaultValue, error }) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  const { label, type = 'text', help, options, ...attributes } = field;
  const hint = error ?? help;
  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  const props = {
    id,
    defaultValue,
    className: `input ${isPassword ? 'pr-10' : ''} ${
      error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15' : ''
    }`,
    'aria-invalid': Boolean(error),
    'aria-describedby': hint ? `${id}-hint` : undefined,
    ...attributes,
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {label}
        {!field.required && (
          <span className="font-normal text-slate-400"> (optional)</span>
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
        <div className="relative">
          <input type={resolvedType} {...props} />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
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
  fullWidthSubmit = false,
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
      <button
        type="submit"
        className={`btn btn-primary ${fullWidthSubmit ? 'w-full' : ''}`}
        disabled={pending}
      >
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
