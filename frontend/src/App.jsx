import { Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout.jsx';
import AccountPage from './pages/AccountPage.jsx';
import CreateOrganizationPage from './pages/CreateOrganizationPage.jsx';
import JoinRequestsPage from './pages/JoinRequestsPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import OrganizationMembersPage from './pages/OrganizationMembersPage.jsx';
import OrganizationPage from './pages/OrganizationPage.jsx';
import OrganizationProjectsPage from './pages/OrganizationProjectsPage.jsx';
import OrganizationsPage from './pages/OrganizationsPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import ProjectPage from './pages/ProjectPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import TeamPage from './pages/TeamPage.jsx';
import {
  RequireAuth,
  RequirePlatformAdmin,
  SessionGate,
} from './routes/guards.jsx';

export default function App() {
  return (
    <SessionGate>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="join-requests" element={<JoinRequestsPage />} />

            <Route element={<RequirePlatformAdmin />}>
              <Route path="organizations" element={<OrganizationsPage />} />
              <Route
                path="organizations/new"
                element={<CreateOrganizationPage />}
              />
            </Route>
            <Route path="organizations/:organizationId">
              <Route index element={<OrganizationPage />} />
              <Route path="projects" element={<OrganizationProjectsPage />} />
              <Route path="members" element={<OrganizationMembersPage />} />
            </Route>

            <Route path="projects/:projectId" element={<ProjectPage />} />
            <Route path="teams/:teamId" element={<TeamPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </SessionGate>
  );
}
