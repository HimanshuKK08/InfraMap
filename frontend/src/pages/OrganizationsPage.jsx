import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/Feedback.jsx';
import OrganizationTable from '../components/OrganizationTable.jsx';
import { Page, Section } from '../components/Page.jsx';
import useLoad from '../hooks/useLoad.js';
import { listOrganizations } from '../services/organizations.js';

export default function OrganizationsPage() {
  const { data, error, reload } = useLoad(listOrganizations);

  return (
    <Page
      title="Organizations"
      subtitle="Onboard and manage organizations across the platform."
      actions={
        <Link to="/organizations/new" className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Create organization
        </Link>
      }
    >
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && (
        <Section title={`All organizations (${data.length})`}>
          <OrganizationTable organizations={data} />
        </Section>
      )}
    </Page>
  );
}
