import {
  ArrowRight,
  Building2,
  FolderGit2,
  Layers,
  Plus,
  Shield,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import {
  Empty,
  ErrorMessage,
  Loading,
  RoleBadge,
} from '../components/Feedback.jsx';
import OrganizationTable from '../components/OrganizationTable.jsx';
import { Page, Section } from '../components/Page.jsx';
import PendingInvitations from '../components/PendingInvitations.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useLoad from '../hooks/useLoad.js';
import { getDashboard } from '../services/auth.js';

function StatPill({ icon: Icon, label, value }) {
  return (
    <div className="surface flex items-center gap-3 px-4 py-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-lg font-bold tracking-tight text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

function ProjectCard({ project }) {
  const { id, name, description, repositoryUrl, yourRole, lead, statistics } =
    project;
  return (
    <div className="surface flex flex-col justify-between p-5 transition-all duration-150 hover:border-teal-500/60 hover:shadow-sm">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/projects/${id}`}
            className="text-base font-bold tracking-tight text-slate-900 hover:text-teal-700"
          >
            {name}
          </Link>
          {yourRole && <RoleBadge role={yourRole} />}
        </div>

        {description ? (
          <p className="line-clamp-2 text-sm text-slate-600">{description}</p>
        ) : (
          <p className="text-xs text-slate-400 italic">No description</p>
        )}

        {repositoryUrl && (
          <p className="flex items-center gap-1.5 truncate font-mono text-xs text-slate-500">
            <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{repositoryUrl}</span>
          </p>
        )}
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {lead ? (
              <>
                <Avatar name={lead.name} tone="primary" size="xs" />
                <span className="truncate text-slate-700">
                  <span className="text-slate-400">Lead:</span> {lead.name}
                </span>
              </>
            ) : (
              <span className="text-amber-700">No Project Lead assigned</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3 text-slate-500">
            <span>{statistics.totalTeams} teams</span>
            <span>{statistics.totalMembers} members</span>
          </div>
        </div>

        <Link
          to={`/projects/${id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-800"
        >
          Open project hierarchy
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { user, memberships } = useAuth();
  const { data, error, reload } = useLoad(getDashboard);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { platform, organizations, projects } = data;
  const isEmpty = !platform && !organizations.length && !projects.length;
  const hasNoTeams =
    projects.length > 0 && memberships.teams.length === 0 && organizations.length === 0;

  return (
    <Page
      title={`Welcome back, ${user.name.split(' ')[0]}`}
      subtitle="Your workspace overview across organizations, projects, and teams."
      actions={
        platform && (
          <Link to="/organizations/new" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Create organization
          </Link>
        )
      }
    >
      <PendingInvitations onAccepted={reload} />

      {/* Platform Admin View */}
      {platform && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatPill
              icon={Building2}
              label="Total organizations"
              value={platform.totalOrganizations}
            />
            <StatPill
              icon={Shield}
              label="Active"
              value={
                platform.organizations.filter((o) => o.status === 'active')
                  .length
              }
            />
            <StatPill
              icon={Layers}
              label="Pending onboarding"
              value={
                platform.organizations.filter((o) => o.status === 'pending')
                  .length
              }
            />
          </div>
          <Section
            title="Organizations"
            description="Platform Admins manage organization onboarding without access to internal projects or members."
          >
            <OrganizationTable organizations={platform.organizations} />
          </Section>
        </div>
      )}

      {/* Organization Head View */}
      {organizations.map((organization) => {
        const { id, name, description, statistics } = organization;
        return (
          <div key={id} className="space-y-4">
            <div className="surface p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-white uppercase">
                      Organization Head
                    </span>
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {name}
                  </h2>
                  {description && (
                    <p className="max-w-2xl text-sm text-slate-600">
                      {description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/organizations/${id}/members`} className="btn btn-sm">
                    Members &amp; invitations
                  </Link>
                  <Link
                    to={`/organizations/${id}/projects`}
                    className="btn btn-primary btn-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Manage projects
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <StatPill
                  icon={Layers}
                  label="Projects"
                  value={statistics.totalProjects}
                />
                <StatPill
                  icon={Shield}
                  label="Teams"
                  value={statistics.totalTeams}
                />
                <StatPill
                  icon={Users}
                  label="Organization members"
                  value={statistics.totalMembers}
                />
              </div>
            </div>

            {organization.projects.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {organization.projects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            ) : (
              <Empty>
                No projects yet.{' '}
                <Link to={`/organizations/${id}/projects`} className="link">
                  Create the first project
                </Link>
              </Empty>
            )}
          </div>
        );
      })}

      {/* Developer with project membership but no team yet */}
      {hasNoTeams && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-5 py-4 text-sm text-teal-950">
          <p className="font-semibold">You are not in a team yet</p>
          <p className="mt-1 text-teal-800">
            Open any of your projects below to explore its teams, inspect team
            members, and submit a join request.
          </p>
        </div>
      )}

      {/* Project Lead / Team Lead / Developer Projects */}
      {projects.length > 0 && (
        <Section
          title="My projects"
          description="Select a project to explore its interactive team and member hierarchy."
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </Section>
      )}

      {/* Quick Team Strip for Team Leads and Developers */}
      {memberships.teams.length > 0 && (
        <Section title="My teams">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {memberships.teams.map(({ id, name, role }) => (
              <Link
                key={id}
                to={`/teams/${id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 px-4 py-3 transition-colors hover:border-teal-500 hover:bg-white"
              >
                <span className="truncate text-sm font-semibold text-slate-900">
                  {name}
                </span>
                <RoleBadge role={role} />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {isEmpty && (
        <Section title="Getting started">
          <Empty>
            {memberships.organizations.length > 0
              ? `You belong to ${memberships.organizations
                  .map(({ name }) => name)
                  .join(', ')}, but have not been assigned to a project yet. Your Organization Head can add you to a project.`
              : `You do not belong to an active organization yet. When someone invites ${user.email}, your invitation will appear at the top of this page.`}
          </Empty>
        </Section>
      )}
    </Page>
  );
}
