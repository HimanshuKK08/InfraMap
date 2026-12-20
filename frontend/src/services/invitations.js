import { get, patch } from './client.js';

// Invitations addressed to the signed-in user.
export const listOwnInvitations = () => get('/invitations');
export const acceptInvitation = (id) => patch(`/invitations/${id}/accept`);
export const rejectInvitation = (id) => patch(`/invitations/${id}/reject`);
