import { Details, Page, Section } from '../components/Page.jsx';
import { Empty } from '../components/Feedback.jsx';
import Table from '../components/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRole } from '../utils/format.js';

export default function AccountPage() {
  const { user, memberships } = useAuth();
  const rows = [
    ['Organization', memberships.organizations],
    ['Project', memberships.projects],
    ['Team', memberships.teams],
  ].flatMap(([level, items]) =>
    items.map(({ id, name, role }) => ({
      id,
      cells: [level, name, formatRole(role)],
    }))
  );

  return (
    <Page title="Account">
      <Section title="Profile">
        <Details
          items={[
            ['Name', user.name],
            ['Email', user.email],
            ...(user.platformRole
              ? [['Platform role', formatRole(user.platformRole)]]
              : []),
          ]}
        />
      </Section>
      <Section title="Roles">
        {rows.length > 0 ? (
          <Table columns={['Level', 'Name', 'Your role']} rows={rows} />
        ) : (
          <Empty>You are not a member of any active organization.</Empty>
        )}
      </Section>
    </Page>
  );
}
