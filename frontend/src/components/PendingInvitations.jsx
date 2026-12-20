import { Mail } from 'lucide-react';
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
import { ErrorMessage, RoleBadge } from './Feedback.jsx';
import Table from './Table.jsx';

// onAccepted runs after the user's memberships have been loaded again.
export default function PendingInvitations({ onAccepted }) {
  const { refresh } = useAuth();
  const notify = useNotify();
  const { data, error, reload } = useLoad(listOwnInvitations);
  const [answeredIds, setAnsweredIds] = useState([]);
  const pending = data?.filter(({ id }) => !answeredIds.includes(id)) ?? [];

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

  if (error) {
    return <ErrorMessage error={error} onRetry={reload} />;
  }
  if (!data || pending.length === 0) {
    return null;
  }

  return (
    <section className="rounded-xl border border-teal-200 border-l-4 border-l-teal-600 bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <Mail className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Pending invitations ({pending.length})
          </h2>
          <p className="text-xs text-slate-500">
            Accept an invitation to join the organization and unlock its
            workspace.
          </p>
        </div>
      </div>

      <Table
        columns={['Organization', 'Role', 'Invited by', 'Invited on', 'Actions']}
        rows={pending.map((invitation) => ({
          id: invitation.id,
          cells: [
            <span className="font-semibold text-slate-900">
              {invitation.organization.name}
            </span>,
            <RoleBadge role={invitation.invitationType} />,
            invitation.invitedBy?.name ?? '—',
            formatDate(invitation.createdAt),
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                label="Accept"
                accent
                small
                onAction={() => accept(invitation)}
              />
              <ActionButton
                label="Reject"
                danger
                small
                confirm={`You will not join ${invitation.organization.name}. To join later, you need a new invitation.`}
                onAction={() => reject(invitation)}
              />
            </div>,
          ],
        }))}
      />
    </section>
  );
}
