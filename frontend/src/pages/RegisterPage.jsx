import { Link, Navigate } from 'react-router-dom';
import Form from '../components/Form.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import PublicLayout from '../layouts/PublicLayout.jsx';

const FIELDS = [
  {
    name: 'name',
    label: 'Full name',
    required: true,
    minLength: 2,
    maxLength: 80,
    autoComplete: 'name',
  },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    required: true,
    maxLength: 254,
    autoComplete: 'email',
    help: 'If you have been invited, use the invited email address.',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    required: true,
    minLength: 8,
    autoComplete: 'new-password',
    help: 'At least 8 characters.',
  },
  {
    name: 'confirmation',
    label: 'Repeat password',
    type: 'password',
    required: true,
    autoComplete: 'new-password',
  },
];

export default function RegisterPage() {
  const { status, register } = useAuth();
  const notify = useNotify();

  if (status === 'signedIn') return <Navigate to="/" replace />;
  return (
    <PublicLayout
      title="Create your account"
      subtitle="Join an invited organization or set up your engineering profile."
    >
      <Form
        fields={FIELDS}
        submitLabel="Create account"
        pendingLabel="Creating account…"
        fullWidthSubmit
        onSubmit={async ({ confirmation, ...values }) => {
          if (confirmation !== values.password) {
            throw Object.assign(new Error('The passwords do not match.'), {
              fields: { confirmation: 'Repeat the same password.' },
            });
          }
          await register(values);
          notify('Account created');
        }}
      />
      <p className="text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>
    </PublicLayout>
  );
}
