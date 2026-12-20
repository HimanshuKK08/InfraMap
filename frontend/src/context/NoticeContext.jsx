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
  const notify = useCallback(
    (text) => setNotice(text && { text }),
    []
  );

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeContext value={notify}>
      {children}
      <div role="status" className="fixed right-4 bottom-4 z-10 max-w-sm">
        {notice && (
          <p className="rounded border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 shadow">
            {notice.text}
          </p>
        )}
      </div>
    </NoticeContext>
  );
}
