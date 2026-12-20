import { Link } from 'react-router-dom';
import { formatDate } from '../utils/format.js';
import { Empty, StatusBadge } from './Feedback.jsx';
import Table from './Table.jsx';

// For Platform Admins.
export default function OrganizationTable({ organizations }) {
  if (organizations.length === 0) {
    return (
      <Empty>
        No organizations yet.{' '}
        <Link to="/organizations/new" className="link">
          Create the first one
        </Link>
      </Empty>
    );
  }
  return (
    <Table
      columns={['Organization', 'Status', 'Organization Head', 'Created']}
      rows={organizations.map((organization) => ({
        id: organization.id,
        cells: [
          <Link to={`/organizations/${organization.id}`} className="link">
            {organization.name}
          </Link>,
          <StatusBadge status={organization.status} />,
          organization.head
            ? `${organization.head.name} (${organization.head.email})`
            : `Not onboarded (${organization.headEmail})`,
          formatDate(organization.createdAt),
        ],
      }))}
    />
  );
}
