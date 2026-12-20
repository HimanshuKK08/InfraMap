import Avatar from '../components/Avatar.jsx';
import { Empty, RoleBadge } from '../components/Feedback.jsx';
import { Details, Page, Section } from '../components/Page.jsx';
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
      id: `${level}-${id}`,
      cells: [
        <span className="font-medium text-slate-500">{level}</span>,
        <span className="font-semibold text-slate-900">{name}</span>,
        <RoleBadge role={role} />,
      ],
    }))
  );

  return (
    <Page
      title="Account"
      subtitle="Your profile details and contextual roles across InfraMap."
      parents={[{ to: '/', label: 'Overview' }]}
    >
      <Section title="Profile">
        <div className="flex items-center gap-4 pb-2">
          <Avatar name={user.name} tone="primary" size="lg" />
          <div>
            <p className="text-base font-bold text-slate-900">{user.name}</p>
            <p className="text-sm text-slate-500">{user.email}</p>
          </div>
        </div>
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

      <Section
        title="Contextual roles"
        description="Your permissions depend on each organization, project, and team you belong to."
      >
        {rows.length > 0 ? (
          <Table columns={['Level', 'Resource', 'Your role']} rows={rows} />
        ) : (
          <Empty>You are not a member of any active organization.</Empty>
        )}
      </Section>
    </Page>
  );
}
