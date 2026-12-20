import { Link, useNavigate, useParams } from 'react-router-dom';
import ActionButton from '../components/ActionButton.jsx';
import Expandable from '../components/Expandable.jsx';
import { Empty, ErrorMessage, Loading } from '../components/Feedback.jsx';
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
  if (!data) return <Loading />;

  const isPending = data.some(
    ({ team, status }) => team.id === teamId && status === 'pending'
  );
  if (isPending) {
    return (
      <p className="text-sm">
        Your request is waiting for a review.{' '}
        <Link to="/join-requests" className="link">
          See my join requests
        </Link>
      </p>
    );
  }
  return (
    <ActionButton
      label="Request to join"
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
      columns={['Name', 'Email', 'Requested', 'Actions']}
      rows={data.map(({ id, user, createdAt }) => ({
        id,
        cells: [
          user?.name,
          user?.email,
          formatDateTime(createdAt),
          <div className="flex gap-2">
            <ActionButton
              label="Approve"
              onAction={review(
                () => approveJoinRequest(id),
                `${user?.name} joined the team`
              )}
            />
            <ActionButton
              label="Reject"
              danger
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
    <>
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
    </>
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
      <span className="text-xs text-slate-500">Replace the lead first</span>
    ) : (
      <ActionButton
        label="Remove"
        danger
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
      parents={[{ to: `/projects/${project.id}`, label: project.name }]}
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
        {can.canRequestToJoin && <RequestToJoin teamId={teamId} />}
        {can.canEdit && (
          <Expandable label="Edit details">
            <Form
              fields={TEAM_FIELDS}
              initialValues={team}
              submitLabel="Save"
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
              'Name',
              'Email',
              'Role',
              ...(can.canManageMembers ? ['Actions'] : []),
            ]}
            rows={members.map((member) => ({
              id: member.id,
              cells: [
                member.name,
                member.email,
                formatRole(member.role),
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
          <Section title="Join requests">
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

      {can.canEdit && (
        <ActionButton
          label="Delete team"
          danger
          confirm={`${team.name} becomes inactive and its pending join requests are rejected. Its members stay in the project. This cannot be undone in InfraMap.`}
          onAction={async () => {
            await deleteTeam(teamId);
            notify('Team deleted');
            navigate(`/projects/${project.id}`);
          }}
        />
      )}
    </Page>
  );
}
