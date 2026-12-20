import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRole } from '../utils/format.js';

function NavItem({ to, children, note, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `block rounded px-2 py-1.5 text-sm break-words hover:bg-slate-100 ${
          isActive ? 'bg-slate-200 font-medium' : ''
        }`
      }
    >
      {children}
      {note && <span className="block text-xs text-slate-500">{note}</span>}
    </NavLink>
  );
}

function NavGroup({ title, children }) {
  return (
    <div>
      <h2 className="px-2 pb-1 text-xs font-semibold text-slate-500">
        {title}
      </h2>
      {children}
    </div>
  );
}

// Built from the user's memberships, so each link shows the role they hold
// there. Nothing depends on a single role for the whole account.
function Navigation() {
  const { user, memberships } = useAuth();
  const headed = memberships.organizations.filter(
    ({ role }) => role === 'organization_head'
  );

  return (
    <nav aria-label="Main" className="space-y-5">
      <NavItem to="/" end>
        Overview
      </NavItem>
      {user.platformRole === 'platform_admin' && (
        <NavGroup title="Platform">
          <NavItem to="/organizations" end>
            Organizations
          </NavItem>
          <NavItem to="/organizations/new">Create organization</NavItem>
        </NavGroup>
      )}
      {headed.map(({ id, name }) => (
        <NavGroup key={id} title={name}>
          <NavItem to={`/organizations/${id}`} end>
            Organization
          </NavItem>
          <NavItem to={`/organizations/${id}/projects`}>Projects</NavItem>
          <NavItem to={`/organizations/${id}/members`}>
            Members and invitations
          </NavItem>
        </NavGroup>
      ))}
      {memberships.projects.length > 0 && (
        <NavGroup title="My projects">
          {memberships.projects.map(({ id, name, role }) => (
            <NavItem key={id} to={`/projects/${id}`} note={formatRole(role)}>
              {name}
            </NavItem>
          ))}
        </NavGroup>
      )}
      {memberships.teams.length > 0 && (
        <NavGroup title="My teams">
          {memberships.teams.map(({ id, name, role }) => (
            <NavItem key={id} to={`/teams/${id}`} note={formatRole(role)}>
              {name}
            </NavItem>
          ))}
        </NavGroup>
      )}
      {memberships.projects.length > 0 && (
        <NavItem to="/join-requests">My join requests</NavItem>
      )}
    </nav>
  );
}

export default function AppLayout() {
  const { user, logout, refresh } = useAuth();
  const { pathname } = useLocation();

  // Others can change this user's roles at any time, so check on every page.
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="font-semibold">
          InfraMap
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <Link to="/account" className="link">
            {user.name}
          </Link>
          <button type="button" className="btn" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <div className="md:flex">
        <aside className="border-b border-slate-200 bg-white p-4 md:min-h-screen md:w-60 md:shrink-0 md:border-r md:border-b-0">
          <Navigation />
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
