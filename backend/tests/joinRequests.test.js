import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  ProjectMembership,
  TeamJoinRequest,
  TeamMembership,
} from '../models/index.js';
import { addTeamMember, assignTeamLead } from '../services/membershipService.js';
import { createTeam } from '../services/teamService.js';
import { useTestDatabase } from './helpers/database.js';
import {
  createMember,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

describe('team join requests', () => {
  useTestDatabase();

  let acme;
  let url;
  let applicant;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    url = `/api/teams/${acme.team.id}/join-requests`;
    applicant = acme.projectDeveloper;
  });

  const submit = async () =>
    (await send(applicant, 'post', url).expect(201)).body.data;
  const review = (user, request, decision) =>
    send(user, 'patch', `/api/join-requests/${request.id}/${decision}`);
  const findMembership = () =>
    TeamMembership.findOne({ user: applicant._id, team: acme.team._id });
  const statusOf = async ({ id }) => (await TeamJoinRequest.findById(id)).status;

  it('is open to project members only', async () => {
    const member = await createMember(acme.organization);
    const globex = await createWorkspace('Globex');
    await send(null, 'post', url).expect(401);
    for (const user of [member, globex.developer, globex.teamLead, acme.head]) {
      await send(user, 'post', url).expect(403);
    }
    assert.equal(await TeamJoinRequest.countDocuments(), 0);
    const filter = { user: member._id };
    assert.equal(await ProjectMembership.countDocuments(filter), 0);
  });

  it('always requests for the authenticated user and grants nothing yet', async () => {
    const { body } = await send(applicant, 'post', url, {
      user: acme.lead.id,
      status: 'approved',
    }).expect(201);
    assert.equal(body.data.user, applicant.id);
    assert.equal(body.data.status, 'pending');
    assert.equal(await findMembership(), null);
  });

  it('rejects duplicates and requests from existing members', async () => {
    const attempts = await Promise.all([
      send(applicant, 'post', url),
      send(applicant, 'post', url),
    ]);
    assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
    await send(applicant, 'post', url).expect(409);
    await send(acme.developer, 'post', url).expect(409);
  });

  it('cannot be reviewed by other leads, developers or outsiders', async () => {
    const request = await submit();
    const infra = await createTeam({
      projectId: acme.project._id,
      name: 'Infra',
    });
    await assignTeamLead({ teamId: infra._id, userId: acme.developer._id });

    const globex = await createWorkspace('Globex');
    const admin = await createUser({ platformRole: 'platform_admin' });

    // acme.developer now leads another team in the same project.
    for (const user of [
      acme.developer,
      applicant,
      globex.head,
      globex.teamLead,
      admin,
    ]) {
      await send(user, 'get', url).expect(403);
      await review(user, request, 'approve').expect(403);
      await review(user, request, 'reject').expect(403);
    }

    assert.equal(await statusOf(request), 'pending');
    assert.equal(await findMembership(), null);
  });

  it('can also be reviewed by the Head and the Project Lead', async () => {
    for (const reviewer of [acme.head, acme.lead]) {
      const request = await submit();
      const { body } = await send(reviewer, 'get', url).expect(200);
      assert.equal(body.data.length, 1);
      await review(reviewer, request, 'reject').expect(200);
    }
    const request = await submit();
    await review(acme.lead, request, 'approve').expect(200);
    assert.equal((await findMembership()).status, 'active');
  });

  it('lets only one of two simultaneous reviews succeed', async () => {
    const request = await submit();
    const results = await Promise.all([
      review(acme.teamLead, request, 'approve'),
      review(acme.lead, request, 'reject'),
    ]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
    const approved = (await statusOf(request)) === 'approved';
    assert.equal((await findMembership()) !== null, approved);
  });

  it('shows users their own history only', async () => {
    const request = await submit();
    await review(acme.teamLead, request, 'reject').expect(200);
    await submit();

    const mine = await send(applicant, 'get', '/api/join-requests/me');
    assert.deepEqual(
      mine.body.data.map(({ status, team, project }) => [
        status,
        team.name,
        project.name,
      ]),
      [
        ['pending', 'Core', 'Platform'],
        ['rejected', 'Core', 'Platform'],
      ]
    );
    const other = await send(acme.developer, 'get', '/api/join-requests/me');
    assert.deepEqual(other.body.data, []);
    await send(null, 'get', '/api/join-requests/me').expect(401);
  });

  it('creates the membership on approval, once', async () => {
    const request = await submit();
    const list = await send(acme.teamLead, 'get', url).expect(200);
    assert.deepEqual(
      list.body.data.map(({ id, user }) => [id, user.email]),
      [[request.id, applicant.email]]
    );

    await review(acme.teamLead, request, 'approve').expect(200);
    const membership = await findMembership();
    assert.equal(membership.role, 'developer');
    assert.equal(membership.status, 'active');

    const stored = await TeamJoinRequest.findById(request.id);
    assert.equal(stored.status, 'approved');
    assert.equal(stored.reviewedBy.equals(acme.teamLead._id), true);

    await review(acme.teamLead, request, 'approve').expect(409);
    await review(acme.teamLead, request, 'reject').expect(409);
  });

  it('reactivates a former membership on approval', async () => {
    const former = await TeamMembership.create({
      user: applicant,
      team: acme.team,
      status: 'inactive',
    });
    await review(acme.teamLead, await submit(), 'approve').expect(200);
    const membership = await findMembership();
    assert.equal(membership.id, former.id);
    assert.equal(membership.status, 'active');
  });

  it('grants nothing on rejection and allows asking again', async () => {
    const request = await submit();
    await review(acme.teamLead, request, 'reject').expect(200);
    assert.equal(await findMembership(), null);
    await review(acme.teamLead, request, 'approve').expect(409);
    await submit();
  });

  it('does not approve someone who has lost project access', async () => {
    const request = await submit();
    await ProjectMembership.updateOne(
      { user: applicant._id, project: acme.project._id },
      { status: 'inactive' }
    );
    await review(acme.teamLead, request, 'approve').expect(409);
    assert.equal(await findMembership(), null);
    // The whole approval was rolled back.
    assert.equal(await statusOf(request), 'pending');
  });

  it('is settled when the user is added directly', async () => {
    const request = await submit();
    await addTeamMember({ teamId: acme.team._id, userId: applicant._id });
    assert.equal(await statusOf(request), 'approved');
  });
});
