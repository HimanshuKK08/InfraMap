import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import app from '../app.js';
import {
  Invitation,
  Organization,
  Project,
  Team,
  TeamJoinRequest,
  User,
} from '../models/index.js';
import { DEMO_PASSWORD } from '../seeds/demoData.js';
import {
  ensureDemoDataInitialized,
  seedDemoData,
} from '../services/seedService.js';
import { useTestDatabase } from './helpers/database.js';

function api(token, method, url, body) {
  const call = request(app)[method](url);
  if (token) call.set('Authorization', `Bearer ${token}`);
  return body === undefined ? call : call.send(body);
}

async function loginAs(email) {
  const res = await api(null, 'post', '/api/auth/login', {
    email,
    password: DEMO_PASSWORD,
  });
  assert.equal(res.status, 200, `Expected login to succeed for ${email}`);
  assert.ok(res.body.token);
  return res.body.token;
}

describe('demo data seeding', () => {
  useTestDatabase();

  it('populates the complete hierarchy idempotently and preserves existing users', async () => {
    const existing = await User.create({
      name: 'Existing Real User',
      email: 'real.user@example.com',
      password: 'RealUserPass123!',
    });

    const first = await seedDemoData();
    assert.equal(first.organizations.created, 5);
    assert.equal(first.users.created, 34);
    assert.equal(first.projects.created, 15);
    assert.equal(first.teams.created, 41);
    assert.equal(first.invitations.created, 3);
    assert.equal(first.joinRequests.created, 4);

    // Rerunning does not duplicate anything or delete existing users.
    const second = await seedDemoData();
    assert.equal(second.organizations.created, 0);
    assert.equal(second.organizations.skipped, 5);
    assert.equal(second.users.created, 0);
    assert.equal(second.users.skipped, 34);
    assert.equal(second.projects.created, 0);
    assert.equal(second.teams.created, 0);
    assert.equal(second.invitations.created, 0);
    assert.equal(second.joinRequests.created, 0);

    const stillExists = await User.findById(existing._id);
    assert.ok(stillExists);
    assert.equal(stillExists.email, 'real.user@example.com');
  });

  it('supports all five demo roles through the actual APIs', async () => {
    await seedDemoData();

    // 1. Platform Admin: sees 5 orgs, blocked from internal org data
    const adminToken = await loginAs('admin@inframap.demo');
    const adminDash = await api(adminToken, 'get', '/api/dashboard');
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.body.data.platform.totalOrganizations, 5);

    const novaTech = await Organization.findOne({ name: 'NovaTech' });
    const blockedMembers = await api(
      adminToken,
      'get',
      `/api/organizations/${novaTech._id}/members`
    );
    assert.equal(blockedMembers.status, 403);

    // 2. Organization Head: sees NovaTech's 5 projects and 22 teams
    const headToken = await loginAs('head@novatech.demo');
    const headDash = await api(headToken, 'get', '/api/dashboard');
    assert.equal(headDash.status, 200);
    assert.equal(headDash.body.data.organizations.length, 1);
    assert.equal(headDash.body.data.organizations[0].statistics.totalProjects, 5);
    assert.equal(headDash.body.data.organizations[0].statistics.totalTeams, 22);

    // 3. Project Lead: sees only assigned projects (Customer Portal + Analytics Platform)
    const projectLeadToken = await loginAs('lead.project@novatech.demo');
    const projectLeadDash = await api(projectLeadToken, 'get', '/api/dashboard');
    assert.equal(projectLeadDash.status, 200);
    const assignedProjectNames = projectLeadDash.body.data.projects.map(
      (p) => p.name
    );
    assert.deepEqual(assignedProjectNames.sort(), [
      'Analytics Platform',
      'Customer Portal',
    ]);

    // 4. Team Lead: sees Frontend Team and its pending join requests
    const teamLeadToken = await loginAs('lead.team@novatech.demo');
    const customerPortal = await Project.findOne({
      organization: novaTech._id,
      name: 'Customer Portal',
    });
    const frontendTeam = await Team.findOne({
      project: customerPortal._id,
      name: 'Frontend Team',
    });
    const joinReqs = await api(
      teamLeadToken,
      'get',
      `/api/teams/${frontendTeam._id}/join-requests`
    );
    assert.equal(joinReqs.status, 200);
    assert.equal(joinReqs.body.data.length, 2);

    // 5. Developer: sees own join request and can request to join Frontend Team
    const devToken = await loginAs('dev@novatech.demo');
    const ownReqs = await api(devToken, 'get', '/api/join-requests/me');
    assert.equal(ownReqs.status, 200);
    assert.equal(ownReqs.body.data.length, 1);

    const requestRes = await api(
      devToken,
      'post',
      `/api/teams/${frontendTeam._id}/join-requests`
    );
    assert.equal(requestRes.status, 201);

    // 6. Pending invitations exist for unregistered emails and appear on registration
    const pendingInvites = await Invitation.countDocuments({ status: 'pending' });
    assert.equal(pendingInvites, 3);
    const registerInvited = await api(null, 'post', '/api/auth/register', {
      name: 'Alex Rivera',
      email: 'alex.rivera@novatech.demo',
      password: DEMO_PASSWORD,
    });
    assert.equal(registerInvited.status, 201);
    const invitedList = await api(
      registerInvited.body.token,
      'get',
      '/api/invitations'
    );
    assert.equal(invitedList.status, 200);
    assert.equal(invitedList.body.data.length, 1);
    assert.equal(invitedList.body.data[0].organization.name, 'NovaTech');

    const totalJoinReqs = await TeamJoinRequest.countDocuments({
      status: 'pending',
    });
    assert.equal(totalJoinReqs, 5);
  });

  it('initializes automatically on startup and handles concurrent startups safely', async () => {
    const existing = await User.create({
      name: 'Pre-existing User',
      email: 'preexisting@example.com',
      password: 'PreExistingPass123!',
    });

    // Simulate three backend processes starting simultaneously on a fresh DB.
    const results = await Promise.all([
      ensureDemoDataInitialized(),
      ensureDemoDataInitialized(),
      ensureDemoDataInitialized(),
    ]);

    const initializedCount = results.filter((r) => r.initialized).length;
    const skippedCount = results.filter((r) => r.skipped).length;
    assert.equal(initializedCount, 1);
    assert.equal(skippedCount, 2);

    assert.equal(await Organization.countDocuments(), 5);
    assert.equal(await User.countDocuments(), 35); // 34 demo + 1 pre-existing

    // Subsequent restart skips immediately and preserves existing records.
    const restart = await ensureDemoDataInitialized();
    assert.equal(restart.initialized, false);
    assert.equal(restart.skipped, true);
    assert.ok(await User.findById(existing._id));
  });
});
