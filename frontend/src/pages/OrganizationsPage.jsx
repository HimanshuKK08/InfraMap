import { Link } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/Feedback.jsx';
import OrganizationTable from '../components/OrganizationTable.jsx';
import { Page } from '../components/Page.jsx';
import useLoad from '../hooks/useLoad.js';
import { listOrganizations } from '../services/organizations.js';

export default function OrganizationsPage() {
  const { data, error, reload } = useLoad(listOrganizations);

  return (
    <Page title="Organizations">
      <Link to="/organizations/new" className="btn btn-primary">
        Create organization
      </Link>
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {data && <OrganizationTable organizations={data} />}
    </Page>
  );
}
