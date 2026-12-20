import { ChevronDown, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import BrandMark from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatRole } from '../utils/format.js';

function TopLink({ to, children, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
          isActive
            ? 'bg-slate-900 text-white'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`
      }
    >
      {children}
    </NavLink>
  );
}

function NavDropdown({ label, items }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <span>{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div className="animate-panel-reveal absolute left-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-teal-50 font-medium text-teal-900'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <span className="truncate">{item.label}</span>
              {item.note && (
                <span className="shrink-0 text-[11px] font-medium text-slate-400">
                  {item.note}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, memberships, logout, refresh } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Others can change this user's roles at any time, so check on every page.
  useEffect(() => {
    refresh();
    setMobileOpen(false);
  }, [pathname, refresh]);

  const isAdmin = user.platformRole === 'platform_admin';
  const headed = memberships.organizations.filter(
    ({ role }) => role === 'organization_head'
  );
  const hasProjects = memberships.projects.length > 0;
  const hasTeams = memberships.teams.length > 0;

  return (
    <div className="min-h-screen flex flex-col">
      <div className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
        <header className="mx-auto max-w-7xl rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-2.5 shadow-sm backdrop-blur-md">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <Link
                to="/"
                className="inline-flex items-center gap-2.5 font-bold tracking-tight text-slate-900"
              >
                <BrandMark className="h-7 w-7" />
                <span className="text-base">InfraMap</span>
              </Link>

              <nav
                aria-label="Main"
                className="hidden items-center gap-1 md:flex"
              >
                <TopLink to="/" end>
                  Overview
                </TopLink>

                {isAdmin && (
                  <>
                    <TopLink to="/organizations" end>
                      Organizations
                    </TopLink>
                    <TopLink to="/organizations/new">New organization</TopLink>
                  </>
                )}

                {headed.length === 1 && (
                  <>
                    <TopLink to={`/organizations/${headed[0].id}`} end>
                      {headed[0].name}
                    </TopLink>
                    <TopLink to={`/organizations/${headed[0].id}/projects`}>
                      Projects
                    </TopLink>
                    <TopLink to={`/organizations/${headed[0].id}/members`}>
                      Members
                    </TopLink>
                  </>
                )}

                {headed.length > 1 && (
                  <NavDropdown
                    label="Organizations"
                    items={headed.flatMap(({ id, name }) => [
                      { to: `/organizations/${id}`, label: name, end: true },
                      {
                        to: `/organizations/${id}/projects`,
                        label: `${name} · Projects`,
                      },
                      {
                        to: `/organizations/${id}/members`,
                        label: `${name} · Members`,
                      },
                    ])}
                  />
                )}

                {hasProjects && (
                  <NavDropdown
                    label="My Projects"
                    items={memberships.projects.map(({ id, name, role }) => ({
                      to: `/projects/${id}`,
                      label: name,
                      note: formatRole(role),
                    }))}
                  />
                )}

                {hasTeams && (
                  <NavDropdown
                    label="My Teams"
                    items={memberships.teams.map(({ id, name, role }) => ({
                      to: `/teams/${id}`,
                      label: name,
                      note: formatRole(role),
                    }))}
                  />
                )}

                {hasProjects && (
                  <TopLink to="/join-requests">Join requests</TopLink>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/account"
                className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <Avatar name={user.name} tone="accent" size="sm" />
                <span className="hidden sm:inline">{user.name}</span>
              </Link>
              <button
                type="button"
                className="hidden btn btn-sm md:inline-flex"
                onClick={logout}
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen((current) => !current)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
              >
                {mobileOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {mobileOpen && (
            <nav
              aria-label="Mobile"
              className="animate-panel-reveal mt-3 space-y-3 border-t border-slate-100 pt-3 md:hidden"
            >
              <div className="flex flex-col gap-1">
                <TopLink to="/" end>
                  Overview
                </TopLink>
                {isAdmin && (
                  <>
                    <TopLink to="/organizations" end>
                      Organizations
                    </TopLink>
                    <TopLink to="/organizations/new">New organization</TopLink>
                  </>
                )}
                {headed.map(({ id, name }) => (
                  <div key={id} className="space-y-1 pt-2">
                    <p className="px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      {name}
                    </p>
                    <TopLink to={`/organizations/${id}`} end>
                      Organization
                    </TopLink>
                    <TopLink to={`/organizations/${id}/projects`}>
                      Projects
                    </TopLink>
                    <TopLink to={`/organizations/${id}/members`}>
                      Members and invitations
                    </TopLink>
                  </div>
                ))}
                {hasProjects && (
                  <div className="space-y-1 pt-2">
                    <p className="px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      My projects
                    </p>
                    {memberships.projects.map(({ id, name, role }) => (
                      <TopLink key={id} to={`/projects/${id}`}>
                        {name} · {formatRole(role)}
                      </TopLink>
                    ))}
                  </div>
                )}
                {hasTeams && (
                  <div className="space-y-1 pt-2">
                    <p className="px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">
                      My teams
                    </p>
                    {memberships.teams.map(({ id, name, role }) => (
                      <TopLink key={id} to={`/teams/${id}`}>
                        {name} · {formatRole(role)}
                      </TopLink>
                    ))}
                  </div>
                )}
                {hasProjects && (
                  <TopLink to="/join-requests">My join requests</TopLink>
                )}
              </div>
              <div className="border-t border-slate-100 pt-2">
                <button
                  type="button"
                  className="btn btn-sm w-full"
                  onClick={logout}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </button>
              </div>
            </nav>
          )}
        </header>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
