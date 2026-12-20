import { Link } from 'react-router-dom';
import { Empty, ErrorMessage, Loading } from '../components/Feedback.jsx';
import { Page, Section } from '../components/Page.jsx';
import PendingInvitations from '../components/PendingInvitations.jsx';
import Table from '../components/Table.jsx';
import OrganizationTable from '../components/OrganizationTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useLoad from '../hooks/useLoad.js';
import { getDashboard } from '../services/auth.js';
import { formatRole } from '../utils/format.js';

function ProjectTable({ projects }) {
  return (
    <Table
      columns={['Project', 'Your role', 'Project Lead', 'Teams', 'Members']}
      rows={projects.map(({ id, name, yourRole, lead, statistics }) => ({
        id,
        cells: [
          <Link to={`/projects/${id}`} className="link">
            {name}
          </Link>,
          yourRole ? formatRole(yourRole) : '—',
          lead?.name ?? 'Not assigned',
          statistics.totalTeams,
          statistics.totalMembers,
        ],
      }))}
    />
  );
}

// One section for each level the user has a role in.
export default function OverviewPage() {
  const { user, memberships } = useAuth();
  const { data, error, reload } = useLoad(getDashboard);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { platform, organizations, projects } = data;
  const isEmpty = !platform && !organizations.length && !projects.length;

  return (
    <Page title="Overview">
      <PendingInvitations onAccepted={reload} />
      {platform && (
        <Section title={`Organizations (${platform.totalOrganizations})`}>
          <OrganizationTable organizations={platform.organizations} />
        </Section>
      )}
      {organizations.map((organization) => {
        const { id, name, statistics } = organization;
        return (
          <Section key={id} title={name}>
            <p className="text-sm text-slate-600">
              You are the Organization Head. Projects: {statistics.totalProjects}
              , teams: {statistics.totalTeams}, members:{' '}
              {statistics.totalMembers}.
            </p>
            {organization.projects.length > 0 ? (
              <ProjectTable projects={organization.projects} />
            ) : (
              <Empty>
                No projects yet.{' '}
                <Link to={`/organizations/${id}/projects`} className="link">
                  Create the first project
                </Link>
              </Empty>
            )}
          </Section>
        );
      })}
      {projects.length > 0 && (
        <Section title="My projects">
          <ProjectTable projects={projects} />
        </Section>
      )}
      {isEmpty && (
        <Empty>
          {memberships.organizations.length > 0
            ? `You belong to ${memberships.organizations
                .map(({ name }) => name)
                .join(', ')}, but not to a project yet. The Organization Head can add you to one.`
            : `You do not belong to an active organization yet. When someone invites ${user.email}, the invitation appears here.`}
        </Empty>
      )}
    </Page>
  );
}
