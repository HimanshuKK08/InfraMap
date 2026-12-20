import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorMessage, Loading, Warning } from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { Page, Section } from '../components/Page.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import {
  createOrganization,
  listOrganizations,
} from '../services/organizations.js';
import { HEAD_EMAIL_FIELD, ORGANIZATION_FIELDS } from '../utils/fields.js';
import { invitationCreated } from '../utils/format.js';

const isUnclear = ({ status }) => status === 0 || status >= 500;

function UnclearResult({ attempt, onReturn }) {
  const { data, error, reload } = useLoad(listOrganizations);
  if (error) {
    return (
      <>
        <Warning>
          <p>
            It is not known whether the organization was created. Check this
            before you create it again.
          </p>
        </Warning>
        <ErrorMessage error={error} onRetry={reload} />
      </>
    );
  }
  if (!data) return <Loading />;

  const created = data.filter(
    ({ id, name }) => name === attempt.values.name && !attempt.knownIds.has(id)
  );
  if (created.length > 0) {
    return (
      <Warning>
        <p>
          The request ended with an error, but the organization exists. Do not
          create it again. The invitation was created with it.
        </p>
        {created.map(({ id, name }) => (
          <p key={id}>
            <Link to={`/organizations/${id}`} className="link">
              Open {name}
            </Link>
          </p>
        ))}
      </Warning>
    );
  }
  return (
    <Warning>
      <p>{attempt.error.message}</p>
      <p>
        {attempt.error.status === 0
          ? 'The organization is not in the list so far, but the server may still be working on it. Wait a moment and check again before you create it again.'
          : 'The organization was not created, so you can try again.'}
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm" onClick={reload}>
          Check again
        </button>
        <button type="button" className="btn btn-sm" onClick={onReturn}>
          Back to the form
        </button>
      </div>
    </Warning>
  );
}

export default function CreateOrganizationPage() {
  const navigate = useNavigate();
  const notify = useNotify();
  const [attempt, setAttempt] = useState(null);
  const [showResult, setShowResult] = useState(false);

  async function handleSubmit({ name, ...rest }) {
    const values = { name: name.trim(), ...rest };
    const known = await listOrganizations();
    try {
      const { organization } = await createOrganization(values);
      notify(`Organization created. ${invitationCreated(organization.headEmail)}`);
      navigate(`/organizations/${organization.id}`);
    } catch (error) {
      if (!isUnclear(error)) throw error;
      const knownIds = new Set(known.map(({ id }) => id));
      setAttempt({ values, error, knownIds });
      setShowResult(true);
    }
  }

  return (
    <Page
      title="Create organization"
      subtitle="Onboard a new organization and issue its Organization Head invitation."
      parents={[{ to: '/organizations', label: 'Organizations' }]}
    >
      <Section title="Organization details">
        {showResult ? (
          <UnclearResult
            attempt={attempt}
            onReturn={() => setShowResult(false)}
          />
        ) : (
          <>
            <p className="text-sm text-slate-600">
              The Organization Head sees an invitation on their dashboard after
              they register or log in with this email address. The organization
              becomes active when they accept it.
            </p>
            <Form
              fields={[...ORGANIZATION_FIELDS, HEAD_EMAIL_FIELD]}
              initialValues={attempt?.values}
              submitLabel="Create organization"
              pendingLabel="Creating…"
              onSubmit={handleSubmit}
            />
          </>
        )}
      </Section>
    </Page>
  );
}
