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
import { createMember, createWorkspace, send } from './helpers/factories.js';

describe('team join requests', () => {
  useTestDatabase();

  let acme;
  let url;
  let applicant;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    url = `/api/teams/${acme.team.id}/requests`;
    applicant = acme.projectDeveloper;
  });

  const submit = async () =>
    (await send(applicant, 'post', url).expect(201)).body.request;
  const review = (user, request, decision) =>
    send(user, 'post', `${url}/${request.id}/${decision}`);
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
    assert.equal(body.request.user, applicant.id);
    assert.equal(body.request.status, 'pending');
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

  it('can be reviewed only by the Team Lead of that team', async () => {
    const request = await submit();
    const infra = await createTeam({
      projectId: acme.project._id,
      name: 'Infra',
    });
    await assignTeamLead({ teamId: infra._id, userId: acme.developer._id });

    for (const user of [acme.head, acme.lead, acme.developer, applicant]) {
      await send(user, 'get', url).expect(403);
      await review(user, request, 'approve').expect(403);
      await review(user, request, 'reject').expect(403);
    }
    // Another team's lead also cannot reach it through their own team.
    await send(
      acme.developer,
      'post',
      `/api/teams/${infra.id}/requests/${request.id}/approve`
    ).expect(404);

    assert.equal(await statusOf(request), 'pending');
    assert.equal(await findMembership(), null);
  });

  it('creates the membership on approval, once', async () => {
    const request = await submit();
    const list = await send(acme.teamLead, 'get', url).expect(200);
    assert.deepEqual(
      list.body.requests.map(({ id, userEmail }) => [id, userEmail]),
      [[request.id, applicant.email]]
    );

    await review(acme.teamLead, request, 'approve').expect(200);
    const membership = await findMembership();
    assert.equal(membership.role, 'developer');
    assert.equal(membership.status, 'active');

    const stored = await TeamJoinRequest.findById(request.id);
    assert.equal(stored.status, 'approved');
    assert.equal(stored.reviewedBy.equals(acme.teamLead._id), true);

    await review(acme.teamLead, request, 'approve').expect(404);
    await review(acme.teamLead, request, 'reject').expect(404);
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
    await review(acme.teamLead, request, 'approve').expect(404);
    await submit();
  });

  it('does not approve someone who has lost project access', async () => {
    const request = await submit();
    await ProjectMembership.updateOne(
      { user: applicant._id, project: acme.project._id },
      { status: 'inactive' }
    );
    await review(acme.teamLead, request, 'approve').expect(403);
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
