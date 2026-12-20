// Importing every model here registers all of them, so populate() works
// regardless of which models a particular file imports.
import User from './User.js';
import Organization from './Organization.js';
import OrganizationMembership from './OrganizationMembership.js';
import Project from './Project.js';
import ProjectMembership from './ProjectMembership.js';
import Team from './Team.js';
import TeamMembership from './TeamMembership.js';
import Invitation from './Invitation.js';
import TeamJoinRequest from './TeamJoinRequest.js';

const models = [
  User,
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamMembership,
  Invitation,
  TeamJoinRequest,
];

// Invitations used to be accepted with an emailed token. Databases from that
// time still have the token hashes and their unique index, which would allow
// only one invitation without a token. Does nothing on any other database.
async function removeInvitationTokens() {
  const { collection } = Invitation;
  // The index goes first: it would also stop the second hash from being removed.
  if (await collection.indexExists('tokenHash_1')) {
    await collection.dropIndex('tokenHash_1');
  }
  await collection.updateMany(
    { tokenHash: { $exists: true } },
    { $unset: { tokenHash: '' } }
  );
}

// Waits until every collection and index exists. The membership rules depend
// on unique indexes, so the server must not start if one cannot be built.
export async function initializeModels() {
  await Promise.all(models.map((model) => model.init()));
  await removeInvitationTokens();
}

export {
  User,
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamMembership,
  Invitation,
  TeamJoinRequest,
};
