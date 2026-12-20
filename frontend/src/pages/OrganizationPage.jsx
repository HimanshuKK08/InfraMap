import { Layers, Users } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ActionButton from '../components/ActionButton.jsx';
import Expandable from '../components/Expandable.jsx';
import { ErrorMessage, Loading, StatusBadge } from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { Details, Page, Section } from '../components/Page.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import {
  deleteOrganization,
  getOrganization,
  inviteHead,
  updateOrganization,
} from '../services/organizations.js';
import { HEAD_EMAIL_FIELD, ORGANIZATION_FIELDS } from '../utils/fields.js';
import { formatDate, invitationCreated } from '../utils/format.js';
import { isHeadOf } from '../utils/permissions.js';

// Shared by the Platform Admin, who sees only these details, and the
// Organization Head, who can also open projects and members.
export default function OrganizationPage() {
  const { organizationId } = useParams();
  const { user, memberships, refresh } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  const { data, error, reload } = useLoad(
    () => getOrganization(organizationId),
    organizationId
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const isAdmin = user.platformRole === 'platform_admin';
  const isHead = isHeadOf(memberships, organizationId);
  const isOpen = data.status !== 'inactive';

  return (
    <Page
      key={organizationId}
      title={data.name}
      subtitle={data.description || 'Organization profile and onboarding status'}
      parents={
        isAdmin
          ? [{ to: '/organizations', label: 'Organizations' }]
          : [{ to: '/', label: 'Overview' }]
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {isHead && (
            <>
              <Link to="projects" className="btn btn-primary btn-sm">
                <Layers className="h-3.5 w-3.5" />
                Projects
              </Link>
              <Link to="members" className="btn btn-sm">
                <Users className="h-3.5 w-3.5" />
                Members &amp; invitations
              </Link>
            </>
          )}
          {isAdmin && isOpen && (
            <ActionButton
              label="Delete organization"
              danger
              small
              confirm={`${data.name} becomes inactive. Everyone in it loses access to its projects and teams, and pending invitations stop working. This cannot be undone in InfraMap.`}
              onAction={async () => {
                await deleteOrganization(organizationId);
                notify('Organization deleted');
                navigate('/organizations');
              }}
            />
          )}
        </div>
      }
    >
      <Section title="Details">
        <Details
          items={[
            ['Status', <StatusBadge status={data.status} />],
            ['Description', data.description],
            [
              'Organization Head',
              data.head
                ? `${data.head.name} (${data.head.email})`
                : 'Not onboarded yet',
            ],
            ['Head contact email', data.headEmail],
            ['Created', formatDate(data.createdAt)],
          ]}
        />
        {isOpen && (
          <Expandable label="Edit organization details">
            <Form
              fields={ORGANIZATION_FIELDS}
              initialValues={data}
              submitLabel="Save changes"
              onSubmit={async (values) => {
                await updateOrganization(organizationId, values);
                notify('Organization updated');
                reload();
                refresh();
              }}
            />
          </Expandable>
        )}
      </Section>

      {isAdmin && data.status === 'pending' && (
        <Section
          title="Organization Head invitation"
          description="Reissue the onboarding invitation if it expired, was rejected, or needs a different email."
        >
          <p className="text-sm text-slate-600">
            The Organization Head sees the invitation on their dashboard after
            logging in with <strong className="text-slate-900">{data.headEmail}</strong>.
          </p>
          <Form
            key={data.headEmail}
            fields={[HEAD_EMAIL_FIELD]}
            initialValues={data}
            submitLabel="Create new invitation"
            pendingLabel="Creating…"
            onSubmit={async ({ headEmail }) => {
              const { invitation } = await inviteHead(
                organizationId,
                headEmail
              );
              notify(invitationCreated(invitation.email));
              reload();
            }}
          />
        </Section>
      )}
    </Page>
  );
}
