import { CheckCircle2, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

const NoticeContext = createContext(null);

// const notify = useNotify();
// notify('Project created') shows a message and notify(null) removes it.
export const useNotify = () => useContext(NoticeContext);

// Shows success messages, also when the action moves to another page.
export function NoticeProvider({ children }) {
  const [notice, setNotice] = useState(null);
  const notify = useCallback((text) => setNotice(text && { text }), []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeContext value={notify}>
      {children}
      <div
        role="status"
        className="fixed right-4 bottom-4 z-50 max-w-sm"
      >
        {notice && (
          <div className="animate-panel-reveal flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400" />
            <p className="flex-1">{notice.text}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 transition-colors hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </NoticeContext>
  );
}
