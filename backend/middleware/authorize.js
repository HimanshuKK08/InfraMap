import {
  getJoinRequestAccess,
  getOrganizationAccess,
  getProjectAccess,
  getTeamAccess,
} from '../services/accessService.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';

// Use after authenticate. Resource IDs come from the URL and roles from the
// database; nothing in the request body is considered.

export function requirePlatformAdmin(req, res, next) {
  if (req.user.platformRole !== 'platform_admin') {
    return next(new AppError(403, 'Platform Admin access is required'));
  }
  next();
}

// For organization details, which a Platform Admin may manage without being a
// member. Never use this for anything inside an organization.
export function allowPlatformAdminOr(otherCheck) {
  return (req, res, next) =>
    req.user.platformRole === 'platform_admin'
      ? next()
      : otherCheck(req, res, next);
}

// Without rules, any access is enough. With rules, the user must hold at least
// one of the listed roles at the matching level.
function holdsRequiredRole(access, rules) {
  if (!rules) return true;
  const { organizationRoles = [], projectRoles = [], teamRoles = [] } = rules;
  return (
    organizationRoles.includes(access.organizationRole) ||
    projectRoles.includes(access.projectRole) ||
    teamRoles.includes(access.teamRole)
  );
}

// A missing resource and one the user cannot reach give the same answer, so
// the response does not reveal which IDs exist.
function requireAccess(resourceName, loadAccess, rules) {
  return asyncHandler(async (req, res, next) => {
    const access = await loadAccess(req.user._id, req.params);
    if (!access) {
      throw new AppError(403, `You do not have access to this ${resourceName}`);
    }
    if (!holdsRequiredRole(access, rules)) {
      throw new AppError(403, 'You do not have permission for this action');
    }
    req.access = access;
    next();
  });
}

// Example: requireOrganizationAccess({ organizationRoles: ['organization_head'] })
export function requireOrganizationAccess(rules) {
  return requireAccess(
    'organization',
    (userId, params) => getOrganizationAccess(userId, params.organizationId),
    rules
  );
}

// Allows project members and the Organization Head. If the URL also contains
// :organizationId, the project must belong to it.
export function requireProjectAccess(rules) {
  return requireAccess(
    'project',
    (userId, params) => getProjectAccess(userId, params.projectId, params),
    rules
  );
}

// Without rules this allows anyone with project access, in the team or not.
// For team members only: { teamRoles: ['team_lead', 'developer'] }.
export function requireTeamAccess(rules) {
  return requireAccess(
    'team',
    (userId, params) => getTeamAccess(userId, params.teamId, params),
    rules
  );
}

export function requireJoinRequestAccess(rules) {
  return requireAccess(
    'join request',
    (userId, params) => getJoinRequestAccess(userId, params.requestId),
    rules
  );
}
