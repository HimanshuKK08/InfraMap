export function Loading() {
  return (
    <p role="status" className="py-6 text-sm text-slate-500">
      Loading…
    </p>
  );
}

// Forms show field errors next to each field; elsewhere they are listed here.
export function ErrorMessage({ error, onRetry, hideFields = false }) {
  if (!error) return null;
  const details = hideFields ? [] : Object.values(error.fields ?? {});
  return (
    <div
      role="alert"
      className="rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      <p>{[error.message, ...details].join('. ')}</p>
      {onRetry && (
        <button type="button" className="btn mt-2" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Warning({ children }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      {children}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="text-sm text-slate-500">{children}</p>;
}

const STATUS_STYLES = {
  active: 'bg-green-100 text-green-800',
  approved: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  rejected: 'bg-red-100 text-red-800',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-200 text-slate-700';
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${style}`}>
      {status}
    </span>
  );
}
