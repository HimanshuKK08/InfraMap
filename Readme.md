# InfraMap

### Organization-Centric Engineering Workspace

InfraMap is an internal engineering workspace where organizations manage their projects, teams and people. Everything follows one hierarchy:

**Organization → Project → Team**

Users gain access through explicit memberships at each level, and their role can differ in every organization, project and team.

## Current Status

Phases 2 to 5 of the backend are implemented: database models, public registration, dashboard invitations, authentication, authorization, dashboards, and the management APIs for organizations, projects, teams, memberships and join requests. The frontend (Phase 6) covers all of these workflows with a basic interface.

Not implemented yet:

- Visual design and user experience improvements for the frontend (Phase 7).
- Services, service dependencies and activity history.
- Email verification. See [Security note](#security-note).

All communication uses REST APIs. Real-time features are not planned.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js 22+, Express 4 |
| Database | MongoDB (replica set), Mongoose |
| Authentication | JWT, bcrypt |
| Request validation | Zod |
| Tests | Node.js test runner, Supertest, mongodb-memory-server |

---

# Getting Started

## 1. Install

Run from the repository root:

```bash
npm run install:all
```

On Windows, do not use `npm --prefix backend install`. It adds the parent folder to the package's dependencies. Change into the folder and run `npm install` there instead.

## 2. MongoDB replica set

InfraMap uses multi-document transactions, which MongoDB supports only on a replica set. A single-node replica set is enough for development. The server checks this at startup and refuses to run on a standalone MongoDB. MongoDB Atlas clusters are already replica sets.

To convert a local installation:

1. Add this to `mongod.cfg` (Windows) or `mongod.conf`:

   ```yaml
   replication:
     replSetName: "rs0"
   ```

2. Restart MongoDB. On Windows, run `Restart-Service MongoDB` in an administrator PowerShell.
3. Run this once in `mongosh`:

   ```js
   rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
   ```

## 3. Configure

Copy `backend/.env.example` to `backend/.env` and fill it in. Git ignores `.env`.

| Variable | Purpose |
|---|---|
| `PORT` | Server port. Defaults to 5000. |
| `MONGODB_URI` | Connection string of a replica set. |
| `CLIENT_URL` | Frontend origin, without a path or trailing slash. Used for CORS. |
| `TRUST_PROXY` | Number of reverse proxies in front of the server. Defaults to 0. Needed for login rate limiting to see real client addresses. |
| `JWT_SECRET` | Signing secret, at least 32 characters. |
| `JWT_EXPIRES_IN` | Token lifetime with a unit, such as `30m`, `1h` or `7d`. |
| `PLATFORM_ADMIN_*` | Read only by `npm run create-admin`. |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The server validates these values and lists every problem before it exits.

### Frontend

The frontend needs no configuration in development. It uses `http://localhost:5000/api` and always runs on port 5173, so set `CLIENT_URL=http://localhost:5173`. To use another backend address, copy `frontend/.env.example` to `frontend/.env` and change `VITE_API_URL`.

## 4. Create the Platform Admin

This account cannot be created by registering. Set the three `PLATFORM_ADMIN_*` variables, then run from `backend`:

```bash
npm run create-admin
```

Remove the password from `.env` afterwards.

## 5. Run

From the repository root:

```bash
npm run dev            # backend and frontend
npm run dev:backend    # backend only, http://localhost:5000
npm run dev:frontend   # frontend only, http://localhost:5173
npm run start:backend  # backend without file watching
```

`GET /api/health` confirms that the server is up.

## 6. Test

```bash
npm run test:backend
```

Tests never use `MONGODB_URI`. Each test file starts its own temporary replica set, so transactions and unique indexes are real. The first run downloads a MongoDB binary. To use an installed one instead, set `MONGOMS_SYSTEM_BINARY` to the path of `mongod`.

---

# Frontend Architecture

```text
frontend/src/
├── App.jsx           Routes
├── services/         One function per API endpoint; client.js sends every request
├── context/          Signed-in user with memberships, success messages
├── routes/           Guards for signed-in users and Platform Admins
├── layouts/          Header and navigation, public pages
├── pages/            One component per route
├── components/       Form, Table, ActionButton and other shared parts
├── hooks/            useLoad: load data for a page
└── utils/            Permissions, form fields, formatting
```

| Route | Page | For |
|---|---|---|
| `/login` | Log in | Signed-out users |
| `/register` | Create an account | Signed-out users |
| `/` | Overview with pending invitations | Everyone |
| `/account` | Profile and roles | Everyone |
| `/organizations`, `/organizations/new` | List and create organizations | Platform Admin |
| `/organizations/:organizationId` | Details and Head invitation | Platform Admin, Head |
| `/organizations/:organizationId/projects` | List and create projects | Head |
| `/organizations/:organizationId/members` | Members and invitations | Head |
| `/projects/:projectId` | Details, teams, members, Project Lead | Head, project members |
| `/teams/:teamId` | Details, members, Team Lead, join requests | Head, project members |
| `/join-requests` | Own join requests | Project members |

`utils/permissions.js` decides which controls to show. It looks up the user's role for that organization, project or team in `/api/users/me`, which is loaded again on every page change. This only affects the display. The backend checks every request.

The token is kept in `localStorage`, so a login survives a reload. Scripts running on the page can read it there, so never insert unescaped HTML. When the backend rejects the token, the user returns to the login page.

## Not possible yet

The API has no endpoints for these, so the frontend does not offer them:

- listing or cancelling the invitations an organization has created, or seeing that one was rejected
- transferring the Organization Head role
- restoring deleted records or listing deleted projects and teams
- withdrawing a join request or leaving a team
- changing a name or password, or resetting a forgotten password
- services and other project resources apart from the repository URL

---

# Backend Architecture

```text
backend/
├── app.js            Express app: middleware and routes
├── server.js         Startup: configuration, database, then HTTP
├── config/           Environment validation, database connection
├── models/           Schemas, field validation and indexes
├── services/         Business rules and database operations
├── controllers/      Translate HTTP requests and responses
├── routes/           Endpoints and the middleware protecting them
├── middleware/       authenticate, authorize, validate, errorHandler
├── validators/       Zod schemas for request bodies and URL parameters
├── utils/            Passwords, tokens, transactions, errors
├── scripts/          createPlatformAdmin.js
└── tests/
```

A request passes through: route → `authenticate` → `validate` / access middleware → controller → service → model.

Services do not check who is calling. Every route must apply the access middleware before it calls one.

---

# Database Models

All models have `createdAt` and `updatedAt`.

| Model | Fields | Notes |
|---|---|---|
| User | `name`, `email`, `password`, `platformRole`, `isActive` | Unique email. `platformRole` is `platform_admin` or `null`. |
| Organization | `name`, `description`, `headEmail`, `status` | `pending`, `active` or `inactive`. `headEmail` is a contact, not a permission. Names are not unique. |
| OrganizationMembership | `user`, `organization`, `role`, `status` | `organization_head` or `member` |
| Project | `name`, `description`, `repositoryUrl`, `organization`, `status` | Cannot move to another organization. |
| ProjectMembership | `user`, `project`, `role`, `status` | `project_lead` or `developer` |
| Team | `name`, `description`, `project`, `status` | Cannot move to another project. |
| TeamMembership | `user`, `team`, `role`, `status` | `team_lead` or `developer` |
| Invitation | `email`, `organization`, `invitedBy`, `invitationType`, `expiresAt`, `status` | `pending`, then `accepted`, `rejected`, `expired` or `revoked` |
| TeamJoinRequest | `user`, `team`, `status`, `reviewedBy`, `reviewedAt` | `pending`, then `approved` or `rejected` |

## Rules enforced by unique indexes

- One membership record per user and organization, project or team. Leaving sets it to `inactive` and rejoining reactivates it, so duplicates cannot exist.
- At most one active Organization Head, Project Lead and Team Lead.
- One pending invitation per email and organization, and one pending Head invitation per organization.
- One pending join request per user and team.

## Rules enforced by services

- Project membership requires an active organization membership, and team membership requires an active project membership.
- Removing someone from an organization or project also removes them from everything below it and closes their pending join requests. Rejoining does not restore those lower memberships.
- A Project Lead must already be a member of the project. Assigning a Team Lead also adds them to the team if needed.
- Assigning a new lead demotes the previous one to developer.
- A Team Lead cannot be removed from their team until someone else leads it. Removing a lead from the project or organization is allowed and leaves the position empty.
- The Organization Head cannot be removed. Transferring that role is not implemented yet.

Operations that change several documents run in a transaction.

## Deletion

`DELETE` never erases records. It sets an organization, project, team or membership to `inactive`.

- Access checks require every parent to be active, so closing an organization or project also closes everything inside it. The memberships inside keep their own status.
- Pending join requests are rejected, and deleting an organization also revokes its pending invitations.
- There is no endpoint to restore a deleted organization, project or team. Removed members can be added again.

---

# Roles

Only Platform Admin is a global role. Every other role is stored on a membership, so one user can be Project Lead in one project and Developer in another.

| Role | Stored in | Assigned by |
|---|---|---|
| Platform Admin | `User.platformRole` | `npm run create-admin` |
| Organization Head | OrganizationMembership | Platform Admin, by invitation |
| Project Lead | ProjectMembership | Organization Head |
| Team Lead | TeamMembership | Organization Head or Project Lead |
| Developer | ProjectMembership, TeamMembership | Default project and team role |

---

# Authentication

Everyone uses the same login. A successful login or registration returns a JWT, which the client sends as `Authorization: Bearer <token>`.

The token contains only the user ID. The user and their roles are read from the database on every request, so deactivating an account or changing a role takes effect immediately.

**Logout:** tokens are stateless and there is no revocation list. The client logs out by deleting its token, and `POST /api/auth/logout` does not invalidate it. A copied token works until it expires, so keep `JWT_EXPIRES_IN` short.

**Passwords** must have at least 8 characters and at most 72 bytes, which is bcrypt's limit. They are hashed with bcrypt when a user is saved.

**Registration** is open to everyone and asks for a name, email and password. A new account has no memberships. Roles come only from accepted invitations and from assignments by an Organization Head, Project Lead or Team Lead.

**One account per email:** addresses are trimmed and converted to lowercase before they are compared or saved, and a unique index on `User.email` rejects a second account, even when two registrations arrive at the same time. The API answers `409` with "An account with this email already exists. Please log in."

## Invitation workflow

1. A Platform Admin creates an organization with the email address of its Head. The organization starts as `pending`, and an `organization_head` invitation is saved with it.
2. The Head registers or logs in with that email address and finds the invitation on the dashboard. Accepting it creates their membership and makes the organization `active`.
3. The Head invites members by email address. They answer the same way and join with the `member` role.

No email is sent. Tell people to register with the address you invited.

- Only the account with the invited email address can see, accept or reject an invitation. To everyone else it does not exist (`404`).
- The organization and role come from the stored invitation, never from the request.
- Invitations expire after 7 days and can be answered once. Repeated or simultaneous answers get `409`.
- There is one pending invitation per person and organization. Inviting the same person again returns `409` until the first one is answered or expires.
- While an organization is `pending`, the Platform Admin can create a new Head invitation if the first was rejected, expired or has the wrong address. Another address revokes the earlier invitation.

### Security note

InfraMap does not check that a person owns the email address they register with. Someone who knows that an address was invited could register it first and accept the invitation. Before real use, add email verification, for example a one-time code at registration. This is planned as a future improvement.

### Updating an older database

Earlier versions sent invitations by email and stored a token hash with each one. At startup the server removes the `tokenHash` field from existing invitations and drops its unique index, which would otherwise allow only one invitation without a token. Nothing else changes: invitations keep their status, and pending ones appear on the dashboard of the invited person. This happens once and needs no command. Old `SMTP_*` and `EMAIL_FROM_*` lines in `backend/.env` are ignored and can be deleted.

## Login rate limit

After 20 failed logins within 15 minutes, an IP address gets `429` until the window ends. Successful logins do not count. The counts are kept in memory, so they reset on restart and are separate for each server process.

---

# Authorization

| Middleware | Allows |
|---|---|
| `authenticate` | A valid token belonging to an active user |
| `requirePlatformAdmin` | Platform Admins |
| `requireOrganizationAccess(rules)` | Active members of `:organizationId` |
| `requireProjectAccess(rules)` | Active members of `:projectId`, and the Organization Head |
| `requireTeamAccess(rules)` | Anyone with access to the team's project |
| `requireJoinRequestAccess(rules)` | The same, for the team a join request belongs to |
| `allowPlatformAdminOr(check)` | Platform Admins, or whoever passes `check`. Only for organization details |

`rules` narrows access to particular roles. This example allows the Project Lead or the Team Lead:

```js
requireTeamAccess({ projectRoles: ['project_lead'], teamRoles: ['team_lead'] })
```

- Every parent level is checked. An inactive user, organization, project, team or membership closes access to everything below it.
- Roles, user IDs and memberships sent by the client are ignored.
- A Platform Admin has no access to an organization's internal data without a membership there.
- Inaccessible and nonexistent resources give the same `403` response.

---

# API

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/health` | Public | Server status |
| `POST /api/auth/register` | Public | Create an account and log in: `name`, `email`, `password` |
| `POST /api/auth/login` | Public | Log in: `email`, `password` |
| `GET /api/auth/me` | Logged in | Profile and memberships that currently grant access |
| `POST /api/auth/logout` | Logged in | See the logout note above |
| `GET /api/users/me` | Logged in | Same data as `/api/auth/me`, in the dashboard response format |
| `GET /api/dashboard` | Logged in | Overview of everything the user's roles cover |
| `GET /api/dashboard/projects/:projectId` | Project members, Organization Head | One project with its teams and members |
| `GET /api/dashboard/teams/:teamId` | Project members, Organization Head | One team with its members and project |
| `GET /api/invitations` | Logged in | The caller's pending invitations |
| `PATCH /api/invitations/:invitationId/accept` | The invited person | Accept and join the organization |
| `PATCH /api/invitations/:invitationId/reject` | The invited person | Reject |

"Head" below means the Organization Head of the organization concerned, and "project members" includes the leads. `PATCH` accepts any of the listed fields and rejects others.

### Organizations

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/organizations` | Platform Admin | Onboard an organization: `name`, `description`, `headEmail` |
| `GET /api/organizations` | Platform Admin | List all organizations |
| `GET /api/organizations/:organizationId` | Platform Admin, Head | Basic details |
| `PATCH /api/organizations/:organizationId` | Platform Admin, Head | Update `name`, `description` |
| `DELETE /api/organizations/:organizationId` | Platform Admin | Deactivate |
| `POST /api/organizations/:organizationId/head-invitation` | Platform Admin | Create a new Head invitation while pending: optional `headEmail` |
| `GET /api/organizations/:organizationId/members` | Head | Current and former members |
| `DELETE /api/organizations/:organizationId/members/:userId` | Head | Remove a member |
| `POST /api/organizations/:organizationId/invitations` | Head | Invite a member: `email` |
| `POST /api/organizations/:organizationId/projects` | Head | Create a project: `name`, `description`, `repositoryUrl` |
| `GET /api/organizations/:organizationId/projects` | Head | List active projects |

### Projects

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/projects/:projectId` | Head, project members | Details |
| `PATCH /api/projects/:projectId` | Head, Project Lead | Update `name`, `description`, `repositoryUrl` |
| `DELETE /api/projects/:projectId` | Head | Deactivate |
| `GET /api/projects/:projectId/members` | Head, project members | List members |
| `POST /api/projects/:projectId/members` | Head | Add an organization member: `userId` |
| `DELETE /api/projects/:projectId/members/:userId` | Head | Remove a member |
| `PUT /api/projects/:projectId/lead` | Head | Assign or replace the Project Lead: `userId` |
| `GET /api/projects/:projectId/teams` | Head, project members | List teams with their members |
| `POST /api/projects/:projectId/teams` | Head, Project Lead | Create a team: `name`, `description` |

### Teams

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/teams/:teamId` | Head, project members | Details with members |
| `PATCH /api/teams/:teamId` | Head, Project Lead | Update `name`, `description` |
| `DELETE /api/teams/:teamId` | Head, Project Lead | Deactivate |
| `PUT /api/teams/:teamId/lead` | Head, Project Lead | Assign or replace the Team Lead: `userId` |
| `GET /api/teams/:teamId/members` | Head, project members | List members |
| `POST /api/teams/:teamId/members` | Head, Project Lead, this team's Lead | Add a project member: `userId` |
| `DELETE /api/teams/:teamId/members/:userId` | Head, Project Lead, this team's Lead | Remove a member |

### Join requests

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/teams/:teamId/join-requests` | Project members | Ask to join a team |
| `GET /api/teams/:teamId/join-requests` | Head, Project Lead, this team's Lead | List pending requests |
| `PATCH /api/join-requests/:requestId/approve` | Head, Project Lead, this team's Lead | Approve and add the member |
| `PATCH /api/join-requests/:requestId/reject` | Head, Project Lead, this team's Lead | Reject |
| `GET /api/join-requests/me` | Logged in | The caller's own requests |

Joining a team never grants project access: the user must already be in the project when asking and when approved.

## Dashboards

Dashboard endpoints are read-only. `GET /api/dashboard` returns the same sections to everyone, because one user can hold several roles. Sections that do not apply are `null` or empty.

| Section | Filled for | Contents |
|---|---|---|
| `platform` | Platform Admin | Number of organizations, and for each its name, description, status, Head and creation date |
| `organizations` | Organization Head | Each organization they head, with statistics, members and all projects |
| `projects` | Project Lead, Team Lead, Developer | Each project they are a member of |

Every project has the same shape here and in `GET /api/dashboard/projects/:projectId`: details, `lead`, `statistics`, `members` and `teams`. Each team has its `lead` and `members`.

- `yourRole` on a project or team is the caller's role there, or `null` if they are not a member. An Organization Head sees `null` unless they have joined.
- Only active organizations, projects, teams, memberships and accounts appear. The Platform Admin list also includes pending and inactive organizations.

## Responses

Successful responses have this shape. Deletions and removals have no `data`.

```json
{ "success": true, "message": "Dashboard fetched successfully", "data": {} }
```

The exceptions are `/api/auth/*` and `/api/health`, which return their data without this wrapper.

Every error from every endpoint has the shape below. `details` appears only for validation errors.

```json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "field": "email", "message": "Email is required" }]
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid input or malformed JSON |
| 401 | Missing, invalid or expired token, or wrong credentials |
| 403 | Not allowed |
| 404 | Unknown route or record |
| 409 | Conflict with existing data, or an invitation that was already answered or has expired |
| 413 | Request body too large |
| 429 | Too many failed logins |
| 500 | Unexpected error. Details are logged on the server and never returned. |


---

# Demo Environment & Demo Credentials

> **Note:** All organizations, users, projects, teams, and invitations below are **sample demo data** for evaluating InfraMap and do not represent real organizations or people.

## Automatic Demo Initialization (`DEMO_MODE`)

For reviewers and local evaluation, InfraMap can automatically initialize the entire demo environment (including the predefined Platform Admin, NovaTech with 5 projects and 22 teams, and all demo accounts) when the backend starts:

1. Configure `backend/.env` with a MongoDB replica set URI (`MONGODB_URI=...`) and set:

   ```env
   DEMO_MODE=true
   ```

2. Start the application from the root directory:

   ```bash
   npm run dev
   ```

On startup, the backend checks whether the demo environment already exists. If the database is fresh, it acquires a MongoDB initialization lock (preventing duplicate writes if multiple processes start concurrently) and populates the demo data automatically. On subsequent restarts, initialization is skipped without modifying existing records or passwords.

> **Production Safety:** `DEMO_MODE` defaults to `false`. Leave it `false` (or unset) in production so demo accounts and a default Platform Admin are never created automatically.

## Running the Seed Script Manually

If you prefer to populate demo data manually without enabling `DEMO_MODE=true` at startup, run from the repository root (or `backend/`):

```bash
npm run seed
```

The seed script is **idempotent and non-destructive**: it never drops collections, deletes existing users, or overwrites existing records. Running it multiple times safely skips already-seeded records and prints a summary of created vs. skipped items.

## Demo Login Credentials

All demo accounts share the same password:

```text
DemoPassword123!
```

| Role | Email | Name | Context & What to Explore |
|---|---|---|---|
| **Platform Admin** | `admin@inframap.demo` | Sarah Chen | Sees all **5 organizations** (`NovaTech`, `FinEdge`, `MedCore`, `ByteForge`, `CartFlow`) at the platform level. Can create, update, and deactivate organizations; blocked from internal projects, teams, and members. |
| **Organization Head** | `head@novatech.demo` | Marcus Vance | Heads **NovaTech** (5 projects, 22 teams, 16 org members). Can explore the full organization, manage projects, assign Project Leads, invite/remove members, and inspect every radial project flowchart. |
| **Project Lead** | `lead.project@novatech.demo` | Elena Rostova | **Project Lead** of `NovaTech → Customer Portal` (5 teams, 4–6 members each) and **Developer** in `NovaTech → Analytics Platform`. Demonstrates contextual roles across projects; can create/edit/delete teams and assign Team Leads in `Customer Portal`. |
| **Team Lead** | `lead.team@novatech.demo` | David Kim | **Team Lead** of `NovaTech → Customer Portal → Frontend Team` (6 members + 2 pending join requests to review) and **Developer** in `Design System`. Can manage `Frontend Team` members/requests and view sibling teams read-only. |
| **Developer** | `dev@novatech.demo` | Priya Nair | **Developer** in `Customer Portal` (`Backend API Team`, `QA Automation`) and `Analytics Platform` (`Data Pipeline`, `Telemetry SDK`). Has 1 pending join request (`DevOps & SRE`) visible in **My join requests**, and can request to join `Frontend Team` from the project flowchart. |

### Testing Pending Invitations

Three pending member invitations are seeded for unregistered email addresses (including `alex.rivera@novatech.demo` and `jordan.taylor@novatech.demo` for **NovaTech**, and `lucas.meyer@finedge.demo` for **FinEdge**). Registering a new account with any of those emails will immediately surface the pending invitation on the Overview page to test Accept/Reject workflows.

### Demo Environment Limitations

- Seeded data is static sample data; no external emails are sent when invitations are created.
- Real-time Socket.IO notifications and Service/Dependency mapping are not part of the current phase.
