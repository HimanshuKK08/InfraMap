# InfraMap

Imagine a software organization with 25 engineers working across multiple projects and teams. As the organization grows, keeping track of who belongs to which project, which team owns what, who leads each team, and who has access to different parts of the workspace becomes increasingly difficult.

Managing these relationships manually across spreadsheets, chat threads, and disconnected tools quickly becomes error-prone.

**That's where InfraMap comes in.**

InfraMap is an organization-centric engineering workspace built on the MERN stack (developed as part of a Software Developer Intern assignment). It provides a structured platform to manage organizations, projects, engineering teams, and developer memberships through contextual role-based access control and an interactive radial project-team hierarchy.

---

## Demo Credentials

When started with `DEMO_MODE=true` (or seeded via `npm run seed`), InfraMap initializes **NovaTech** (5 projects, 22 teams, 16 members) along with four additional sample organizations (`FinEdge`, `MedCore`, `ByteForge`, `CartFlow`) so you can explore the workspace immediately without manual setup.

All demo accounts share the same password: `DemoPassword123!`

### Primary Demo Accounts

| Role | Email | Password | What to Explore |
|---|---|---|---|
| **Platform Admin** | `admin@inframap.demo` | `DemoPassword123!` | Platform-level organization directory (`5` organizations), onboarding status, and organization creation/updates without access to internal projects or members. |
| **NovaTech Organization Head** | `head@novatech.demo` | `DemoPassword123!` | Full NovaTech overview (`5` projects, `22` teams, `16` members), project creation, Project Lead allocation, member management, and invitations. |
| **NovaTech Project Lead** | `lead.project@novatech.demo` | `DemoPassword123!` | Assigned projects (`Customer Portal` as Project Lead with `5` teams; `Analytics Platform` as Developer), interactive radial team flowchart, team management, and Team Lead assignments. |

### Additional Role Perspectives

| Role | Email | Password | Context |
|---|---|---|---|
| **Team Lead** | `lead.team@novatech.demo` | `DemoPassword123!` | Leads `NovaTech -> Customer Portal -> Frontend Team` (`6` members and `2` pending join requests to review) and participates as Developer in `Design System`. |
| **Developer** | `dev@novatech.demo` | `DemoPassword123!` | Member of `Backend API Team` and `QA Automation` in `Customer Portal`, plus `Data Pipeline` and `Telemetry SDK` in `Analytics Platform`; has `1` pending join request and can request to join `Frontend Team`. |

---

## Development Phases

1. **Project Foundation & Database Design**: Monorepo workspace setup (`frontend/` and `backend/`), environment validation, and Mongoose schemas with unique and partial indexes enforcing hierarchical integrity.
2. **Authentication & Contextual RBAC**: Stateless JWT authentication, bcrypt password hashing, login rate limiting, and hierarchical access-check middleware (`authenticate` and `authorize`).
3. **Organization, Project & Team APIs**: Transactional REST services and Zod request validation for organization onboarding, project lifecycle, team management, and soft-deactivation cascades.
4. **Membership, Invitations & Join Requests**: Email-addressed invitation acceptance/rejection, project-to-team eligibility enforcement, and team join-request submission and review workflows.
5. **Frontend Integration & Role Dashboards**: React Router protected routes, `AuthContext` session synchronization, and role-specific views across Platform Admin, Organization Head, Project Lead, Team Lead, and Developer.
6. **Interactive Project-Team Hierarchy**: Floating header layout, tri-colour design system, and a radial mind-map flowchart placing the active project at the center with expandable team nodes.
7. **Demo Initialization & Automated Testing**: Idempotent, lock-protected automatic demo initialization (`DEMO_MODE=true`), manual seed CLI, and integration tests covering all roles and edge cases.

---

## Tech Stack

| Category | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, React Router DOM 7, JavaScript (ES Modules) |
| **Styling & UI** | Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react` |
| **Backend** | Node.js (`>=22`), Express 4, Zod 4, `cors`, `dotenv` |
| **Database** | MongoDB (Replica Set for multi-document transactions), Mongoose 9 |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `express-rate-limit` |
| **Testing & Dev Tooling** | Node.js test runner (`node --test`), `supertest`, `mongodb-memory-server-core`, `nodemon`, `concurrently` |

---

## Architecture

InfraMap separates presentation, request validation, authorization, business rules, and persistence across distinct layers.

```mermaid
flowchart LR
    Browser["User / Browser"] --> Frontend["React + Vite Frontend"]
    Frontend -->|"REST API + JWT"| Middleware

    subgraph Backend["Node.js + Express Backend"]
        direction LR
        Middleware["Auth, Validation & Access Middleware"] --> Services["Controllers & Business Services"]
        Services --> Models["Mongoose Models"]
    end

    Models -->|"Transactions & Queries"| MongoDB[("MongoDB Replica Set")]
```

- **Frontend (`frontend/src/`)**: Handles client routing, session state (`AuthContext`), permission-aware UI rendering (`utils/permissions.js`), and API communication (`services/client.js`). Frontend checks control visibility only; the backend enforces all permissions.
- **Middleware (`backend/middleware/`)**: Verifies the JWT and loads the active user on every request (`authenticate`), validates request payloads and URL parameters with Zod (`validate`), rate-limits failed logins, and resolves contextual hierarchy access (`authorize`).
- **Controllers & Services (`backend/controllers/`, `backend/services/`)**: Controllers translate HTTP requests/responses while services implement transactional business logic, access cascading, and membership rules.
- **Models & Database (`backend/models/`)**: Mongoose schemas enforce field constraints, bcrypt password hashing, and partial unique indexes (such as one active lead per organization, project, or team).

### Organizational Hierarchy

Every non-admin role is stored on a membership collection rather than on the user document, making permissions contextual to each resource:

```mermaid
flowchart TD
    Org["Organization"] -->|"contains"| Proj["Projects"]
    Proj -->|"contains"| Team["Teams"]
    Team -->|"includes"| Members["Team Members"]

    User["User"] -.->|"OrganizationMembership: Head or Member"| Org
    User -.->|"ProjectMembership: Project Lead or Developer"| Proj
    User -.->|"TeamMembership: Team Lead or Developer"| Team
```

- **Contextual Roles**: A single user can be a **Project Lead** in one project and a **Developer** in another, or a **Team Lead** in one team and a **Developer** in a sibling team.
- **Platform Admin**: Stored on `User.platformRole` (`platform_admin`). It operates strictly at the platform level for organization onboarding and has no access to internal projects, teams, or members.
- **Cascading Access**: Access checks verify every parent level. Deactivating an organization, project, or membership immediately revokes access to all nested resources below it.

---

## Roles and Permissions

| Role | Scope | Main Permissions |
|---|---|---|
| **Platform Admin** | Platform | Create, list, view, update (`name`, `description`), and deactivate organizations; reissue pending Head invitations. Cannot view internal projects, teams, or members. |
| **Organization Head** | Organization | View/update their organization, invite and remove organization members, create/delete/update projects, add/remove project members, assign Project Leads, and manage teams and join requests inside their organization. |
| **Project Lead** | Assigned Project | View and update assigned projects, create/update/delete teams within those projects, assign Team Leads, add/remove team members, and approve/reject team join requests. |
| **Team Lead** | Assigned Team | View their project and all sibling teams within it, add or remove non-lead members in their assigned team, and approve/reject join requests for their assigned team. Cannot modify other teams or assign Team Leads. |
| **Developer** | Assigned Project / Team | View assigned projects, explore all teams and members within those projects, submit join requests for teams they are not in, and track their own join-request statuses. Cannot modify teams or memberships. |

---

## Application Workflow

```mermaid
flowchart LR
    Auth["Register or Log In"] --> JWT["JWT Authentication"]
    JWT --> Context["Role & Context Resolution"]
    Context --> Dash["Role-Specific Dashboard"]
    Dash --> Nav["Organization, Project & Team Navigation"]
    Nav --> Ops["Permission-Checked Operations"]
```

- **Organization Creation & Onboarding**: A Platform Admin creates an organization with a target `headEmail` (status starts as `pending` with an `organization_head` invitation). When the Head registers or logs in with that email, the invitation appears on their Overview dashboard; accepting it activates the organization and grants `organization_head` membership.
- **Project Management**: An Organization Head creates projects, adds active organization members to a project, and assigns a Project Lead from those project members. Accepting an organization invitation does not automatically grant project or team membership.
- **Team Management**: An Organization Head or Project Lead creates teams inside a project, assigns a Team Lead from active project members, and manages team membership.
- **Team Join Requests**: Developers who belong to a project can explore sibling teams in that project and submit a join request. The team's Team Lead, the Project Lead, or the Organization Head reviews the request; membership is granted only upon approval.

---

## Key Features

- **Interactive Project-Centred Hierarchy**: Opening any project presents a radial node-map flowchart with the project centered and its teams distributed around it with connecting lines. Selecting a team expands an anchored detail panel directly from that node showing its Team Lead, member roster with initials avatars, pending join requests, and role-permitted actions. On smaller screens, the layout adapts into an expandable tree.
- **Multi-Organization Isolation**: Strict boundary enforcement ensures Platform Admins cannot inspect internal org data and members only see resources within their active organizations and projects.
- **Contextual RBAC Across Levels**: Dynamic navigation, UI controls, and backend middleware reflect a user's exact role in each organization, project, and team.
- **Invitation & Join-Request Workflows**: In-app invitation inbox on the Overview dashboard and inline join-request review inside both the radial flowchart and dedicated team views.
- **Automatic Demo Initialization**: Optional `DEMO_MODE=true` startup initialization populates NovaTech and sample organizations idempotently with a MongoDB lease lock to prevent concurrent startup races.

---

## Local Setup

### Prerequisites

- **Node.js** `>= 22` and **npm**
- **MongoDB** running as a **replica set** (local installation configured with `replSetName`, or a MongoDB Atlas cluster). InfraMap uses multi-document transactions, so the backend refuses to start against a standalone MongoDB instance.

> **Local MongoDB Replica Set Tip:** Add `replication: { replSetName: "rs0" }` to `mongod.cfg` / `mongod.conf`, restart MongoDB, and run `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })` once in `mongosh`.

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd "Frigga Cloud"
```

### Step 2: Install Dependencies

Install root, backend, and frontend dependencies:

```bash
npm run install:all
```

### Step 3: Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and update the values:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
TRUST_PROXY=0

MONGODB_URI=mongodb://127.0.0.1:27017/inframap?replicaSet=rs0

# Generate with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=replace-with-a-random-string-of-at-least-32-characters
JWT_EXPIRES_IN=1h

# Enable automatic demo data initialization on startup (keep false in production)
DEMO_MODE=true
```

- `MONGODB_URI`: Connection string to your MongoDB replica set or Atlas cluster.
- `JWT_SECRET`: Required signing secret (minimum 32 characters).
- `CLIENT_URL`: Exact frontend origin allowed by CORS (`http://localhost:5173` in development).
- `DEMO_MODE`: Set to `true` for automatic demo initialization; keep `false` (or unset) in production.
- **Frontend**: Uses `http://localhost:5000/api` by default. Copy `frontend/.env.example` to `frontend/.env` only if you need to change `VITE_API_URL`.

### Step 4: Start the Application

Start both the backend and frontend together from the repository root:

```bash
npm run dev
```

Or run them independently:

```bash
npm run dev:backend    # http://localhost:5000 (health check: GET /api/health)
npm run dev:frontend   # http://localhost:5173
```

### Step 5: Demo Initialization

When `DEMO_MODE=true` is set in `backend/.env`:

1. The backend connects to MongoDB and checks whether the demo environment already exists.
2. On a fresh database, it acquires a MongoDB lease lock (`system_locks`) to prevent concurrent startup collisions and automatically seeds NovaTech, the four additional organizations, the Platform Admin, and all demo accounts.
3. On subsequent restarts, initialization is skipped without modifying existing records or passwords.

You can also run the seed script manually at any time from the repository root:

```bash
npm run seed
```

Both automatic startup initialization and `npm run seed` are idempotent and non-destructive—they never drop collections, delete existing users, or overwrite reviewer changes.

### Step 6: Log In and Explore

1. Open `http://localhost:5173` in your browser.
2. Log in as **Platform Admin** (`admin@inframap.demo` / `DemoPassword123!`) to inspect the five organizations at the platform level.
3. Log in as **NovaTech Organization Head** (`head@novatech.demo` / `DemoPassword123!`) to explore NovaTech's projects, members, and organization controls.
4. Log in as **Project Lead** (`lead.project@novatech.demo` / `DemoPassword123!`) and open **Customer Portal** to interact with the radial project-team flowchart and manage teams.
5. Optionally test **Team Lead** (`lead.team@novatech.demo`) and **Developer** (`dev@novatech.demo`) to review or submit team join requests.
