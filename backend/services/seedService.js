import mongoose from 'mongoose';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamJoinRequest,
  TeamMembership,
  User,
} from '../models/index.js';
import {
  DEMO_ORGANIZATIONS,
  DEMO_PASSWORD,
  DEMO_USERS,
} from '../seeds/demoData.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function createCounters() {
  return {
    users: { created: 0, skipped: 0 },
    organizations: { created: 0, skipped: 0 },
    organizationMemberships: { created: 0, skipped: 0 },
    projects: { created: 0, skipped: 0 },
    projectMemberships: { created: 0, skipped: 0 },
    teams: { created: 0, skipped: 0 },
    teamMemberships: { created: 0, skipped: 0 },
    invitations: { created: 0, skipped: 0 },
    joinRequests: { created: 0, skipped: 0 },
  };
}

async function ensureUser(spec, counters) {
  const email = spec.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    counters.users.skipped += 1;
    return existing;
  }

  // User.create triggers the pre('save') hook that hashes the password with bcrypt.
  const created = await User.create({
    name: spec.name,
    email,
    password: DEMO_PASSWORD,
    platformRole: spec.platformRole ?? null,
  });
  counters.users.created += 1;
  return created;
}

async function ensureOrganization(spec, counters) {
  const headEmail = spec.headEmail.toLowerCase();
  const existing = await Organization.findOne({
    $or: [{ name: spec.name }, { headEmail }],
  });
  if (existing) {
    counters.organizations.skipped += 1;
    return existing;
  }

  const created = await Organization.create({
    name: spec.name,
    description: spec.description,
    headEmail,
    status: spec.status ?? 'active',
  });
  counters.organizations.created += 1;
  return created;
}

async function ensureOrgMembership(userId, organizationId, role, counters) {
  const existing = await OrganizationMembership.findOne({
    user: userId,
    organization: organizationId,
  });
  if (existing) {
    counters.organizationMemberships.skipped += 1;
    return existing;
  }

  if (role === 'organization_head') {
    const existingHead = await OrganizationMembership.exists({
      organization: organizationId,
      role: 'organization_head',
      status: 'active',
    });
    if (existingHead) {
      counters.organizationMemberships.skipped += 1;
      return null;
    }
  }

  const created = await OrganizationMembership.create({
    user: userId,
    organization: organizationId,
    role,
    status: 'active',
  });
  counters.organizationMemberships.created += 1;
  return created;
}

async function ensureProject(organizationId, spec, counters) {
  const existing = await Project.findOne({
    organization: organizationId,
    name: spec.name,
  });
  if (existing) {
    counters.projects.skipped += 1;
    return existing;
  }

  const created = await Project.create({
    organization: organizationId,
    name: spec.name,
    description: spec.description,
    repositoryUrl: spec.repositoryUrl ?? '',
    status: 'active',
  });
  counters.projects.created += 1;
  return created;
}

async function ensureProjectMembership(userId, projectId, role, counters) {
  const existing = await ProjectMembership.findOne({
    user: userId,
    project: projectId,
  });
  if (existing) {
    counters.projectMemberships.skipped += 1;
    return existing;
  }

  if (role === 'project_lead') {
    const existingLead = await ProjectMembership.exists({
      project: projectId,
      role: 'project_lead',
      status: 'active',
    });
    if (existingLead) {
      counters.projectMemberships.skipped += 1;
      return null;
    }
  }

  const created = await ProjectMembership.create({
    user: userId,
    project: projectId,
    role,
    status: 'active',
  });
  counters.projectMemberships.created += 1;
  return created;
}

async function ensureTeam(projectId, spec, counters) {
  const existing = await Team.findOne({
    project: projectId,
    name: spec.name,
  });
  if (existing) {
    counters.teams.skipped += 1;
    return existing;
  }

  const created = await Team.create({
    project: projectId,
    name: spec.name,
    description: spec.description ?? '',
    status: 'active',
  });
  counters.teams.created += 1;
  return created;
}

async function ensureTeamMembership(userId, teamId, role, counters) {
  const existing = await TeamMembership.findOne({
    user: userId,
    team: teamId,
  });
  if (existing) {
    counters.teamMemberships.skipped += 1;
    return existing;
  }

  if (role === 'team_lead') {
    const existingLead = await TeamMembership.exists({
      team: teamId,
      role: 'team_lead',
      status: 'active',
    });
    if (existingLead) {
      counters.teamMemberships.skipped += 1;
      return null;
    }
  }

  const created = await TeamMembership.create({
    user: userId,
    team: teamId,
    role,
    status: 'active',
  });
  counters.teamMemberships.created += 1;
  return created;
}

async function ensureInvitation(organizationId, inviterId, spec, counters) {
  const email = spec.email.toLowerCase();

  // Do not create an invitation if the user already exists and is an active member.
  const registeredUser = await User.findOne({ email });
  if (registeredUser) {
    const isMember = await OrganizationMembership.exists({
      user: registeredUser._id,
      organization: organizationId,
      status: 'active',
    });
    if (isMember) {
      counters.invitations.skipped += 1;
      return null;
    }
  }

  const existing = await Invitation.findOne({
    organization: organizationId,
    email,
    status: 'pending',
  });
  if (existing) {
    counters.invitations.skipped += 1;
    return existing;
  }

  const created = await Invitation.create({
    email,
    organization: organizationId,
    invitedBy: inviterId,
    invitationType: spec.invitationType,
    expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
    status: 'pending',
  });
  counters.invitations.created += 1;
  return created;
}

async function ensureJoinRequest(userId, teamId, counters) {
  const isMember = await TeamMembership.exists({
    user: userId,
    team: teamId,
    status: 'active',
  });
  if (isMember) {
    counters.joinRequests.skipped += 1;
    return null;
  }

  const existing = await TeamJoinRequest.findOne({
    user: userId,
    team: teamId,
    status: 'pending',
  });
  if (existing) {
    counters.joinRequests.skipped += 1;
    return existing;
  }

  const created = await TeamJoinRequest.create({
    user: userId,
    team: teamId,
    status: 'pending',
  });
  counters.joinRequests.created += 1;
  return created;
}

// Idempotent demo data seeder. Never drops collections or overwrites existing records.
export async function seedDemoData() {
  const counters = createCounters();
  const usersByEmail = new Map();

  for (const userSpec of DEMO_USERS) {
    const user = await ensureUser(userSpec, counters);
    usersByEmail.set(user.email, user);
  }

  for (const orgSpec of DEMO_ORGANIZATIONS) {
    const org = await ensureOrganization(orgSpec, counters);
    const headUser = usersByEmail.get(orgSpec.headEmail.toLowerCase());
    if (!headUser) {
      throw new Error(`Missing Organization Head user for ${orgSpec.name}`);
    }

    await ensureOrgMembership(
      headUser._id,
      org._id,
      'organization_head',
      counters
    );

    for (const memberEmail of orgSpec.members) {
      const memberUser = usersByEmail.get(memberEmail.toLowerCase());
      if (!memberUser) {
        throw new Error(`Missing organization member user: ${memberEmail}`);
      }
      await ensureOrgMembership(memberUser._id, org._id, 'member', counters);
    }

    for (const invitationSpec of orgSpec.invitations ?? []) {
      await ensureInvitation(org._id, headUser._id, invitationSpec, counters);
    }

    for (const projectSpec of orgSpec.projects) {
      const project = await ensureProject(org._id, projectSpec, counters);
      const leadUser = usersByEmail.get(projectSpec.leadEmail.toLowerCase());
      if (!leadUser) {
        throw new Error(`Missing Project Lead user: ${projectSpec.leadEmail}`);
      }

      await ensureProjectMembership(
        leadUser._id,
        project._id,
        'project_lead',
        counters
      );

      for (const memberEmail of projectSpec.members) {
        const memberUser = usersByEmail.get(memberEmail.toLowerCase());
        if (!memberUser) {
          throw new Error(`Missing project member user: ${memberEmail}`);
        }
        await ensureProjectMembership(
          memberUser._id,
          project._id,
          'developer',
          counters
        );
      }

      for (const teamSpec of projectSpec.teams) {
        const team = await ensureTeam(project._id, teamSpec, counters);
        const teamLeadUser = usersByEmail.get(teamSpec.leadEmail.toLowerCase());
        if (!teamLeadUser) {
          throw new Error(`Missing Team Lead user: ${teamSpec.leadEmail}`);
        }

        await ensureTeamMembership(
          teamLeadUser._id,
          team._id,
          'team_lead',
          counters
        );

        for (const memberEmail of teamSpec.members) {
          const memberUser = usersByEmail.get(memberEmail.toLowerCase());
          if (!memberUser) {
            throw new Error(`Missing team member user: ${memberEmail}`);
          }
          await ensureTeamMembership(
            memberUser._id,
            team._id,
            'developer',
            counters
          );
        }

        for (const requesterEmail of teamSpec.joinRequests ?? []) {
          const requester = usersByEmail.get(requesterEmail.toLowerCase());
          if (!requester) {
            throw new Error(`Missing join-request user: ${requesterEmail}`);
          }
          await ensureJoinRequest(requester._id, team._id, counters);
        }
      }
    }
  }

  return counters;
}

const LOCK_ID = 'demo_init';
const LOCK_LEASE_MS = 30_000;
const LOCK_WAIT_MS = 100;
const LOCK_TIMEOUT_MS = 30_000;

async function isDemoEnvironmentInitialized() {
  const [adminExists, novaTechExists] = await Promise.all([
    User.exists({ email: 'admin@inframap.demo' }),
    Organization.exists({ name: 'NovaTech' }),
  ]);
  return Boolean(adminExists && novaTechExists);
}

async function tryAcquireInitLock(locksCollection) {
  const now = new Date();
  const leaseUntil = new Date(Date.now() + LOCK_LEASE_MS);
  try {
    const result = await locksCollection.findOneAndUpdate(
      {
        _id: LOCK_ID,
        $or: [
          { lockedUntil: { $lte: now } },
          { lockedUntil: { $exists: false } },
        ],
      },
      { $set: { lockedUntil: leaseUntil, acquiredAt: now } },
      { upsert: true, returnDocument: 'after' }
    );
    return Boolean(result);
  } catch (error) {
    // Another process won the upsert race or the filter didn't match an active lock.
    if (error.code === 11000) return false;
    throw error;
  }
}

async function releaseInitLock(locksCollection) {
  await locksCollection
    .updateOne({ _id: LOCK_ID }, { $set: { lockedUntil: new Date(0) } })
    .catch(() => {});
}

// Safe for automatic startup: skips immediately if already initialized and uses
// a MongoDB lease lock so concurrent startup processes cannot duplicate records.
export async function ensureDemoDataInitialized() {
  if (await isDemoEnvironmentInitialized()) {
    return { initialized: false, skipped: true };
  }

  const locksCollection = mongoose.connection.db.collection('system_locks');
  const deadline = Date.now() + LOCK_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const acquired = await tryAcquireInitLock(locksCollection);
    if (acquired) {
      try {
        if (await isDemoEnvironmentInitialized()) {
          return { initialized: false, skipped: true };
        }
        const counters = await seedDemoData();
        return { initialized: true, skipped: false, counters };
      } finally {
        await releaseInitLock(locksCollection);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, LOCK_WAIT_MS));
    if (await isDemoEnvironmentInitialized()) {
      return { initialized: false, skipped: true };
    }
  }

  throw new Error('Timed out waiting for demo environment initialization lock');
}
