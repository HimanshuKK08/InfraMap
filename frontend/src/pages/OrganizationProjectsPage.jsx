import { ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Empty, ErrorMessage, Loading } from '../components/Feedback.jsx';
import Form from '../components/Form.jsx';
import { Page, Section } from '../components/Page.jsx';
import Table from '../components/Table.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import {
  createProject,
  getOrganization,
  listOrganizationProjects,
} from '../services/organizations.js';
import { PROJECT_FIELDS } from '../utils/fields.js';
import { formatDate } from '../utils/format.js';

export default function OrganizationProjectsPage() {
  const { organizationId } = useParams();
  const notify = useNotify();
  const { data, error, reload } = useLoad(
    () =>
      Promise.all([
        getOrganization(organizationId),
        listOrganizationProjects(organizationId),
      ]),
    organizationId
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const [organization, projects] = data;

  return (
    <Page
      title="Projects"
      subtitle={`Manage active projects in ${organization.name}`}
      parents={[
        { to: `/organizations/${organizationId}`, label: organization.name },
      ]}
    >
      <Section title={`Active projects (${projects.length})`}>
        {projects.length > 0 ? (
          <Table
            columns={['Project', 'Description', 'Created', '']}
            rows={projects.map(({ id, name, description, createdAt }) => ({
              id,
              cells: [
                <Link
                  to={`/projects/${id}`}
                  className="font-semibold text-slate-900 hover:text-teal-700 hover:underline underline-offset-4"
                >
                  {name}
                </Link>,
                <span className="text-slate-600">{description || '—'}</span>,
                formatDate(createdAt),
                <Link
                  to={`/projects/${id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Open hierarchy
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>,
              ],
            }))}
          />
        ) : (
          <Empty>No projects yet. Create one below to get started.</Empty>
        )}
      </Section>

      <Section
        title="Create project"
        description="New projects can be populated with teams and members from the project hierarchy view."
      >
        <Form
          fields={PROJECT_FIELDS}
          submitLabel="Create project"
          resetOnSuccess
          onSubmit={async (values) => {
            const project = await createProject(organizationId, values);
            notify(`Project ${project.name} created`);
            reload();
          }}
        />
      </Section>
    </Page>
  );
}
