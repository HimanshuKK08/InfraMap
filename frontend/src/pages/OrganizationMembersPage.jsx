import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ActionButton from '../components/ActionButton.jsx';
import { ErrorMessage, Loading, StatusBadge } from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { Page, Section } from '../components/Page.jsx';
import Table from '../components/Table.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import {
  getOrganization,
  inviteMember,
  listOrganizationMembers,
  removeOrganizationMember,
} from '../services/organizations.js';
import {
  formatDate,
  formatDateTime,
  formatRole,
  invitationCreated,
} from '../utils/format.js';

const INVITE_FIELDS = [
  { name: 'email', label: 'Email', type: 'email', required: true, maxLength: 254 },
];

function Invitations({ organizationId }) {
  const notify = useNotify();
  const [created, setCreated] = useState([]);

  async function invite({ email }) {
    const { invitation } = await inviteMember(organizationId, email);
    notify(invitationCreated(invitation.email));
    setCreated((current) => [invitation, ...current]);
  }

  return (
    <Section title="Invite a member">
      <p className="text-sm text-slate-600">
        The invitation appears on the person's dashboard after they register or
        log in with this email address. Former members can be invited again.
      </p>
      <Form
        fields={INVITE_FIELDS}
        submitLabel="Create invitation"
        pendingLabel="Creating…"
        resetOnSuccess
        onSubmit={invite}
      />
      {created.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-medium">Invited just now</h3>
          <p className="text-xs text-slate-500">
            This list is cleared when you leave the page. InfraMap cannot list
            earlier invitations yet. People who accept appear under Members.
          </p>
          <Table
            columns={['Email', 'Expires']}
            rows={created.map(({ id, email, expiresAt }) => ({
              id,
              cells: [email, formatDateTime(expiresAt)],
            }))}
          />
        </>
      )}
    </Section>
  );
}

export default function OrganizationMembersPage() {
  const { organizationId } = useParams();
  const notify = useNotify();
  const { data, error, reload } = useLoad(
    () =>
      Promise.all([
        getOrganization(organizationId),
        listOrganizationMembers(organizationId),
      ]),
    organizationId
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const [organization, members] = data;

  const actionFor = ({ id, name, role, status }) => {
    if (status !== 'active') return null;
    // The backend has no way to hand over this role.
    if (role === 'organization_head') return null;
    return (
      <ActionButton
        label="Remove"
        danger
        confirm={`${name} loses access to ${organization.name} and all of its projects and teams.`}
        onAction={async () => {
          await removeOrganizationMember(organizationId, id);
          notify(`${name} removed`);
          reload();
        }}
      />
    );
  };

  return (
    <Page
      key={organizationId}
      title="Members and invitations"
      parents={[
        { to: `/organizations/${organizationId}`, label: organization.name },
      ]}
    >
      <Section title="Members">
        <Table
          columns={['Name', 'Email', 'Role', 'Status', 'Joined', 'Actions']}
          rows={members.map((member) => ({
            id: member.id,
            cells: [
              member.name,
              member.email,
              formatRole(member.role),
              <StatusBadge status={member.status} />,
              formatDate(member.joinedAt),
              actionFor(member),
            ],
          }))}
        />
      </Section>
      <Invitations organizationId={organizationId} />
    </Page>
  );
}
