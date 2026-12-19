import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  ProjectMembership,
  TeamMembership,
  User,
} from '../models/index.js';
import {
  addProjectMember,
  addTeamMember,
  assignProjectLead,
  assignTeamLead,
  removeOrganizationMember,
  removeProjectMember,
} from '../services/membershipService.js';
import { createProject } from '../services/projectService.js';
import { createTeam } from '../services/teamService.js';
import { useTestDatabase } from './helpers/database.js';
import {
  createMember,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const DASHBOARD = '/api/dashboard';
const ME = '/api/users/me';

describe('dashboard', () => {
  useTestDatabase();

  // Acme has the project "Platform" with the teams "Core" and "Infra", and the
  // project "Website", which only its Head can see.
  let acme;
  let globex;
  let infra;
  let website;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    globex = await createWorkspace('Globex');
    infra = await createTeam({ projectId: acme.project._id, name: 'Infra' });
    website = await createProject({
      organizationId: acme.organization._id,
      name: 'Website',
    });
  });

  const projectUrl = (project) => `${DASHBOARD}/projects/${project.id}`;
  const teamUrl = (team) => `${DASHBOARD}/teams/${team.id}`;
  const get = async (user, url) =>
    (await send(user, 'get', url).expect(200)).body.data;
  const ids = (list) => list.map(({ id }) => id).sort();
  const names = (list) => list.map(({ name }) => name);
  const idsOf = (...people) => people.map(({ id }) => id).sort();

  async function joinGlobex(user) {
    await OrganizationMembership.create({
      user,
      organization: globex.organization,
      role: 'member',
    });
  }

  it('requires authentication everywhere', async () => {
    for (const url of [
      ME,
      DASHBOARD,
      projectUrl(acme.project),
      teamUrl(acme.team),
    ]) {
      const { body } = await send(null, 'get', url).expect(401);
      assert.deepEqual(body, {
        success: false,
        message: 'Authentication is required',
      });
    }
  });

  it('describes the current user with their role in each place', async () => {
    const { body } = await send(acme.teamLead, 'get', ME).expect(200);
    const { organization, project, team, teamLead } = acme;
    assert.deepEqual(body, {
      success: true,
      message: 'User fetched successfully',
      data: {
        user: {
          id: teamLead.id,
          name: teamLead.name,
          email: teamLead.email,
          platformRole: null,
        },
        memberships: {
          organizations: [
            { id: organization.id, name: 'Acme', role: 'member' },
          ],
          projects: [
            {
              id: project.id,
              name: 'Platform',
              organization: organization.id,
              role: 'developer',
            },
          ],
          teams: [
            {
              id: team.id,
              name: 'Core',
              project: project.id,
              role: 'team_lead',
            },
          ],
        },
      },
    });
  });

  describe('Platform Admin', () => {
    let admin;
    beforeEach(async () => {
      admin = await createUser({ platformRole: 'platform_admin' });
    });

    it('sees basic information about every organization', async () => {
      await Organization.create({
        name: 'Initech',
        headEmail: 'boss@initech.com',
      });
      const { platform } = await get(admin, DASHBOARD);
      assert.equal(platform.totalOrganizations, 3);
      assert.equal(platform.organizations.length, 3);

      const pending = platform.organizations.find(
        ({ name }) => name === 'Initech'
      );
      assert.equal(pending.status, 'pending');
      assert.equal(pending.headEmail, 'boss@initech.com');
      assert.equal(pending.head, null);

      const onboarded = platform.organizations.find(
        ({ name }) => name === 'Acme'
      );
      assert.deepEqual(Object.keys(onboarded).sort(), [
        'createdAt',
        'description',
        'head',
        'headEmail',
        'id',
        'name',
        'status',
      ]);
      assert.equal(onboarded.head.email, acme.head.email);
    });

    it('sees nothing from inside an organization', async () => {
      const response = await send(admin, 'get', DASHBOARD).expect(200);
      assert.deepEqual(response.body.data.organizations, []);
      assert.deepEqual(response.body.data.projects, []);
      for (const hidden of [
        acme.project.id,
        acme.team.id,
        acme.lead.email,
        acme.developer.email,
      ]) {
        assert.equal(response.text.includes(hidden), false);
      }
      await send(admin, 'get', projectUrl(acme.project)).expect(403);
      await send(admin, 'get', teamUrl(acme.team)).expect(403);
    });
  });

  describe('Organization Head', () => {
    it('sees their whole organization', async () => {
      const { platform, organizations, projects } = await get(
        acme.head,
        DASHBOARD
      );
      assert.equal(platform, null);
      assert.deepEqual(projects, []);
      assert.equal(organizations.length, 1);

      const [organization] = organizations;
      assert.equal(organization.id, acme.organization.id);
      assert.deepEqual(organization.statistics, {
        totalProjects: 2,
        totalTeams: 2,
        totalMembers: 5,
      });
      assert.deepEqual(
        ids(organization.members),
        idsOf(
          acme.head,
          acme.lead,
          acme.teamLead,
          acme.developer,
          acme.projectDeveloper
        )
      );
      assert.deepEqual(names(organization.projects), ['Platform', 'Website']);

      const [platformProject, websiteProject] = organization.projects;
      assert.equal(platformProject.lead.id, acme.lead.id);
      assert.deepEqual(names(platformProject.teams), ['Core', 'Infra']);
      assert.equal(platformProject.teams[0].lead.id, acme.teamLead.id);
      assert.equal(websiteProject.lead, null);
    });

    it('can open any project and team of their own organization only', async () => {
      await send(acme.head, 'get', projectUrl(website)).expect(200);
      await send(acme.head, 'get', teamUrl(infra)).expect(200);
      await send(acme.head, 'get', projectUrl(globex.project)).expect(403);
      await send(acme.head, 'get', teamUrl(globex.team)).expect(403);

      const { text } = await send(acme.head, 'get', DASHBOARD);
      assert.equal(text.includes(globex.organization.id), false);
      assert.equal(text.includes(globex.developer.email), false);
    });
  });

  describe('Project Lead', () => {
    it('sees assigned projects with teams, members and statistics', async () => {
      const data = await get(acme.lead, DASHBOARD);
      assert.equal(data.platform, null);
      assert.deepEqual(data.organizations, []);
      assert.deepEqual(names(data.projects), ['Platform']);

      const [project] = data.projects;
      assert.equal(project.yourRole, 'project_lead');
      assert.equal(project.lead.id, acme.lead.id);
      assert.deepEqual(project.statistics, { totalTeams: 2, totalMembers: 4 });
      assert.deepEqual(
        ids(project.members),
        idsOf(acme.lead, acme.teamLead, acme.developer, acme.projectDeveloper)
      );
    });

    it('cannot open unassigned projects', async () => {
      const websiteTeam = await createTeam({
        projectId: website._id,
        name: 'Design',
      });
      await send(acme.lead, 'get', projectUrl(acme.project)).expect(200);
      await send(acme.lead, 'get', teamUrl(infra)).expect(200);
      for (const url of [
        projectUrl(website),
        teamUrl(websiteTeam),
        projectUrl(globex.project),
        teamUrl(globex.team),
      ]) {
        const { body } = await send(acme.lead, 'get', url).expect(403);
        assert.equal(body.success, false);
        assert.equal('data' in body, false);
      }
    });
  });

  describe('Team Lead and Developer', () => {
    it('see their own team and the other teams of the project', async () => {
      for (const [user, role] of [
        [acme.teamLead, 'team_lead'],
        [acme.developer, 'developer'],
      ]) {
        const { organizations, projects } = await get(user, DASHBOARD);
        assert.deepEqual(organizations, []);
        assert.deepEqual(names(projects), ['Platform']);
        assert.equal(projects[0].yourRole, 'developer');

        const [core, other] = projects[0].teams;
        assert.equal(core.yourRole, role);
        assert.equal(core.totalMembers, 2);
        assert.equal(core.lead.id, acme.teamLead.id);
        assert.deepEqual(
          ids(core.members),
          idsOf(acme.teamLead, acme.developer)
        );
        assert.equal(other.name, 'Infra');
        assert.equal(other.yourRole, null);
      }
    });

    it('can open teams of their own project only', async () => {
      for (const user of [acme.teamLead, acme.developer]) {
        await send(user, 'get', projectUrl(acme.project)).expect(200);
        await send(user, 'get', teamUrl(acme.team)).expect(200);
        await send(user, 'get', teamUrl(infra)).expect(200);
        await send(user, 'get', projectUrl(website)).expect(403);
        await send(user, 'get', projectUrl(globex.project)).expect(403);
        await send(user, 'get', teamUrl(globex.team)).expect(403);
      }
    });
  });

  it('gives an organization member without projects empty sections', async () => {
    const member = await createMember(acme.organization);
    assert.deepEqual(await get(member, DASHBOARD), {
      platform: null,
      organizations: [],
      projects: [],
    });
  });

  it('returns one project in the same shape as the overview', async () => {
    const project = await get(acme.developer, projectUrl(acme.project));
    const overview = await get(acme.developer, DASHBOARD);
    assert.deepEqual(project, overview.projects[0]);
  });

  it('returns a team with its lead, members and project', async () => {
    const team = await get(acme.lead, teamUrl(acme.team));
    assert.equal(team.id, acme.team.id);
    assert.equal(team.yourRole, null);
    assert.equal(team.lead.id, acme.teamLead.id);
    assert.deepEqual(ids(team.members), idsOf(acme.teamLead, acme.developer));
    assert.equal(team.project.id, acme.project.id);
    assert.equal('members' in team.project, false);
  });

  it('handles different roles in different places', async () => {
    const user = acme.developer;
    await assignTeamLead({ teamId: infra._id, userId: user._id });
    await joinGlobex(user);
    const inGlobex = { projectId: globex.project._id, userId: user._id };
    await addProjectMember(inGlobex);
    await assignProjectLead(inGlobex);

    const { projects } = await get(user, DASHBOARD);
    const roles = Object.fromEntries(
      projects.map((project) => [project.organization, project.yourRole])
    );
    assert.deepEqual(roles, {
      [acme.organization.id]: 'developer',
      [globex.organization.id]: 'project_lead',
    });
    const own = projects.find(({ id }) => id === acme.project.id);
    assert.deepEqual(
      own.teams.map(({ name, yourRole }) => [name, yourRole]),
      [
        ['Core', 'developer'],
        ['Infra', 'team_lead'],
      ]
    );
  });

  it('combines a Head role with a project role elsewhere', async () => {
    await joinGlobex(acme.head);
    await addProjectMember({
      projectId: globex.project._id,
      userId: acme.head._id,
    });
    const { organizations, projects } = await get(acme.head, DASHBOARD);
    assert.deepEqual(names(organizations), ['Acme']);
    assert.deepEqual(ids(projects), [globex.project.id]);
  });

  it('ignores a role sent by the client', async () => {
    const url = `${DASHBOARD}?role=organization_head&platformRole=platform_admin`;
    const { platform, organizations } = await get(acme.developer, url);
    assert.equal(platform, null);
    assert.deepEqual(organizations, []);
  });

  describe('after access is lost', () => {
    const expectNoAccess = async (user) => {
      assert.deepEqual((await get(user, DASHBOARD)).projects, []);
      await send(user, 'get', projectUrl(acme.project)).expect(403);
      await send(user, 'get', teamUrl(acme.team)).expect(403);
    };

    it('closes everything when a member is removed', async () => {
      await removeProjectMember({
        projectId: acme.project._id,
        userId: acme.developer._id,
      });
      await expectNoAccess(acme.developer);

      await removeOrganizationMember({
        organizationId: acme.organization._id,
        userId: acme.teamLead._id,
      });
      await expectNoAccess(acme.teamLead);

      // They also disappear from what others see.
      const team = await get(acme.lead, teamUrl(acme.team));
      assert.deepEqual(team.members, []);
      assert.equal(team.lead, null);
    });

    it('does not trust child memberships left behind by the parent', async () => {
      const inactive = { status: 'inactive' };
      await OrganizationMembership.updateOne(
        { user: acme.developer._id },
        inactive
      );
      await expectNoAccess(acme.developer);

      await ProjectMembership.updateOne({ user: acme.teamLead._id }, inactive);
      const filter = { user: acme.teamLead._id, status: 'active' };
      assert.equal(await TeamMembership.countDocuments(filter), 1);
      await expectNoAccess(acme.teamLead);
    });

    it('closes the Head dashboard when the organization is inactive', async () => {
      acme.organization.status = 'inactive';
      await acme.organization.save();
      const { organizations } = await get(acme.head, DASHBOARD);
      assert.deepEqual(organizations, []);
      await expectNoAccess(acme.lead);
    });

    it('leaves out inactive projects, teams and accounts', async () => {
      website.status = 'inactive';
      await website.save();
      infra.status = 'inactive';
      await infra.save();
      await User.updateOne(
        { _id: acme.projectDeveloper._id },
        { isActive: false }
      );

      const [organization] = (await get(acme.head, DASHBOARD)).organizations;
      assert.deepEqual(organization.statistics, {
        totalProjects: 1,
        totalTeams: 1,
        totalMembers: 4,
      });
      assert.equal(organization.projects[0].statistics.totalMembers, 3);
    });
  });

  it('never exposes sensitive or internal fields', async () => {
    const admin = await createUser({ platformRole: 'platform_admin' });
    await addTeamMember({ teamId: infra._id, userId: acme.lead._id });
    await send(
      acme.head,
      'post',
      `/api/organizations/${acme.organization.id}/invitations`,
      { email: 'invited@example.com' }
    ).expect(201);
    const { tokenHash } = await Invitation.findOne().select('+tokenHash');

    for (const [user, url] of [
      [admin, DASHBOARD],
      [acme.head, DASHBOARD],
      [acme.lead, DASHBOARD],
      [acme.developer, ME],
      [acme.developer, projectUrl(acme.project)],
      [acme.developer, teamUrl(acme.team)],
    ]) {
      const { text } = await send(user, 'get', url).expect(200);
      for (const secret of [
        'password',
        '$2b$',
        'tokenHash',
        tokenHash,
        'invited@example.com',
        '"_id"',
        '"__v"',
        'isActive',
      ]) {
        assert.equal(text.includes(secret), false, `${url}: ${secret}`);
      }
    }
  });

  it('rejects invalid and unknown IDs', async () => {
    const { body } = await send(
      acme.head,
      'get',
      `${DASHBOARD}/projects/123`
    ).expect(400);
    assert.equal(body.success, false);
    assert.equal(body.details[0].field, 'projectId');
    const missing = { id: 'a'.repeat(24) };
    await send(acme.head, 'get', projectUrl(missing)).expect(403);
    await send(acme.head, 'get', teamUrl(missing)).expect(403);
  });
});
