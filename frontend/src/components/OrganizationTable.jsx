import { Link } from 'react-router-dom';
import { formatDate } from '../utils/format.js';
import Avatar from './Avatar.jsx';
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
          <Link
            to={`/organizations/${organization.id}`}
            className="font-semibold text-slate-900 hover:text-teal-700 hover:underline underline-offset-4"
          >
            {organization.name}
          </Link>,
          <StatusBadge status={organization.status} />,
          organization.head ? (
            <div className="flex items-center gap-2">
              <Avatar name={organization.head.name} tone="primary" size="xs" />
              <span>
                {organization.head.name}{' '}
                <span className="text-slate-400">
                  ({organization.head.email})
                </span>
              </span>
            </div>
          ) : (
            <span className="text-slate-500">
              Pending ({organization.headEmail})
            </span>
          ),
          formatDate(organization.createdAt),
        ],
      }))}
    />
  );
}
