# InfraMap

### Organization-Centric Engineering Workspace

InfraMap is an internal engineering workspace where organizations manage their projects, teams and people. Everything follows one hierarchy:

**Organization → Project → Team**

Users gain access through explicit memberships at each level, and their role can differ in every organization, project and team.

## Current Status

Phases 2 to 5 of the backend are implemented: database models, invitations with email delivery, authentication, authorization, dashboards, and the management APIs for organizations, projects, teams, memberships and join requests. The frontend is still a placeholder page.

Not implemented yet:

- Frontend screens, including the page that invitation links open.
- Services, service dependencies and activity history.

All communication uses REST APIs. Real-time features are not planned.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js 22+, Express 4 |
| Database | MongoDB (replica set), Mongoose |
| Authentication | JWT, bcrypt |
| Request validation | Zod |
| Email | Nodemailer over SMTP |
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
| `CLIENT_URL` | Frontend origin, without a path or trailing slash. Used for CORS and invitation links. |
| `TRUST_PROXY` | Number of reverse proxies in front of the server. Defaults to 0. Needed for login rate limiting to see real client addresses. |
| `JWT_SECRET` | Signing secret, at least 32 characters. |
| `JWT_EXPIRES_IN` | Token lifetime with a unit, such as `30m`, `1h` or `7d`. |
| `PLATFORM_ADMIN_*` | Read only by `npm run create-admin`. |
| `SMTP_*`, `EMAIL_FROM_*` | Email delivery. Optional, see the next section. |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The server validates these values and lists every problem before it exits.

### Email

| Variable | Purpose |
|---|---|
| `SMTP_HOST` | Mail server. Leave empty to run without email. |
| `SMTP_PORT` | Defaults to 587. |
| `SMTP_SECURE` | `false` for port 587, `true` for port 465. Defaults to `false`. |
| `SMTP_USER`, `SMTP_PASSWORD` | Login for the mail server. Set both or neither. |
| `EMAIL_FROM_ADDRESS` | Sender address. Required when email is configured. |
| `EMAIL_FROM_NAME` | Sender name. Defaults to `InfraMap`. |

**Without email:** leave `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` and `EMAIL_FROM_ADDRESS` empty. The server starts with a warning and everything works except creating organizations and invitations, which return `503` without saving anything.

**Local testing:** run a mail catcher such as [Mailpit](https://mailpit.axllent.org), which accepts every email and shows it in the browser at `http://localhost:8025`. Nothing leaves your computer.

```env
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
EMAIL_FROM_ADDRESS=noreply@example.com
```

**Gmail:** turn on 2-Step Verification, create an [app password](https://myaccount.google.com/apppasswords) and use it instead of your normal password. Put the values only in `.env`.

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<your Gmail address>
SMTP_PASSWORD=<the app password>
EMAIL_FROM_ADDRESS=<your Gmail address>
```

Any other SMTP provider works the same way with the host, port and login it gives you. Most require a sender address or domain that you have verified with them. With a login on an unencrypted port, the server insists on STARTTLS, so the password is never sent in the clear.

## 4. Create the Platform Admin

This account cannot be registered through the API. Set the three `PLATFORM_ADMIN_*` variables, then run from `backend`:

```bash
npm run create-admin
```

Remove the password from `.env` afterwards.

## 5. Run

From the repository root:

```bash
npm run dev            # backend and frontend
npm run dev:backend    # backend only, http://localhost:5000
npm run start:backend  # backend without file watching
```

`GET /api/health` confirms that the server is up.

## 6. Test

```bash
npm run test:backend
```

Tests never use `MONGODB_URI` and never contact a mail server. Each test file starts its own temporary replica set, so transactions and unique indexes are real. The first run downloads a MongoDB binary. To use an installed one instead, set `MONGOMS_SYSTEM_BINARY` to the path of `mongod`.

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
├── templates/        Email contents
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
| Invitation | `email`, `organization`, `invitedBy`, `invitationType`, `tokenHash`, `expiresAt`, `status` | `pending`, then `accepted`, `expired` or `revoked` |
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

## Invitation workflow

1. A Platform Admin creates an organization. It starts as `pending`, and an invitation for its Head is issued.
2. The Head opens the emailed link and registers with its token and the invited email address. The organization becomes `active`.
3. The Head invites members, who register the same way.
4. Someone who already has an account logs in and accepts the invitation instead.

Tokens are random 256-bit values. They expire after 7 days and work once. The database stores only their SHA-256 hash. Issuing a new invitation for the same person revokes the previous one.

The link has the form `CLIENT_URL/accept-invitation#token=...`. The frontend page for it is not built yet. It must read the token from the part after `#`, which browsers do not send to web servers, and pass it to `POST /api/auth/register` or `POST /api/invitations/accept`. The token is never returned by the API or logged.

### When an email cannot be sent

An email cannot be part of a database transaction. If sending fails or times out, the API returns `502` and leaves the data in a safe state:

- **New organization:** the organization and its invitation are removed, so you can repeat the request.
- **Member invitation or replacement Head invitation:** nothing is saved, and any earlier invitation keeps working. The email is sent before the new invitation is saved, so an earlier link is only revoked once its replacement has been sent.

A mail server can deliver a message and still time out. The link in that email then does not work, and the next attempt sends a valid one. A `201` response means that the mail server accepted the message. It cannot detect a later bounce.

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
| `POST /api/auth/register` | Invitation token | Create an account: `token`, `name`, `email`, `password` |
| `POST /api/auth/login` | Public | Log in: `email`, `password` |
| `GET /api/auth/me` | Logged in | Profile and memberships that currently grant access |
| `POST /api/auth/logout` | Logged in | See the logout note above |
| `GET /api/users/me` | Logged in | Same data as `/api/auth/me`, in the dashboard response format |
| `GET /api/dashboard` | Logged in | Overview of everything the user's roles cover |
| `GET /api/dashboard/projects/:projectId` | Project members, Organization Head | One project with its teams and members |
| `GET /api/dashboard/teams/:teamId` | Project members, Organization Head | One team with its members and project |
| `POST /api/invitations/accept` | Logged in | Accept an invitation: `token` |

"Head" below means the Organization Head of the organization concerned, and "project members" includes the leads. `PATCH` accepts any of the listed fields and rejects others.

### Organizations

| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/organizations` | Platform Admin | Onboard an organization: `name`, `description`, `headEmail` |
| `GET /api/organizations` | Platform Admin | List all organizations |
| `GET /api/organizations/:organizationId` | Platform Admin, Head | Basic details |
| `PATCH /api/organizations/:organizationId` | Platform Admin, Head | Update `name`, `description` |
| `DELETE /api/organizations/:organizationId` | Platform Admin | Deactivate |
| `POST /api/organizations/:organizationId/head-invitation` | Platform Admin | Replace the Head invitation while pending: optional `headEmail` |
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
| 400 | Invalid input, malformed JSON or unusable invitation |
| 401 | Missing, invalid or expired token, or wrong credentials |
| 403 | Not allowed |
| 404 | Unknown route or record |
| 409 | Conflict with existing data |
| 413 | Request body too large |
| 429 | Too many failed logins |
| 500 | Unexpected error. Details are logged on the server and never returned. |
| 502 | The mail server did not accept the email |
| 503 | Email is not configured |
