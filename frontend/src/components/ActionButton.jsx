import { AlertTriangle } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNotify } from '../context/NoticeContext.jsx';
import { ErrorMessage } from './Feedback.jsx';

// Runs an action and shows its error. With `confirm` (a sentence describing
// the consequences) it asks first, in a dialog.
export default function ActionButton({
  label,
  onAction,
  confirm,
  danger = false,
  accent = false,
  small = false,
}) {
  const dialog = useRef(null);
  const notify = useNotify();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setPending(true);
    setError(null);
    notify(null);
    try {
      await onAction();
      dialog.current?.close();
    } catch (caught) {
      setError(caught);
    } finally {
      setPending(false);
    }
  }

  const variant = danger ? 'btn-danger' : accent ? 'btn-accent' : '';
  const style = `btn ${variant} ${small ? 'btn-sm' : ''}`.trim();

  if (!confirm) {
    return (
      <div className="inline-flex flex-col items-start gap-2">
        <button type="button" className={style} disabled={pending} onClick={run}>
          {pending ? 'Working…' : label}
        </button>
        <ErrorMessage error={error} />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={style}
        onClick={() => {
          setError(null);
          dialog.current.showModal();
        }}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        className="m-auto w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-left shadow-xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px]"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            {danger && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </span>
            )}
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">{label}</h2>
              <p className="text-sm whitespace-normal text-slate-600">
                {confirm}
              </p>
            </div>
          </div>
          <ErrorMessage error={error} />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
              disabled={pending}
              onClick={run}
            >
              {pending ? 'Working…' : 'Confirm'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
