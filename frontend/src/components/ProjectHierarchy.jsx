import {
  ArrowUpRight,
  ExternalLink,
  FolderGit2,
  Layers,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import useLoad from '../hooks/useLoad.js';
import { createTeam } from '../services/projects.js';
import {
  addTeamMember,
  approveJoinRequest,
  assignTeamLead,
  deleteTeam,
  listOwnJoinRequests,
  listTeamJoinRequests,
  rejectJoinRequest,
  removeTeamMember,
  requestToJoin,
  updateTeam,
} from '../services/teams.js';
import { TEAM_FIELDS, userField } from '../utils/fields.js';
import { formatDateTime } from '../utils/format.js';
import { getTeamPermissions } from '../utils/permissions.js';
import ActionButton from './ActionButton.jsx';
import Avatar from './Avatar.jsx';
import Expandable from './Expandable.jsx';
import { Empty, ErrorMessage, Loading, RoleBadge } from './Feedback.jsx';
import Form from './Form.jsx';

function RequestToJoinControl({ teamId, onChanged }) {
  const { data, error, reload } = useLoad(listOwnJoinRequests);
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) {
    return <span className="text-xs text-slate-400">Checking request…</span>;
  }

  const isPending = data.some(
    ({ team, status }) => team?.id === teamId && status === 'pending'
  );
  if (isPending) {
    return (
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Request pending
        </span>
        <Link to="/join-requests" className="text-xs link">
          View
        </Link>
      </div>
    );
  }

  return (
    <ActionButton
      label="Request to join"
      accent
      small
      onAction={async () => {
        await requestToJoin(teamId);
        reload();
        onChanged('Join request sent');
      }}
    />
  );
}

function InlineJoinRequests({ teamId, onChanged }) {
  const { data, error, reload } = useLoad(
    () => listTeamJoinRequests(teamId),
    teamId
  );
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading requests…" />;
  if (data.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-slate-100 pt-3">
      <p className="text-[11px] font-semibold tracking-wide text-amber-700 uppercase">
        Pending join requests ({data.length})
      </p>
      <div className="space-y-1.5">
        {data.map(({ id, user, createdAt }) => (
          <div
            key={id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-amber-50/50 px-2.5 py-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Avatar name={user?.name} size="xs" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-900">
                  {user?.name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {formatDateTime(createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <ActionButton
                label="Approve"
                accent
                small
                onAction={async () => {
                  await approveJoinRequest(id);
                  reload();
                  onChanged(`${user?.name} joined the team`);
                }}
              />
              <ActionButton
                label="Reject"
                danger
                small
                confirm={`${user?.name} will not join the team, but can ask again.`}
                onAction={async () => {
                  await rejectJoinRequest(id);
                  reload();
                  onChanged('Join request rejected');
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamExtensionContent({
  project,
  team,
  memberships,
  onChanged,
  onDeleted,
  onClose,
}) {
  const teamPermissions = getTeamPermissions(memberships, {
    ...team,
    project: { id: project.id, organization: project.organization },
  });

  const memberIds = new Set(team.members.map(({ id }) => id));
  const addableMembers = project.members.filter(({ id }) => !memberIds.has(id));
  const leadCandidates = project.members.filter(
    ({ id }) => id !== team.lead?.id
  );

  return (
    <div className="space-y-3.5 text-left">
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="text-sm font-bold text-slate-900">{team.name}</h4>
            {team.yourRole && <RoleBadge role={team.yourRole} />}
          </div>
          {team.description && (
            <p className="text-xs leading-relaxed text-slate-600">
              {team.description}
            </p>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse team details"
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Team Lead */}
      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          Team Lead
        </span>
        {team.lead ? (
          <div className="flex items-center gap-1.5 min-w-0">
            <Avatar name={team.lead.name} tone="primary" size="xs" />
            <span className="truncate text-xs font-semibold text-slate-900">
              {team.lead.name}
            </span>
          </div>
        ) : (
          <span className="text-xs text-amber-700">Not assigned</span>
        )}
      </div>

      {/* Members */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          Members ({team.members.length})
        </p>
        {team.members.length > 0 ? (
          <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
            {team.members.map((member) => {
              const isLead = member.role === 'team_lead';
              return (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      name={member.name}
                      tone={isLead ? 'primary' : 'neutral'}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-slate-900">
                        {member.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {isLead ? 'Team Lead' : 'Developer'}
                      </p>
                    </div>
                  </div>
                  {teamPermissions.canManageMembers && !isLead && (
                    <ActionButton
                      label="Remove"
                      danger
                      small
                      confirm={`${member.name} leaves ${team.name} but stays in the project.`}
                      onAction={async () => {
                        await removeTeamMember(team.id, member.id);
                        onChanged(`${member.name} removed from ${team.name}`);
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No members yet.</Empty>
        )}
      </div>

      {/* Permitted Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
        {teamPermissions.canRequestToJoin && (
          <RequestToJoinControl teamId={team.id} onChanged={onChanged} />
        )}
        <Link to={`/teams/${team.id}`} className="btn btn-sm">
          Full team view
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        {teamPermissions.canEdit && (
          <ActionButton
            label="Delete"
            danger
            small
            confirm={`${team.name} becomes inactive and its pending join requests are rejected.`}
            onAction={async () => {
              await deleteTeam(team.id);
              onDeleted(team.id, `Team ${team.name} deleted`);
            }}
          />
        )}
      </div>

      {teamPermissions.canManageMembers && (
        <InlineJoinRequests teamId={team.id} onChanged={onChanged} />
      )}

      {teamPermissions.canManageMembers && (
        <Expandable label="Add member">
          {addableMembers.length > 0 ? (
            <Form
              key={`add-${team.id}-${addableMembers.length}`}
              fields={[userField('Project member', addableMembers)]}
              submitLabel="Add to team"
              resetOnSuccess
              onSubmit={async ({ userId }) => {
                await addTeamMember(team.id, userId);
                onChanged(`Member added to ${team.name}`);
              }}
            />
          ) : (
            <Empty>All project members are already in this team.</Empty>
          )}
        </Expandable>
      )}

      {teamPermissions.canEdit && leadCandidates.length > 0 && (
        <Expandable label={team.lead ? 'Replace Team Lead' : 'Assign Team Lead'}>
          <Form
            key={`lead-${team.id}-${team.lead?.id ?? 'none'}`}
            fields={[userField('New Team Lead', leadCandidates)]}
            submitLabel={team.lead ? 'Replace lead' : 'Assign lead'}
            resetOnSuccess
            onSubmit={async ({ userId }) => {
              await assignTeamLead(team.id, userId);
              onChanged('Team Lead assigned');
            }}
          />
        </Expandable>
      )}

      {teamPermissions.canEdit && (
        <Expandable label="Edit team details">
          <Form
            key={`edit-${team.id}`}
            fields={TEAM_FIELDS}
            initialValues={team}
            submitLabel="Save"
            onSubmit={async (values) => {
              await updateTeam(team.id, values);
              onChanged('Team updated');
            }}
          />
        </Expandable>
      )}
    </div>
  );
}

// Computes radial node positions around (50%, 50%) starting at 12 o'clock.
function getRadialPosition(index, total) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const rx = total <= 3 ? 31 : 34;
  const ry = total <= 3 ? 30 : 33;
  return {
    x: 50 + rx * Math.cos(angle),
    y: 50 + ry * Math.sin(angle),
    angle,
  };
}

// Anchors the expanded card relative to the team node so it stays inside the
// canvas and never covers the central Project node.
function getExtensionPlacement(x, y) {
  if (x > 60) {
    return y < 60 ? 'top-full right-0 mt-2.5' : 'bottom-full right-0 mb-2.5';
  }
  if (x < 40) {
    return y < 60 ? 'top-full left-0 mt-2.5' : 'bottom-full left-0 mb-2.5';
  }
  return y < 50
    ? 'left-full top-0 ml-3'
    : 'top-full left-1/2 -translate-x-1/2 mt-2.5';
}

export default function ProjectHierarchy({
  project,
  organizationName,
  memberships,
  can,
  onChanged,
}) {
  const [selectedTeamId, setSelectedTeamId] = useState(null);

  function toggleTeam(teamId) {
    setSelectedTeamId((current) => (current === teamId ? null : teamId));
  }

  return (
    <div className="space-y-4">
      {/* Desktop Radial Flowchart Canvas */}
      <div
        className="relative hidden md:block w-full min-h-[740px] rounded-2xl border border-slate-200/90 bg-white shadow-2xs overflow-visible"
        style={{
          backgroundImage:
            'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* SVG Connecting Lines from Center (50%, 50%) to Each Team Node */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {project.teams.map((team, index) => {
            const { x, y } = getRadialPosition(index, project.teams.length);
            const isSelected = team.id === selectedTeamId;
            return (
              <line
                key={team.id}
                x1="50%"
                y1="50%"
                x2={`${x}%`}
                y2={`${y}%`}
                stroke={isSelected ? '#0D9488' : '#CBD5E1'}
                strokeWidth={isSelected ? 2.25 : 1.5}
                strokeDasharray={isSelected ? undefined : '4 4'}
              />
            );
          })}
        </svg>

        {/* Central Project Node (Exact Visual Centre) */}
        <div
          className="absolute z-20 w-72 -translate-x-1/2 -translate-y-1/2"
          style={{ left: '50%', top: '50%' }}
        >
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
                <Layers className="h-3 w-3" />
                Project
              </span>
              {organizationName && (
                <span className="truncate text-[11px] text-slate-400">
                  {organizationName}
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-bold tracking-tight text-white">
              {project.name}
            </h2>

            {project.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
                {project.description}
              </p>
            )}

            {project.repositoryUrl && (
              <a
                href={project.repositoryUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-teal-300 hover:text-teal-200 hover:underline"
              >
                <FolderGit2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{project.repositoryUrl}</span>
                <ExternalLink className="h-2.5 w-2.5 shrink-0" />
              </a>
            )}

            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                {project.lead ? (
                  <>
                    <Avatar name={project.lead.name} tone="accent" size="xs" />
                    <span className="truncate text-slate-200">
                      {project.lead.name}
                    </span>
                  </>
                ) : (
                  <span className="text-amber-300">No lead</span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2.5 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-teal-400" />
                  {project.statistics.totalTeams}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3 text-teal-400" />
                  {project.statistics.totalMembers}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Empty Teams Hint */}
        {project.teams.length === 0 && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
            <Empty>No teams created in this project yet.</Empty>
          </div>
        )}

        {/* Radial Team Nodes */}
        {project.teams.map((team, index) => {
          const { x, y } = getRadialPosition(index, project.teams.length);
          const isSelected = team.id === selectedTeamId;
          const isOwnTeam = team.yourRole !== null;
          const extensionPlacement = getExtensionPlacement(x, y);

          return (
            <div
              key={team.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                isSelected ? 'z-30' : 'z-10'
              }`}
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleTeam(team.id)}
                  aria-expanded={isSelected}
                  className={`w-52 rounded-xl border p-3.5 text-left transition-all duration-150 ${
                    isSelected
                      ? 'border-teal-600 bg-white ring-2 ring-teal-600/20 shadow-md'
                      : isOwnTeam
                        ? 'border-slate-300 bg-white shadow-xs hover:border-teal-500 hover:shadow-sm'
                        : 'border-slate-200 bg-white/95 shadow-xs hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-900">
                      {team.name}
                    </h3>
                    {team.yourRole === 'team_lead' && (
                      <span className="shrink-0 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 border border-teal-200">
                        Lead
                      </span>
                    )}
                    {team.yourRole === 'developer' && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200">
                        Yours
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {team.lead ? (
                        <>
                          <Avatar
                            name={team.lead.name}
                            tone="primary"
                            size="xs"
                          />
                          <span className="truncate">{team.lead.name}</span>
                        </>
                      ) : (
                        <span className="text-amber-700">No lead</span>
                      )}
                    </div>
                    <span className="shrink-0 font-medium text-slate-600">
                      {team.totalMembers}
                    </span>
                  </div>
                </button>

                {/* Anchored Extension Card for Selected Team */}
                {isSelected && (
                  <div
                    className={`animate-panel-reveal absolute z-40 w-80 rounded-xl border border-teal-600 bg-white p-4 shadow-xl ${extensionPlacement}`}
                  >
                    <TeamExtensionContent
                      project={project}
                      team={team}
                      memberships={memberships}
                      onChanged={onChanged}
                      onDeleted={(deletedId, msg) => {
                        if (selectedTeamId === deletedId) {
                          setSelectedTeamId(null);
                        }
                        onChanged(msg);
                      }}
                      onClose={() => setSelectedTeamId(null)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile Adapted Hierarchy (< md) */}
      <div className="space-y-4 md:hidden">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-md">
          <span className="inline-flex items-center gap-1 rounded bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
            <Layers className="h-3 w-3" />
            Project
          </span>
          <h2 className="mt-2 text-lg font-bold">{project.name}</h2>
          {project.description && (
            <p className="mt-1 text-xs text-slate-300">{project.description}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-300">
            <span>Lead: {project.lead?.name ?? 'Not assigned'}</span>
            <span>
              {project.statistics.totalTeams} teams ·{' '}
              {project.statistics.totalMembers} members
            </span>
          </div>
        </div>

        <div className="ml-4 space-y-3 border-l-2 border-slate-200 pl-4">
          {project.teams.length === 0 ? (
            <Empty>No teams created in this project yet.</Empty>
          ) : (
            project.teams.map((team) => {
              const isSelected = team.id === selectedTeamId;
              return (
                <div
                  key={team.id}
                  className={`rounded-xl border bg-white transition-colors ${
                    isSelected ? 'border-teal-600 shadow-sm' : 'border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleTeam(team.id)}
                    aria-expanded={isSelected}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {team.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Lead: {team.lead?.name ?? 'Not assigned'} ·{' '}
                        {team.totalMembers} members
                      </p>
                    </div>
                    {team.yourRole && <RoleBadge role={team.yourRole} />}
                  </button>

                  {isSelected && (
                    <div className="border-t border-slate-100 p-3.5">
                      <TeamExtensionContent
                        project={project}
                        team={team}
                        memberships={memberships}
                        onChanged={onChanged}
                        onDeleted={(deletedId, msg) => {
                          if (selectedTeamId === deletedId) {
                            setSelectedTeamId(null);
                          }
                          onChanged(msg);
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {can.canManageTeams && (
        <div className="surface p-4">
          <Expandable label="Create a new team in this project">
            <Form
              fields={TEAM_FIELDS}
              submitLabel="Create team"
              resetOnSuccess
              onSubmit={async (values) => {
                const created = await createTeam(project.id, values);
                setSelectedTeamId(created.id);
                onChanged(`Team ${created.name} created`);
              }}
            />
          </Expandable>
        </div>
      )}
    </div>
  );
}
