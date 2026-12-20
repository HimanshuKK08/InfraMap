# InfraMap

InfraMap is an organization-centric engineering workspace built using the MERN stack. It helps organizations manage projects, engineering teams, team ownership and developer memberships through contextual role-based access control.

Imagine a software organization with 25 engineers working across multiple projects and teams. As the organization grows, keeping track of who belongs to which project, which team owns what, who leads each team and who has access to different parts of the workspace becomes increasingly difficult. Managing these relationships manually across spreadsheets and disconnected tools can quickly become error-prone.

InfraMap addresses this by providing a structured workspace with an interactive, radial project-team hierarchy and role-specific management capabilities.

Developed as part of a Software Developer Intern assessment, the project focuses on organization management, team coordination, membership workflows and access control.

---

## Demo Credentials

Populate the demo environment by following the setup instructions and running `npm run seed` from the repository root.

The seed script creates five sample organizations. NovaTech contains 5 projects, 22 teams and 16 members. The other organizations are FinEdge, MedCore, ByteForge and CartFlow.

**All demo accounts use the password:**

`DemoPassword123!`

| Role | Email | What to Explore |
|---|---|---|
| Platform Admin | `admin@inframap.demo` | Platform-level organization directory, organization creation and updates. |
| Organization Head | `head@novatech.demo` | NovaTech overview, projects, teams, members, project creation and lead allocation. |
| Project Lead | `lead.project@novatech.demo` | Customer Portal project, interactive team hierarchy, team management and Team Lead assignments. |
| Team Lead | `lead.team@novatech.demo` | Assigned team, member management and pending join requests. |
| Developer | `dev@novatech.demo` | Project and team visibility, membership and team join-request workflow. |

---

## Features and Functionality

- **Multi-Organization Management:** Manage multiple organizations with separate projects, teams and memberships.
- **Contextual Role-Based Access Control:** Permissions are resolved independently across organization, project and team levels.
- **Project and Team Management:** Create and manage projects, organize teams, assign leads and manage team memberships.
- **Interactive Project-Centred Hierarchy:** Each project has a radial node-map visualization, placing the project at the centre and its teams around it. Selecting a team reveals its details, Team Lead, member roster, pending join requests and permitted actions.
- **Invitation-Based Onboarding:** In-app invitation workflows support acceptance and rejection.
- **Team Join Requests:** Developers can request to join other teams within accessible projects. Authorized leads can review, approve or reject requests.
- **Role-Specific Dashboards:** Navigation and available operations adapt to the authenticated user's permissions.
- **Contextual Memberships:** A user can have different responsibilities in different projects or teams.
- **Backend-Enforced Authorization:** Protected operations are independently validated by the backend rather than relying on frontend role checks.
- **Demo Data Seeding:** A reusable seed script creates sample organizations, projects, teams, accounts and membership relationships.

---

## Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React 19, Vite 6, React Router DOM 7, JavaScript (ES Modules) |
| Styling and UI | Tailwind CSS 4, `@tailwindcss/vite`, `lucide-react` |
| Backend | Node.js (>=22), Express 4, Zod 4, CORS, dotenv |
| Database | MongoDB Replica Set, Mongoose 9 |
| Authentication and Security | JSON Web Tokens (`jsonwebtoken`), bcrypt, `express-rate-limit` |
| Testing and Development | Node.js Test Runner, Supertest, `mongodb-memory-server-core`, Nodemon, Concurrently |

---

## Application Architecture

InfraMap follows a layered client-server architecture. The frontend handles presentation, routing and API communication. The backend handles authentication, request validation, contextual authorization and business logic. MongoDB stores application data through Mongoose models.

```mermaid
flowchart TB
    User["User / Browser"]

    subgraph Frontend["Frontend - React + Vite"]
        UI["Pages and Components"]
        Router["React Router and Protected Routes"]
        AuthState["Auth Context and Session State"]
        API["Shared API Client"]

        UI --> Router
        Router --> AuthState
        AuthState --> API
    end

    subgraph Backend["Backend - Node.js + Express"]
        Routes["API Routes"]
        Auth["JWT Authentication"]
        Validate["Request Validation"]
        Authorize["Contextual Authorization"]
        Controllers["Controllers"]
        Services["Business Logic and Services"]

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

- **Frontend (`frontend/src/`):** Handles application routing, authentication state through `AuthContext`, permission-aware UI rendering and API communication through the shared API client.
- **API Layer (`backend/routes/`):** Exposes REST endpoints for authentication, organizations, projects, teams, memberships, invitations and join requests.
- **Authentication and Authorization (`backend/middleware/`):** Verifies JWTs, loads the authenticated user, validates incoming requests and resolves permissions from actual organization, project and team memberships.
- **Controllers and Services (`backend/controllers/`, `backend/services/`):** Controllers handle HTTP requests and responses, while services implement business rules, membership operations and transactional workflows.
- **Models and Database (`backend/models/`):** Mongoose schemas define entities, relationships, validation rules and database indexes. MongoDB stores application data and supports multi-document transactions.

Frontend permission checks control which actions are presented to users, while the backend independently enforces authorization for protected operations.

### Organizational Hierarchy

The core structure follows an Organization → Projects → Teams → Team Members hierarchy.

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

A user can have different responsibilities in different contexts. For example, a user can be a Project Lead in one project and a Developer in another, or a Team Lead in one team and a Developer in another.

Access is checked across parent relationships. Active organization membership is required before project membership, and valid project membership is required before team membership.

### Roles and Permissions

| Role | Scope | Main Permissions |
|---|---|---|
| **Platform Admin** | Platform | Creates, lists, updates and deactivates organizations and manages Organization Head onboarding. Cannot access internal projects, teams or members. |
| **Organization Head** | Organization | Manages organization details and members, creates and manages projects, adds project members, allocates Project Leads and manages organization-level operations. |
| **Project Lead** | Assigned Project | Views and updates assigned projects, creates, updates and deletes teams, assigns Team Leads, manages team membership and reviews team join requests. |
| **Team Lead** | Assigned Team | Manages non-lead members of their assigned team and reviews its join requests. Cannot modify other teams or assign Team Leads. |
| **Developer** | Assigned Project / Team | Explores accessible projects, teams and members, requests to join other teams within accessible projects and tracks join-request status. Cannot directly modify teams or memberships. |

Permissions are resolved using database relationships and enforced by the backend rather than relying on role values supplied by the frontend.

---

## Application Workflow

```mermaid
flowchart TD
    Start(["Open InfraMap"])
    Auth{"Existing account?"}

    Register["Register Account"]
    Login["Log In"]
    JWT["JWT Authentication"]
    Context["Resolve User and Contextual Memberships"]
    Dashboard["Role-Specific Dashboard"]
    Navigation["Organization / Project / Team Navigation"]
    Permission{"Authorized for operation?"}

    Allowed["Execute Permitted Operation"]
    Denied["Reject Unauthorized Request"]
    End(["Return Response"])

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

### Organization Creation and Onboarding

1. Platform Admin creates an organization and provides the intended Organization Head email.
2. The organization is created with pending status and an invitation is recorded.
3. The intended Head registers or logs in using that email address.
4. The pending invitation appears on their Overview dashboard.
5. Accepting the invitation activates the organization and creates the appropriate Organization Membership.

### Project Management

1. Organization Head creates projects within their organization.
2. Active organization members can be added to a project.
3. A Project Lead is assigned from eligible project members.
4. Project access is governed by the corresponding Project Membership.

Accepting an organization invitation does not automatically grant project or team membership.

### Team Management

1. Organization Head or Project Lead creates teams within a project, according to their permissions.
2. A Team Lead is assigned from eligible project members.
3. Members with valid project membership can be added to teams.
4. Team membership determines access to team-specific responsibilities and operations.

### Team Join Requests

1. A Developer explores other teams within an accessible project.
2. The Developer submits a request to join a team.
3. The relevant Team Lead, Project Lead or Organization Head reviews the request according to their permissions.
4. Team membership is granted only after approval.

---

## Screenshots and Demonstration

The repository includes screenshots of the application interface and a recorded demonstration of its main workflows.

- **Screenshots:** https://drive.google.com/drive/folders/1QDKBZNeB0yG_O0N98Mf_gUrsFiW3DvTC?usp=sharing

- **Demo Video:** https://drive.google.com/file/d/1RKUMQIWIRjagyMdwpoAm0hpqlvR1_tLF/view?usp=sharing

The demonstration covers the application's role-specific interfaces, project and team navigation, interactive hierarchy and membership workflows.

---

## AI Development Experience – Code0

Code0 was used as an AI-assisted development review and verification tool during the project. It helped inspect implementation decisions, identify potential issues and review whether completed work aligned with the intended requirements.

Code0 was not treated as an autonomous developer. Its findings were reviewed against the actual codebase, and relevant changes were implemented and verified separately.

### Specific Tasks Where Code0 Was Used

1. **Project Structure and Initial Setup Review:** Used Code0 to review the initial repository structure, frontend and backend organization, configuration and development setup. This helped identify setup gaps and areas that needed attention before continuing development.

2. **Authentication and Role-Based Access Review:** Used Code0 to inspect authentication and authorization implementation, particularly how permissions were resolved across organization, project and team contexts. Its feedback helped guide further checks of role boundaries and access restrictions.

3. **API and Membership Workflow Review:** Used Code0 to review backend operations and membership-related workflows, including the relationships between organizations, projects, teams and their members. This helped identify areas where validation and authorization needed careful verification.

4. **Invitation and Email Workflow Review:** Used Code0 to examine invitation handling and edge cases in the email invitation workflow. During review, it highlighted potential problems involving concurrent member re-invitations and the possibility of an invitation email being sent before a subsequent database transaction failure.

5. **Final Implementation and Documentation Review:** Used Code0 to review the project for potential remaining issues and assess the completeness of the repository documentation, setup instructions and final implementation.

Code0's feedback was treated as review input rather than automatically accepted changes. The implementation was checked independently, and the final decisions were made based on the project requirements and observed application behaviour.

---

## Local Setup and Installation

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
git clone https://github.com/HimanshuKK08/InfraMap.git
cd InfraMap
```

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

# Set to true for automatic demo initialization on startup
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
| `DEMO_MODE` | Automatically initializes demo data on startup when set to `true`. Defaults to `false`. |

Generate a secure JWT secret using:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Frontend configuration:** The frontend uses `http://localhost:5000/api` by default. If you need a different API URL, copy `frontend/.env.example` to `frontend/.env` and configure `VITE_API_URL`.

Do not commit your actual `.env` files. Use the provided example files as configuration templates.

### Step 4: Populate the Demo Database

You can populate the demo environment in either of two ways:

**Option A — Manual seed (default):**

With `DEMO_MODE=false`, run the following command from the repository root:

```bash
npm run seed
```

**Option B — Automatic initialization on startup:**

Set `DEMO_MODE=true` in `backend/.env` before starting the server. Automatic initialization is disabled by default.

Both methods populate the sample environment with:

- Five organizations.
- NovaTech's projects and teams.
- Demo user accounts for all five roles.
- Organization, project and team memberships.
- Sample invitations and pending team join requests.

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

Default local addresses:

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

Use the common demo password documented in the Demo Credentials section.

---

## Testing

The backend test suite uses Node.js's built-in test runner and Supertest, with MongoDB Memory Server for isolated database testing.

Run backend tests from the repository root:

```bash
npm run test:backend
```

To verify the frontend production build:

```bash
npm run build:frontend
```

These checks cover backend workflows and frontend build integrity.