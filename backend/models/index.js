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

// Waits until every collection and index exists. The membership rules depend
// on unique indexes, so the server must not start if one cannot be built.
export async function initializeModels() {
  await Promise.all(models.map((model) => model.init()));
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
