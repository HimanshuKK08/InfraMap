import { Link, Navigate, useLocation } from 'react-router-dom';
import { Warning } from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import PublicLayout from '../layouts/PublicLayout.jsx';

const FIELDS = [
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    required: true,
    autoComplete: 'email',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    required: true,
    autoComplete: 'current-password',
  },
];

export default function LoginPage() {
  const { status, reason, login } = useAuth();
  const { state } = useLocation();

  if (status === 'signedIn') {
    return <Navigate to={state?.from ?? '/'} replace />;
  }
  return (
    <PublicLayout
      title="Log in"
      subtitle="Sign in to access your organizations, projects, and teams."
    >
      {reason === 'expired' && (
        <Warning>Your session has expired. Please log in again.</Warning>
      )}
      <Form
        fields={FIELDS}
        submitLabel="Log in"
        pendingLabel="Logging in…"
        fullWidthSubmit
        onSubmit={login}
      />
      <p className="text-sm text-slate-600">
        New to InfraMap?{' '}
        <Link to="/register" className="link">
          Create an account
        </Link>
      </p>
    </PublicLayout>
  );
}
