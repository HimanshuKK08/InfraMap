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

  const style = danger ? 'btn btn-danger' : 'btn';
  if (!confirm) {
    return (
      <div className="inline-block space-y-2">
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
        className="m-auto w-full max-w-md rounded border border-slate-200 p-6 text-left backdrop:bg-slate-900/40"
      >
        <div className="space-y-4">
          <h2 className="font-semibold">{label}</h2>
          <p className="text-sm whitespace-normal text-slate-700">{confirm}</p>
          <ErrorMessage error={error} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button type="button" className={style} disabled={pending} onClick={run}>
              {pending ? 'Working…' : 'Confirm'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
