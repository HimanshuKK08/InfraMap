# InfraMap

### Organization-Centric Engineering Workspace

InfraMap is an internal engineering workspace designed to help organizations manage projects, teams, services, ownership and dependencies from a centralized platform.

It provides role-based access control, project and team management, team membership workflows, service registration and real-time team updates.

The platform follows an organization-centric structure where users are assigned different responsibilities based on their organization, project and team memberships.

---

# 1. System Architecture

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Real-time communication | Socket.IO |
| API communication | REST APIs |
| Version Control | Git, GitHub |

## High-Level Architecture

```text
                  INFRA MAP
                      |
          +-----------+-----------+
          |                       |
       Frontend                Backend
     React + Vite           Node + Express
          |                       |
          |             +---------+---------+
          |             |                   |
          |         REST APIs           Socket.IO
          |             |                   |
          +-------------+-------------------+
                        |
                 Authentication
                 & Authorization
                        |
                    MongoDB
                        |
        +---------------+---------------+
        |               |               |
   Organizations      Projects         Users
        |               |
        |          Teams & Services
        |               |
        +-------- Memberships ---------+
```

### Communication Strategy

**REST APIs**

Used for standard application operations such as:
- Authentication and user profile management.
- Creating and managing organizations.
- Project creation and assignment.
- Team creation, updating and deletion.
- Service registration and management.
- Fetching project, team and member information.

**Socket.IO**

Used for real-time team-related communication:
- Sending team membership requests.
- Notifying Team Leads about incoming requests.
- Broadcasting approval or rejection updates.
- Notifying developers when their request status changes.
- Broadcasting team member additions and removals.

Socket events will be authenticated and authorized by the backend. All permanent changes, including membership updates, will be validated and saved in MongoDB.

---

# 2. Role Hierarchy

InfraMap follows a five-level role structure.

```text
                 Platform Admin
                       |
                Organization Head
                       |
                  Project Lead
                       |
                   Team Lead
                       |
                    Developer
```

**Important:** These are not five separate authentication systems. Everyone uses the same login page. Roles and permissions are determined by their assignments in the database.

A user can also have different roles in different projects or teams.

## 2.1 Platform Admin

The Platform Admin is responsible for onboarding organizations onto InfraMap.

**Permissions:**
- Create new organizations.
- Register the Organization Head's details.
- Send an invitation to the Organization Head.
- View and manage organization onboarding information.

**Dashboard:**
- Total organizations registered.
- Organization creation and onboarding status.
- Organization details.

**Restriction:**
- Cannot access internal projects, teams, services or organization-specific engineering information.

## 2.2 Organization Head

The Organization Head manages their organization and oversees its projects.

**Permissions:**
- View all projects belonging to their organization.
- Create new projects.
- Assign a Project Lead to each project.
- Add or invite members to the organization.
- View organization members.
- View project-level information across the organization.

**Dashboard:**
- Organization overview.
- All organization projects.
- Project Leads and their assigned projects.
- Organization members.
- Project status and activity overview.

## 2.3 Project Lead

The Project Lead manages the projects assigned to them.

**Permissions:**
- View and manage assigned projects.
- Create, update and delete teams within their projects.
- Assign or change Team Leads.
- Add existing organization members to their projects.
- Register and manage project services.
- Define service ownership and dependencies.
- View team membership and project activity.

**Dashboard:**
- Assigned projects.
- Teams within each project.
- Team members and Team Leads.
- Registered services.
- Project activity and pending team-related updates.

## 2.4 Team Lead

A Team Lead is a regular team member with additional team management permissions.

**Permissions:**
- View their assigned team.
- View existing team members.
- Receive and manage team membership requests.
- Approve or reject requests.
- Add or remove team members.
- View team-level activity.

**Dashboard:**
- Assigned team information.
- Current team members.
- Pending membership requests.
- Recent team activities.

A Team Lead cannot create or delete projects, manage other teams or independently grant project access.

## 2.5 Developer

A Developer is a regular organization and project member.

**Permissions:**
- View projects they have been assigned to.
- Explore teams within their accessible projects.
- View team members.
- View registered services and their ownership information.
- Request membership in available teams.
- View their membership request status.

**Dashboard:**
- Assigned projects.
- Available teams.
- Current team memberships.
- Registered project services.
- Pending membership requests.

Developers cannot approve membership requests or modify project and team configurations.

---

# 3. Role Assignment and Authentication

InfraMap uses a single authentication system.

### Login Flow

```text
       User opens InfraMap
                |
          Login Page
                |
        Email + Password
                |
       Backend Authentication
                |
        Fetch User Details
                |
       Fetch Role Assignments
                |
       Permission Validation
                |
        Appropriate Dashboard
```

### How roles are assigned

| Role | Assignment Method |
|---|---|
| Platform Admin | Predefined platform administrator account. |
| Organization Head | Invited by Platform Admin during organization creation. |
| Project Lead | Assigned by Organization Head. |
| Team Lead | Assigned by Project Lead. |
| Developer | Default project/team member role without additional privileges. |

Roles are stored contextually rather than relying on one global user role.

For example, a user can be:
- Project Lead in Project A.
- Developer in Project B.
- Team Lead in Team X.

This is handled through organization, project and team membership records.

---

# 4. Main Application Workflows

## Workflow 1: Organization Creation

```text
Platform Admin
      |
Creates Organization
      |
Enters Organization Head Details
      |
Invitation Sent
      |
Organization Head Registers
      |
Organization Becomes Active
```

The Platform Admin handles onboarding but does not get access to the organization's internal engineering workspace.

## Workflow 2: Project Creation

```text
Organization Head
        |
   Creates Project
        |
Selects Organization Member
        |
 Assigns Project Lead
        |
 Project Lead Notified
        |
 Project Workspace Created
```

An organization can contain multiple projects, each with a different Project Lead.

## Workflow 3: Team Creation

```text
Project Lead
      |
Selects Assigned Project
      |
Creates Team
      |
Selects Team Members
      |
Assigns Team Lead
      |
Team Created
```

The Project Lead can create multiple teams inside a project and allocate different Team Leads.

## Workflow 4: Team Membership Request

```text
Developer
    |
Views Available Teams
    |
Requests Team Membership
    |
Socket.IO Notification
    |
Team Lead Receives Request
    |
Approves / Rejects
    |
Backend Validates Permission
    |
MongoDB Updated
    |
Socket.IO Sends Status Update
    |
Developer Notified
```

**Important access rule:** A developer must already have access to the project before requesting membership in one of its teams.

A team membership request does not automatically grant project access.

## Workflow 5: Team Member Management

The Team Lead can:
- Approve or reject pending requests.
- Add eligible project members to the team.
- Remove existing team members.
- View the current team membership.

The Project Lead can also manage teams and their membership as part of project administration.

---

# 5. Database Design

The following collections will form the initial database structure.

## 5.1 Users

Stores authentication and basic user information.

```js
{
  _id,
  name,
  email,
  password,
  avatar,
  createdAt,
  updatedAt
}
```

Passwords are stored as bcrypt hashes.

## 5.2 Organizations

```js
{
  _id,
  name,
  description,
  headId,
  createdAt,
  updatedAt
}
```

## 5.3 OrganizationMemberships

Connects users with organizations and defines their organization-level role.

```js
{
  _id,
  organizationId,
  userId,
  role: "HEAD" | "MEMBER",
  status: "ACTIVE" | "PENDING",
  joinedAt
}
```

## 5.4 Projects

```js
{
  _id,
  organizationId,
  name,
  description,
  projectLeadId,
  status,
  createdAt,
  updatedAt
}
```

## 5.5 ProjectMemberships

Controls which users can access a particular project.

```js
{
  _id,
  projectId,
  userId,
  role: "PROJECT_LEAD" | "MEMBER",
  addedAt
}
```

## 5.6 Teams

```js
{
  _id,
  projectId,
  name,
  description,
  teamLeadId,
  createdAt,
  updatedAt
}
```

## 5.7 TeamMemberships

Stores team membership and team-level responsibilities.

```js
{
  _id,
  teamId,
  userId,
  role: "TEAM_LEAD" | "MEMBER",
  joinedAt
}
```

## 5.8 TeamJoinRequests

Stores requests submitted by developers.

```js
{
  _id,
  teamId,
  userId,
  status: "PENDING" | "APPROVED" | "REJECTED",
  reviewedBy,
  reviewedAt,
  createdAt
}
```

## 5.9 Services

Stores the services registered within projects.

```js
{
  _id,
  projectId,
  name,
  description,
  type,
  repositoryUrl,
  environment,
  ownerTeamId,
  responsibleUserId,
  status,
  createdAt,
  updatedAt
}
```

## 5.10 ServiceDependencies

Stores relationships between registered services.

```js
{
  _id,
  projectId,
  sourceServiceId,
  targetServiceId,
  description,
  createdAt
}
```

## 5.11 ActivityLogs

Maintains a record of important actions performed within the platform.

```js
{
  _id,
  organizationId,
  projectId,
  userId,
  action,
  entityType,
  entityId,
  description,
  createdAt
}
```

---

# 6. API Structure

All REST endpoints will be organized by feature.

### Authentication

```text
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me
```

Registration will be invitation-based for organization members. Public self-registration should not automatically grant organization access.

### Organizations

```text
POST   /api/organizations
GET    /api/organizations/:id
GET    /api/organizations/:id/members
POST   /api/organizations/:id/members
```

### Projects

```text
POST   /api/projects
GET    /api/projects
GET    /api/projects/:id
PUT    /api/projects/:id
DELETE /api/projects/:id
POST   /api/projects/:id/assign-lead
POST   /api/projects/:id/members
```

### Teams

```text
POST   /api/teams
GET    /api/teams
GET    /api/teams/:id
PUT    /api/teams/:id
DELETE /api/teams/:id
POST   /api/teams/:id/assign-lead
GET    /api/teams/:id/members
```

### Team Membership

```text
GET    /api/teams/:id/requests
POST   /api/teams/:id/requests/:requestId/approve
POST   /api/teams/:id/requests/:requestId/reject
DELETE /api/teams/:id/members/:userId
```

Socket.IO will handle real-time request and notification communication. The backend will still validate and persist every membership decision.

### Services

```text
POST   /api/services
GET    /api/services
GET    /api/services/:id
PUT    /api/services/:id
DELETE /api/services/:id
```

### Dependencies

```text
POST   /api/dependencies
GET    /api/projects/:id/dependencies
DELETE /api/dependencies/:id
```

---

# 7. Socket.IO Event Structure

Socket.IO will primarily support team-level real-time communication.

| Event | Direction | Purpose |
|---|---|---|
| `team:join-request` | Developer → Server | Submit a membership request. |
| `team:request-received` | Server → Team Lead | Notify Team Lead about a new request. |
| `team:request-approved` | Server → Developer | Notify developer of approval. |
| `team:request-rejected` | Server → Developer | Notify developer of rejection. |
| `team:member-added` | Server → Team | Broadcast new member addition. |
| `team:member-removed` | Server → Team | Broadcast member removal. |

### Socket Room Structure

```text
project:<projectId>
team:<teamId>
user:<userId>
```

Users can only join rooms for projects and teams they are authorized to access.

The server must validate authentication and permissions before accepting room subscriptions or processing events.

---

# 8. Security and Authorization

InfraMap will implement role-based and resource-based authorization.

Important rules:

1. Users cannot access organizations they do not belong to.
2. Developers can only access projects where they have project membership.
3. Team membership does not automatically grant project access.
4. Project Leads can manage only their assigned projects.
5. Team Leads can manage only their assigned teams.
6. Organization Heads can manage projects and members within their organization.
7. Platform Admins cannot access internal organization data.
8. All protected API operations must be validated on the backend.
9. Socket connections and events must also validate user permissions.
10. A user cannot assign themselves a higher role.

---

# 9. Initial Project Scope

The first version will focus on the following functional modules:

- Authentication and role-based dashboards.
- Organization creation and onboarding.
- Project creation and Project Lead assignment.
- Team creation and Team Lead assignment.
- Project and team membership management.
- Real-time team membership requests and notifications.
- Service registration and ownership.
- Service dependency management.
- Activity history.

### Future Enhancements

These features are outside the initial implementation scope:

- Automatic AWS or Kubernetes resource discovery.
- Cloud account integrations.
- Infrastructure monitoring.
- Advanced dependency impact analysis.
- Automated deployment management.
- Advanced notification preferences.

InfraMap's initial version will manage engineering information entered by authorized users. It will not claim to automatically discover or monitor actual cloud infrastructure.

---

# 10. Expected User Journey

A typical organization will use InfraMap in this sequence:

1. Platform Admin creates an organization.
2. Organization Head joins through an invitation.
3. Organization Head creates projects and assigns Project Leads.
4. Project Leads create teams and assign Team Leads.
5. Organization members are added to the appropriate projects.
6. Developers request membership in teams.
7. Team Leads approve or reject requests.
8. Project Leads register services and define ownership and dependencies.
9. Authorized members explore the project's engineering structure.
10. Important team activities are reflected in real time.

---

# 11. Core Design Principle

InfraMap is built around three main concepts:

**Organization → Project → Team**

Services belong to projects and can be owned by teams. Users gain access through explicit memberships, while additional responsibilities are assigned through contextual roles.

The objective is to provide a centralized, permission-controlled view of an organization's engineering structure without making the application unnecessarily complicated.