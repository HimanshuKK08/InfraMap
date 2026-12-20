import { Link } from 'react-router-dom';
import {
  Empty,
  ErrorMessage,
  Loading,
  StatusBadge,
} from '../components/Feedback.jsx';
import { Page, Section } from '../components/Page.jsx';
import Table from '../components/Table.jsx';
import useLoad from '../hooks/useLoad.js';
import { listOwnJoinRequests } from '../services/teams.js';
import { formatDateTime } from '../utils/format.js';

export default function JoinRequestsPage() {
  const { data, error, reload } = useLoad(listOwnJoinRequests);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <Page
      title="My join requests"
      subtitle="Track the status of your requests to join teams across your projects."
      parents={[{ to: '/', label: 'Overview' }]}
    >
      <Section title={`Requests (${data.length})`}>
        {data.length > 0 ? (
          <Table
            columns={['Team', 'Project', 'Status', 'Requested', 'Reviewed']}
            rows={data.map(
              ({ id, team, project, status, createdAt, reviewedAt }) => ({
                id,
                cells: [
                  <Link
                    to={`/teams/${team.id}`}
                    className="font-semibold text-slate-900 hover:text-teal-700 hover:underline underline-offset-4"
                  >
                    {team.name}
                  </Link>,
                  <Link to={`/projects/${project.id}`} className="link">
                    {project.name}
                  </Link>,
                  <StatusBadge status={status} />,
                  formatDateTime(createdAt),
                  reviewedAt ? formatDateTime(reviewedAt) : '—',
                ],
              })
            )}
          />
        ) : (
          <Empty>
            You have not asked to join a team yet. Open a project from your{' '}
            <Link to="/" className="link">
              overview
            </Link>{' '}
            to explore teams and send a request.
          </Empty>
        )}
      </Section>
    </Page>
  );
}
