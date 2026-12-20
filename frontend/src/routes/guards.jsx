import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// Waits until it is known whether the stored token is still valid.
export function SessionGate({ children }) {
  const { status, error, refresh } = useAuth();
  if (status === 'loading') {
    return (
      <div className="p-6">
        <Loading />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorMessage error={error} onRetry={refresh} />
      </div>
    );
  }
  return children;
}

export function RequireAuth() {
  const { status, reason } = useAuth();
  const location = useLocation();
  if (status === 'signedIn') return <Outlet />;

  // Return here after signing in, except after a deliberate logout: the next
  // person may be somebody else.
  const from = reason === 'logout' ? undefined : location;
  return <Navigate to="/login" replace state={{ from }} />;
}

// Only hides the pages. The backend rejects the requests as well.
export function RequirePlatformAdmin() {
  const { user } = useAuth();
  if (user.platformRole === 'platform_admin') return <Outlet />;
  return (
    <ErrorMessage
      error={{ message: 'Only a Platform Admin can open this page.' }}
    />
  );
}
