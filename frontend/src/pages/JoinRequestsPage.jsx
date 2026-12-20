import { Link } from 'react-router-dom';
import {
  Empty,
  ErrorMessage,
  Loading,
  StatusBadge,
} from '../components/Feedback.jsx';
import { Page } from '../components/Page.jsx';
import Table from '../components/Table.jsx';
import useLoad from '../hooks/useLoad.js';
import { listOwnJoinRequests } from '../services/teams.js';
import { formatDateTime } from '../utils/format.js';

export default function JoinRequestsPage() {
  const { data, error, reload } = useLoad(listOwnJoinRequests);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <Page title="My join requests">
      {data.length > 0 ? (
        <Table
          columns={['Team', 'Project', 'Status', 'Requested', 'Reviewed']}
          rows={data.map(
            ({ id, team, project, status, createdAt, reviewedAt }) => ({
              id,
              cells: [
                <Link to={`/teams/${team.id}`} className="link">
                  {team.name}
                </Link>,
                project.name,
                <StatusBadge status={status} />,
                formatDateTime(createdAt),
                reviewedAt ? formatDateTime(reviewedAt) : '—',
              ],
            })
          )}
        />
      ) : (
        <Empty>
          You have not asked to join a team. Open a team in one of your projects
          to send a request.
        </Empty>
      )}
    </Page>
  );
}
