import { Link, useNavigate, useParams } from 'react-router-dom';
import ActionButton from '../components/ActionButton.jsx';
import Avatar from '../components/Avatar.jsx';
import Expandable from '../components/Expandable.jsx';
import {
  Empty,
  ErrorMessage,
  Loading,
  RoleBadge,
} from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { Details, Page, Section } from '../components/Page.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import { listProjectMembers } from '../services/projects.js';
import {
  addTeamMember,
  approveJoinRequest,
  assignTeamLead,
  deleteTeam,
  getTeam,
  listOwnJoinRequests,
  listTeamJoinRequests,
  rejectJoinRequest,
  removeTeamMember,
  requestToJoin,
  updateTeam,
} from '../services/teams.js';
import { TEAM_FIELDS, userField } from '../utils/fields.js';
import { formatDate, formatDateTime, formatRole } from '../utils/format.js';
import { getTeamPermissions } from '../utils/permissions.js';

// For project members who are not in this team.
function RequestToJoin({ teamId }) {
  const notify = useNotify();
  const { data, error, reload } = useLoad(listOwnJoinRequests);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading label="Checking request status…" />;

  const isPending = data.some(
    ({ team, status }) => team?.id === teamId && status === 'pending'
  );
  if (isPending) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        <span>Your join request is awaiting review.</span>
        <Link to="/join-requests" className="link font-semibold">
          View requests
        </Link>
      </div>
    );
  }
  return (
    <ActionButton
      label="Request to join"
      accent
      onAction={async () => {
        await requestToJoin(teamId);
        notify('Join request sent');
        reload();
      }}
    />
  );
}

function JoinRequests({ teamId, onChange }) {
  const { data, error, reload } = useLoad(() => listTeamJoinRequests(teamId));
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (data.length === 0) return <Empty>No pending requests.</Empty>;

  const review = (action, text) => async () => {
    await action();
    reload();
    onChange(text);
  };
  return (
    <Table
      columns={['Applicant', 'Email', 'Requested', 'Actions']}
      rows={data.map(({ id, user, createdAt }) => ({
        id,
        cells: [
          <div className="flex items-center gap-2.5">
            <Avatar name={user?.name} size="sm" />
            <span className="font-medium text-slate-900">{user?.name}</span>
          </div>,
          <span className="text-slate-500">{user?.email}</span>,
          formatDateTime(createdAt),
          <div className="flex gap-2">
            <ActionButton
              label="Approve"
              accent
              small
              onAction={review(
                () => approveJoinRequest(id),
                `${user?.name} joined the team`
              )}
            />
            <ActionButton
              label="Reject"
              danger
              small
              confirm={`${user?.name} will not join the team, but can ask again.`}
              onAction={review(() => rejectJoinRequest(id), 'Request rejected')}
            />
          </div>,
        ],
      }))}
    />
  );
}

// Adding members, and assigning the lead for those who may.
function ManagePeople({ team, canAssignLead, onAdd, onAssignLead }) {
  const { data, error, reload } = useLoad(() =>
    listProjectMembers(team.project.id)
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const memberIds = new Set(team.members.map(({ id }) => id));
  const candidates = data.filter(({ id }) => !memberIds.has(id));
  const leadCandidates = data.filter(({ id }) => id !== team.lead?.id);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Section title="Add a member">
        {candidates.length > 0 ? (
          <Form
            fields={[userField('Project member', candidates)]}
            submitLabel="Add to team"
            resetOnSuccess
            onSubmit={onAdd}
          />
        ) : (
          <Empty>Every project member is already in this team.</Empty>
        )}
      </Section>
      {canAssignLead && leadCandidates.length > 0 && (
        <Section title="Team Lead">
          <p className="text-sm text-slate-600">
            {team.lead
              ? `${team.lead.name} will stay in the team as a developer.`
              : 'This team has no Team Lead.'}{' '}
            Someone who is not in the team yet is added to it.
          </p>
          <Form
            fields={[userField('New Team Lead', leadCandidates)]}
            submitLabel={team.lead ? 'Replace Team Lead' : 'Assign Team Lead'}
            resetOnSuccess
            onSubmit={onAssignLead}
          />
        </Section>
      )}
    </div>
  );
}

export default function TeamPage() {
  const { teamId } = useParams();
  const { memberships, refresh } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  const { data: team, error, reload } = useLoad(() => getTeam(teamId), teamId);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!team) return <Loading />;

  const can = getTeamPermissions(memberships, team);
  const { project, lead, members } = team;

  // The change can also affect the user's own roles and navigation.
  const finish = (text) => {
    notify(text);
    reload();
    refresh();
  };

  const actionFor = ({ id, name, role }) =>
    role === 'team_lead' ? (
      <span className="text-xs text-slate-400">Replace the lead first</span>
    ) : (
      <ActionButton
        label="Remove"
        danger
        small
        confirm={`${name} leaves this team but stays in the project.`}
        onAction={async () => {
          await removeTeamMember(teamId, id);
          finish(`${name} removed from the team`);
        }}
      />
    );

  return (
    <Page
      key={teamId}
      title={team.name}
      subtitle={`Team in ${project.name}`}
      parents={[{ to: `/projects/${project.id}`, label: project.name }]}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {can.canRequestToJoin && <RequestToJoin teamId={teamId} />}
          {can.canEdit && (
            <ActionButton
              label="Delete team"
              danger
              small
              confirm={`${team.name} becomes inactive and its pending join requests are rejected. Its members stay in the project. This cannot be undone in InfraMap.`}
              onAction={async () => {
                await deleteTeam(teamId);
                notify('Team deleted');
                navigate(`/projects/${project.id}`);
              }}
            />
          )}
        </div>
      }
    >
      <Section title="Details">
        <Details
          items={[
            ['Project', project.name],
            ['Description', team.description],
            [
              'Team Lead',
              lead ? `${lead.name} (${lead.email})` : 'Not assigned',
            ],
            [
              'Your role',
              team.yourRole ? formatRole(team.yourRole) : 'Not in this team',
            ],
            ['Created', formatDate(team.createdAt)],
          ]}
        />
        {can.canEdit && (
          <Expandable label="Edit team details">
            <Form
              fields={TEAM_FIELDS}
              initialValues={team}
              submitLabel="Save changes"
              onSubmit={async (values) => {
                await updateTeam(teamId, values);
                finish('Team updated');
              }}
            />
          </Expandable>
        )}
      </Section>

      <Section title={`Team members (${members.length})`}>
        {members.length > 0 ? (
          <Table
            columns={[
              'Member',
              'Email',
              'Role',
              ...(can.canManageMembers ? ['Actions'] : []),
            ]}
            rows={members.map((member) => ({
              id: member.id,
              cells: [
                <div className="flex items-center gap-2.5">
                  <Avatar
                    name={member.name}
                    tone={member.role === 'team_lead' ? 'primary' : 'neutral'}
                    size="sm"
                  />
                  <span className="font-medium text-slate-900">
                    {member.name}
                  </span>
                </div>,
                <span className="text-slate-500">{member.email}</span>,
                <RoleBadge role={member.role} />,
                ...(can.canManageMembers ? [actionFor(member)] : []),
              ],
            }))}
          />
        ) : (
          <Empty>No members yet.</Empty>
        )}
      </Section>

      {can.canManageMembers && (
        <>
          <Section title="Pending join requests">
            <JoinRequests teamId={teamId} onChange={finish} />
          </Section>
          <ManagePeople
            team={team}
            canAssignLead={can.canEdit}
            onAdd={async ({ userId }) => {
              await addTeamMember(teamId, userId);
              finish('Member added to the team');
            }}
            onAssignLead={async ({ userId }) => {
              await assignTeamLead(teamId, userId);
              finish('Team Lead assigned');
            }}
          />
        </>
      )}
    </Page>
  );
}
