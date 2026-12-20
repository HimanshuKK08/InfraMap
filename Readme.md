# InfraMap

Imagine a software organization with 25 engineers working across multiple projects and teams. As the organization grows, keeping track of who belongs to which project, which team owns what, who leads each team, and who has access to different parts of the workspace becomes increasingly difficult.

Managing these relationships manually across spreadsheets, chat threads, and disconnected tools quickly becomes error-prone.

**That's where InfraMap comes in.**

InfraMap is an organization-centric engineering workspace built using the MERN stack. It provides a structured platform to manage organizations, projects, engineering teams, and developer memberships through contextual role-based access control and an interactive radial project-team hierarchy.

Developed as part of a Software Developer Intern assignment, InfraMap focuses on simplifying engineering organization, team ownership, membership management, and access control.

---

## Demo Credentials

To explore the application, populate the demo environment by running `npm run seed` from the repository root after configuring MongoDB.

The seed script creates **NovaTech** with 5 projects, 22 teams and 16 members, along with four additional sample organizations: `FinEdge`, `MedCore`, `ByteForge` and `CartFlow`.

All demo accounts share the same password:

`DemoPassword123!`

### Primary Demo Accounts

| Role | Email | Password | What to Explore |
|---|---|---|---|
| **Platform Admin** | `admin@inframap.demo` | `DemoPassword123!` | Platform-level organization directory, organization creation and updates. Cannot access internal projects, teams or members. |
| **NovaTech Organization Head** | `head@novatech.demo` | `DemoPassword123!` | NovaTech overview, projects, teams, members, project creation, Project Lead allocation and invitations. |
| **NovaTech Project Lead** | `lead.project@novatech.demo` | `DemoPassword123!` | Customer Portal as Project Lead and Analytics Platform as Developer, interactive team hierarchy, team management and Team Lead assignments. |

### Additional Role Perspectives

| Role | Email | Password | Context |
|---|---|---|---|
| **Team Lead** | `lead.team@novatech.demo` | `DemoPassword123!` | Leads the Frontend Team in Customer Portal, with 6 members and 2 pending join requests. Also participates as a Developer in Design System. |
| **Developer** | `dev@novatech.demo` | `DemoPassword123!` | Member of Backend API Team and QA Automation in Customer Portal, and Data Pipeline and Telemetry SDK in Analytics Platform. Has a pending join request and can request to join Frontend Team. |

---

## Development Phases

1. **Project Foundation & Database Design:** Monorepo setup (`frontend/` and `backend/`), environment configuration, and Mongoose schemas with unique and partial indexes enforcing hierarchical integrity.
2. **Authentication & Contextual RBAC:** JWT authentication, bcrypt password hashing, login rate limiting, and hierarchical authorization middleware.
3. **Organization, Project & Team APIs:** REST APIs and request validation for organization onboarding, project lifecycle, team management and deactivation workflows.
4. **Membership, Invitations & Join Requests:** Invitation acceptance/rejection, project-to-team membership enforcement, and team join-request submission and review.
5. **Frontend Integration & Role Dashboards:** Protected routes, session management and role-specific interfaces for all five application roles.
6. **Interactive Project-Team Hierarchy:** Floating navigation, a tri-colour design system, and a radial mind-map visualization with the project at the centre and expandable team nodes.
7. **Demo Data & Testing:** Reusable demo data seeding, integration testing, role-based workflow verification and final application refinement.

---

## Tech Stack

| Category | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, React Router DOM 7, JavaScript (ES Modules) |
| **Styling & UI** | Tailwind CSS 4, `@tailwindcss/vite`, `lucide-react` |
| **Backend** | Node.js (>=22), Express 4, Zod 4, CORS, dotenv |
| **Database** | MongoDB (Replica Set), Mongoose 9 |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), bcrypt, `express-rate-limit` |
| **Testing & Development Tools** | Node.js Test Runner, Supertest, `mongodb-memory-server-core`, Nodemon, Concurrently |

---

## Architecture

InfraMap follows a layered client-server architecture that separates presentation, API handling, authentication, authorization, business logic and database persistence.

```mermaid
flowchart TB
    User["User / Browser"]

    subgraph Frontend["Frontend - React + Vite"]
        direction TB
        UI["Pages & Components"]
        Router["React Router & Protected Routes"]
        AuthState["Auth Context & Session State"]
        API["API Client - REST Requests"]
        
        UI --> Router
        Router --> AuthState
        AuthState --> API
    end

    subgraph Backend["Backend - Node.js + Express"]
        direction TB
        Routes["API Routes"]
        Auth["JWT Authentication"]
        Validate["Request Validation"]
        Authorize["Contextual Authorization"]
        Controllers["Controllers"]
        Services["Business Logic & Services"]
        
        Routes --> Auth
        Auth --> Validate
        Validate --> Authorize
        Authorize --> Controllers
        Controllers --> Services
    end

    subgraph Persistence["Data Layer"]
        Models["Mongoose Models"]
        DB[("MongoDB Replica Set")]
        Models --> DB
    end

    User --> UI
    API -->|"HTTP / REST + JWT"| Routes
    Services --> Models
```

### Architecture Components

- **Frontend (`frontend/src/`)**: Handles application routing, authentication state through `AuthContext`, permission-aware UI rendering and API communication through the shared API client.
- **API Layer (`backend/routes/`)**: Exposes REST endpoints for authentication, organizations, projects, teams, memberships, invitations and join requests.
- **Authentication & Authorization (`backend/middleware/`)**: Verifies JWTs, loads the authenticated user, validates incoming requests and resolves permissions from the user's actual organization, project and team memberships.
- **Controllers & Services (`backend/controllers/`, `backend/services/`)**: Controllers handle HTTP requests and responses, while services implement business rules, membership operations and transactional workflows.
- **Models & Database (`backend/models/`)**: Mongoose schemas define entities, relationships, validation rules and database indexes. MongoDB stores application data and supports multi-document transactions.

Frontend permission checks control what actions are presented to the user, while the backend independently enforces authorization for every protected operation.

### Organizational Hierarchy

The core structure of InfraMap follows an organization → project → team hierarchy.

```mermaid
flowchart TB
    Org["Organization"]
    Projects["Projects"]
    Teams["Teams"]
    Members["Team Members"]

    Org --> Projects
    Projects --> Teams
    Teams --> Members

    User["User Account"]

    User -.->|"OrganizationMembership"| Org
    User -.->|"ProjectMembership"| Projects
    User -.->|"TeamMembership"| Teams

    Admin["Platform Admin"]
    Admin -.->|"Platform-wide role"| Org
```

Every non-admin role is associated with a membership record rather than being treated as a single global role.

**Contextual Roles**

A user can have different responsibilities in different contexts. For example:

- A user can be a Project Lead in one project and a Developer in another.
- A user can be a Team Lead in one team and a Developer in another.
- Organization Head permissions apply within their organization.
- Platform Admin is the only platform-wide administrative role.

**Access Hierarchy**

Access is checked across the parent relationships. A user must have the appropriate active organization membership before receiving project membership, and valid project membership before being added to a team.

Deactivating an organization, project or membership prevents access to the corresponding nested resources according to the application's authorization rules.

---

## Roles and Permissions

InfraMap implements five distinct permission levels.

| Role | Scope | Main Permissions |
|---|---|---|
| **Platform Admin** | Platform | Creates, lists, updates and deactivates organizations and manages Organization Head onboarding. Cannot access internal projects, teams or members. |
| **Organization Head** | Organization | Manages organization details and members, creates and manages projects, adds project members, allocates Project Leads and manages organization-level project and team operations. |
| **Project Lead** | Assigned Project | Views and updates assigned projects, creates, updates and deletes teams, assigns Team Leads, manages team membership and reviews team join requests. |
| **Team Lead** | Assigned Team | Views their project and its teams, manages non-lead members of their assigned team and reviews join requests for that team. Cannot independently modify other teams or assign Team Leads. |
| **Developer** | Assigned Project / Team | Explores assigned projects, teams and their members, requests to join other teams within accessible projects and tracks their join-request status. Cannot directly modify teams or memberships. |

Permissions are resolved using database relationships and enforced by the backend rather than relying on role values supplied by the frontend.

---

## Application Workflow

The following diagram illustrates the general application flow, from authentication to role-authorized operations.

```mermaid
flowchart TD
    Start(["Open InfraMap"])
    Auth{"Existing account?"}

    Register["Register Account"]
    Login["Log In"]
    JWT["JWT Authentication"]
    Context["Resolve User & Contextual Memberships"]
    Dashboard["Role-Specific Dashboard"]
    Navigation["Organization / Project / Team Navigation"]
    Permission{"Authorized for operation?"}

    Allowed["Execute Permitted Operation"]
    Denied["Reject Unauthorized Request"]
    End(["Return Updated Data / Response"])

    Start --> Auth
    Auth -->|"No"| Register
    Auth -->|"Yes"| Login
    Register --> Login
    Login --> JWT
    JWT --> Context
    Context --> Dashboard
    Dashboard --> Navigation
    Navigation --> Permission
    Permission -->|"Yes"| Allowed
    Permission -->|"No"| Denied
    Allowed --> End
    Denied --> End
```

### Organization Creation & Onboarding

1. Platform Admin creates an organization and provides the intended Organization Head email.
2. The organization is created with pending status and an invitation is recorded.
3. The intended Head registers or logs in using that email address.
4. The pending invitation appears on their Overview dashboard.
5. Accepting the invitation activates the organization and creates the appropriate Organization Membership.

### Project Management

1. Organization Head creates projects within their organization.
2. Active organization members can be added to a project.
3. A Project Lead is assigned from the eligible project members.
4. Project access is governed by the corresponding Project Membership.

Accepting an organization invitation does not automatically grant project or team membership.

### Team Management

1. Organization Head or Project Lead creates teams within a project, according to their permissions.
2. A Team Lead is assigned from the project's eligible members.
3. Members with valid project membership can be added to teams.
4. Team membership determines access to team-specific responsibilities and operations.

### Team Join Requests

1. A Developer explores other teams within an accessible project.
2. The Developer submits a request to join a team.
3. The relevant Team Lead, Project Lead or Organization Head reviews the request according to their permissions.
4. Team membership is granted only after approval.

---

## Key Features

- **Interactive Project-Centred Hierarchy:** Each project opens with a radial node-map visualization, placing the project at the centre and distributing its teams around it with connecting lines. Selecting a team expands its details, displaying its Team Lead, member roster, pending join requests and role-permitted actions.
- **Multi-Organization Management:** Supports multiple organizations with separate projects, teams and memberships.
- **Contextual Role-Based Access Control:** Permissions are resolved independently across organization, project and team levels.
- **Project & Team Management:** Create and manage projects, organize teams, assign leads and allocate members.
- **Invitation-Based Onboarding:** In-app invitation inbox with acceptance and rejection workflows.
- **Team Join Requests:** Developers can request team membership, while authorized leads can review and approve or reject requests.
- **Role-Specific Dashboards:** Navigation and available operations adapt to the authenticated user's permissions.
- **Demo Data Seeding:** A reusable seed script populates the application with sample organizations, projects, teams, users and membership relationships.

---

## Local Setup

Follow these steps to run InfraMap locally.

### Prerequisites

- **Node.js:** Version `>= 22`
- **npm**
- **MongoDB:** A running replica set, either locally configured or through MongoDB Atlas.

InfraMap uses multi-document MongoDB transactions, so the backend requires a replica-set deployment rather than a standalone MongoDB instance.

**Local MongoDB Replica Set Tip:** Configure `replSetName: "rs0"` in your MongoDB configuration file (`mongod.cfg` / `mongod.conf`), restart MongoDB, and initialize the replica set once using `mongosh`:

```javascript
rs.initiate({
  _id: "rs0",
  members: [{ _id: 0, host: "127.0.0.1:27017" }]
});
```

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd InfraMap
```

Replace `<repository-url>` with the actual GitHub repository URL.

### Step 2: Install Dependencies

From the repository root, install the root, backend and frontend dependencies:

```bash
npm run install:all
```

### Step 3: Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure the required values.

Example configuration:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
TRUST_PROXY=0

MONGODB_URI=mongodb://127.0.0.1:27017/inframap?replicaSet=rs0

# Generate a secure random string of at least 32 characters
JWT_SECRET=replace-with-a-random-secret
JWT_EXPIRES_IN=1h

# Set to true for automatic demo initialization on startup (keep false in production)
DEMO_MODE=false
```

Important environment variables:

| Variable | Purpose |
|---|---|
| `PORT` | Port used by the Express backend. |
| `CLIENT_URL` | Frontend origin allowed by backend CORS configuration. |
| `TRUST_PROXY` | Express proxy configuration. |
| `MONGODB_URI` | MongoDB replica-set connection string. |
| `JWT_SECRET` | Secret used to sign authentication tokens. |
| `JWT_EXPIRES_IN` | JWT expiration duration. |
| `DEMO_MODE` | Automatically initializes demo data on startup when set to `true` (defaults to `false`). |

Generate a secure JWT secret using:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Frontend configuration:** The frontend uses `http://localhost:5000/api` by default. If you need a different API URL, copy `frontend/.env.example` to `frontend/.env` and configure `VITE_API_URL`.

Do not commit your actual `.env` files. Use the provided example files as configuration templates.

### Step 4: Populate the Demo Database

You can populate the demo environment in either of two ways:

- **Option A — Manual seed (default, when `DEMO_MODE=false`):** Run the seed command from the repository root:

  ```bash
  npm run seed
  ```

- **Option B — Automatic initialization on startup:** Set `DEMO_MODE=true` in `backend/.env` before starting the server. Because `DEMO_MODE` defaults to `false`, automatic initialization is disabled unless explicitly enabled.

Both methods create the sample environment using the existing application models and password-hashing mechanism:

- Five organizations.
- NovaTech's projects and teams.
- Demo user accounts for all five roles.
- Organization, project and team memberships.
- Sample invitations and pending team join requests.

Both methods are idempotent and non-destructive, avoiding duplicate records and preserving existing application data when run again.

### Step 5: Start the Application

Start both the backend and frontend together from the repository root:

```bash
npm run dev
```

Alternatively, run them independently:

```bash
npm run dev:backend
npm run dev:frontend
```

The default local addresses are:

| Service | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:5000` |
| Backend Health Check | `http://localhost:5000/api/health` |

### Step 6: Log In and Explore

Open `http://localhost:5173` in your browser.

A suggested exploration path:

1. **Platform Admin:** Log in with `admin@inframap.demo` to explore the organization directory and platform-level organization management.
2. **Organization Head:** Log in with `head@novatech.demo` to explore NovaTech, its projects, teams, members and organization controls.
3. **Project Lead:** Log in with `lead.project@novatech.demo`, open Customer Portal and explore the interactive radial project-team hierarchy and team management.
4. **Team Lead:** Log in with `lead.team@novatech.demo` to explore team membership and pending join requests.
5. **Developer:** Log in with `dev@novatech.demo` to explore team visibility and the join-request workflow.

Use the common demo password documented in the Demo Credentials section above.

---

## Testing

The backend test suite uses Node.js's built-in test runner and Supertest, with MongoDB Memory Server for isolated database testing.

Run the backend tests from the repository root:

```bash
npm run test:backend
```

To verify the frontend production build:

```bash
npm run build:frontend
```

These checks cover the application's backend workflows and frontend build integrity.
