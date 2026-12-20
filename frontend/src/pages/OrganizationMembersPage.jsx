import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ActionButton from '../components/ActionButton.jsx';
import Avatar from '../components/Avatar.jsx';
import {
  ErrorMessage,
  Loading,
  RoleBadge,
  StatusBadge,
} from '../components/Feedback.jsx';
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
  invitationCreated,
} from '../utils/format.js';

const INVITE_FIELDS = [
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    required: true,
    maxLength: 254,
  },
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
    <Section
      title="Invite a member"
      description="The invitation appears on the person's dashboard after they register or log in with this email address. Former members can be invited again."
    >
      <Form
        fields={INVITE_FIELDS}
        submitLabel="Create invitation"
        pendingLabel="Creating…"
        resetOnSuccess
        onSubmit={invite}
      />
      {created.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Invited in this session
          </h3>
          <p className="text-xs text-slate-500">
            This list resets when you leave the page. Accepted invitations
            appear under Members above.
          </p>
          <Table
            columns={['Email', 'Expires']}
            rows={created.map(({ id, email, expiresAt }) => ({
              id,
              cells: [email, formatDateTime(expiresAt)],
            }))}
          />
        </div>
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
        small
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
      subtitle={`Manage organization membership for ${organization.name}`}
      parents={[
        { to: `/organizations/${organizationId}`, label: organization.name },
      ]}
    >
      <Section title={`Members (${members.length})`}>
        <Table
          columns={['Member', 'Email', 'Role', 'Status', 'Joined', 'Actions']}
          rows={members.map((member) => ({
            id: member.id,
            cells: [
              <div className="flex items-center gap-2.5">
                <Avatar
                  name={member.name}
                  tone={
                    member.role === 'organization_head' ? 'primary' : 'neutral'
                  }
                  size="sm"
                />
                <span className="font-medium text-slate-900">
                  {member.name}
                </span>
              </div>,
              <span className="text-slate-500">{member.email}</span>,
              <RoleBadge role={member.role} />,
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
