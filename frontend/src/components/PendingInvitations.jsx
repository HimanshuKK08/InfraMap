import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotify } from '../context/NoticeContext.jsx';
import useLoad from '../hooks/useLoad.js';
import {
  acceptInvitation,
  listOwnInvitations,
  rejectInvitation,
} from '../services/invitations.js';
import { formatDate, formatRole } from '../utils/format.js';
import ActionButton from './ActionButton.jsx';
import { Empty, ErrorMessage, Loading } from './Feedback.jsx';
import { Section } from './Page.jsx';
import Table from './Table.jsx';

// onAccepted runs after the user's memberships have been loaded again.
export default function PendingInvitations({ onAccepted }) {
  const { refresh } = useAuth();
  const notify = useNotify();
  const { data, error, reload } = useLoad(listOwnInvitations);
  const [answeredIds, setAnsweredIds] = useState([]);
  const pending = data?.filter(({ id }) => !answeredIds.includes(id));

  const hide = (id) => setAnsweredIds((current) => [...current, id]);

  async function accept({ id, organization, invitationType }) {
    await acceptInvitation(id);
    await refresh();
    hide(id);
    notify(
      `You joined ${organization.name} as ${formatRole(invitationType)}`
    );
    onAccepted();
  }

  async function reject({ id, organization }) {
    await rejectInvitation(id);
    hide(id);
    notify(`Invitation to ${organization.name} rejected`);
  }

  return (
    <Section title="Pending invitations">
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <Loading />}
      {pending?.length === 0 && <Empty>No pending invitations.</Empty>}
      {pending?.length > 0 && (
        <Table
          columns={['Organization', 'Role', 'Invited by', 'Invited on', 'Actions']}
          rows={pending.map((invitation) => ({
            id: invitation.id,
            cells: [
              invitation.organization.name,
              formatRole(invitation.invitationType),
              invitation.invitedBy?.name ?? '—',
              formatDate(invitation.createdAt),
              <div className="flex flex-wrap items-start gap-2">
                <ActionButton
                  label="Accept"
                  onAction={() => accept(invitation)}
                />
                <ActionButton
                  label="Reject"
                  danger
                  confirm={`You will not join ${invitation.organization.name}. To join later, you need a new invitation.`}
                  onAction={() => reject(invitation)}
                />
              </div>,
            ],
          }))}
        />
      )}
    </Section>
  );
}
