import { useNavigate, useParams } from 'react-router-dom';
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
import ProjectHierarchy from '../components/ProjectHierarchy.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import { listOrganizationMembers } from '../services/organizations.js';
import {
  addProjectMember,
  assignProjectLead,
  deleteProject,
  getProjectDashboard,
  removeProjectMember,
  updateProject,
} from '../services/projects.js';
import { PROJECT_FIELDS, userField } from '../utils/fields.js';
import { formatDate, formatRole } from '../utils/format.js';
import { getProjectPermissions } from '../utils/permissions.js';

function AddMember({ project, onAdd }) {
  const { data, error, reload } = useLoad(
    () => listOrganizationMembers(project.organization),
    project.organization
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading organization members…" />;

  const memberIds = new Set(project.members.map(({ id }) => id));
  const candidates = data.filter(
    ({ id, status }) => status === 'active' && !memberIds.has(id)
  );
  if (candidates.length === 0) {
    return <Empty>Every organization member is already in this project.</Empty>;
  }
  return (
    <Form
      fields={[userField('Add an organization member', candidates)]}
      submitLabel="Add to project"
      resetOnSuccess
      onSubmit={onAdd}
    />
  );
}

export default function ProjectPage() {
  const { projectId } = useParams();
  const { memberships, refresh } = useAuth();
  const navigate = useNavigate();
  const notify = useNotify();
  const {
    data: project,
    error,
    reload,
  } = useLoad(() => getProjectDashboard(projectId), projectId);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!project) return <Loading />;

  const can = getProjectPermissions(memberships, project);
  const { lead, members } = project;
  const organization = memberships.organizations.find(
    ({ id }) => id === project.organization
  );
  const leadCandidates = members.filter(({ id }) => id !== lead?.id);

  // The change can also affect the user's own roles and navigation.
  const finish = (text) => {
    notify(text);
    reload();
    refresh();
  };

  return (
    <Page
      key={projectId}
      title={project.name}
      subtitle="Interactive project, team, and member hierarchy"
      parents={
        can.isHead && organization
          ? [
              {
                to: `/organizations/${project.organization}`,
                label: organization.name,
              },
              {
                to: `/organizations/${project.organization}/projects`,
                label: 'Projects',
              },
            ]
          : [{ to: '/', label: 'Overview' }]
      }
      actions={
        can.canDelete && (
          <ActionButton
            label="Delete project"
            danger
            small
            confirm={`${project.name} and its teams become inactive, and everyone in them loses access. This cannot be undone in InfraMap.`}
            onAction={async () => {
              await deleteProject(projectId);
              notify('Project deleted');
              navigate(`/organizations/${project.organization}/projects`);
            }}
          />
        )
      }
    >
      {/* Centrepiece: Interactive Project → Teams → Members Hierarchy */}
      <ProjectHierarchy
        project={project}
        organizationName={organization?.name}
        memberships={memberships}
        can={can}
        onChanged={finish}
      />

      {/* Project Details & Edit */}
      <Section title="Project details">
        <Details
          items={[
            ['Organization', organization?.name],
            ['Description', project.description],
            [
              'Repository',
              project.repositoryUrl && (
                <a
                  href={project.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link font-mono text-xs"
                >
                  {project.repositoryUrl}
                </a>
              ),
            ],
            [
              'Project Lead',
              lead ? `${lead.name} (${lead.email})` : 'Not assigned',
            ],
            ['Your role', project.yourRole && formatRole(project.yourRole)],
            ['Created', formatDate(project.createdAt)],
          ]}
        />
        {can.canEdit && (
          <Expandable label="Edit project details">
            <Form
              fields={PROJECT_FIELDS}
              initialValues={project}
              submitLabel="Save changes"
              onSubmit={async (values) => {
                await updateProject(projectId, values);
                finish('Project updated');
              }}
            />
          </Expandable>
        )}
      </Section>

      {/* Project Membership */}
      <Section
        title={`Project members (${members.length})`}
        description="People with access to this project and its teams."
      >
        {members.length > 0 ? (
          <Table
            columns={[
              'Member',
              'Email',
              'Role',
              ...(can.canManageMembers ? ['Actions'] : []),
            ]}
            rows={members.map(({ id, name, email, role }) => ({
              id,
              cells: [
                <div className="flex items-center gap-2.5">
                  <Avatar
                    name={name}
                    tone={role === 'project_lead' ? 'primary' : 'neutral'}
                    size="sm"
                  />
                  <span className="font-medium text-slate-900">{name}</span>
                </div>,
                <span className="text-slate-500">{email}</span>,
                <RoleBadge role={role} />,
                ...(can.canManageMembers
                  ? [
                      <ActionButton
                        label="Remove"
                        danger
                        small
                        confirm={`${name} loses access to this project and is removed from its teams.${
                          role === 'project_lead'
                            ? ' The project will have no Project Lead.'
                            : ''
                        }`}
                        onAction={async () => {
                          await removeProjectMember(projectId, id);
                          finish(`${name} removed from the project`);
                        }}
                      />,
                    ]
                  : []),
              ],
            }))}
          />
        ) : (
          <Empty>No members yet.</Empty>
        )}

        {can.canManageMembers && (
          <div className="grid gap-6 border-t border-slate-100 pt-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Add project member
              </h3>
              <AddMember
                project={project}
                onAdd={async ({ userId }) => {
                  await addProjectMember(projectId, userId);
                  finish('Member added to the project');
                }}
              />
            </div>

            {leadCandidates.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-slate-900">
                  Assign Project Lead
                </h3>
                <p className="mb-3 text-xs text-slate-500">
                  {lead
                    ? `${lead.name} will become a developer in this project.`
                    : 'This project has no Project Lead.'}
                </p>
                <Form
                  fields={[userField('New Project Lead', leadCandidates)]}
                  submitLabel={
                    lead ? 'Replace Project Lead' : 'Assign Project Lead'
                  }
                  resetOnSuccess
                  onSubmit={async ({ userId }) => {
                    await assignProjectLead(projectId, userId);
                    finish('Project Lead assigned');
                  }}
                />
              </div>
            )}
          </div>
        )}
      </Section>
    </Page>
  );
}
