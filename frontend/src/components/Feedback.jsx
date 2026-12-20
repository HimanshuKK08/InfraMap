import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { formatRole } from '../utils/format.js';

export function Loading({ label = 'Loading…' }) {
  return (
    <div role="status" className="space-y-3 py-6">
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
        <span>{label}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-20 animate-pulse rounded-xl border border-slate-200/70 bg-white/70" />
        <div className="h-20 animate-pulse rounded-xl border border-slate-200/70 bg-white/70" />
      </div>
    </div>
  );
}

// Forms show field errors next to each field; elsewhere they are listed here.
export function ErrorMessage({ error, onRetry, hideFields = false }) {
  if (!error) return null;
  const details = hideFields ? [] : Object.values(error.fields ?? {});
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-900"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <div className="min-w-0 flex-1 space-y-2">
        <p>{[error.message, ...details].join('. ')}</p>
        {onRetry && (
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function Warning({ children }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-950"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </div>
  );
}

export function Empty({ children }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-500">
      {children}
    </p>
  );
}

const STATUS_STYLES = {
  active: 'border-teal-200 bg-teal-50 text-teal-800',
  approved: 'border-teal-200 bg-teal-50 text-teal-800',
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  inactive: 'border-slate-200 bg-slate-100 text-slate-600',
};

const STATUS_DOTS = {
  active: 'bg-teal-600',
  approved: 'bg-teal-600',
  pending: 'bg-amber-500',
  rejected: 'bg-red-500',
  inactive: 'bg-slate-400',
};

export function StatusBadge({ status }) {
  const style =
    STATUS_STYLES[status] ?? 'border-slate-200 bg-slate-100 text-slate-700';
  const dot = STATUS_DOTS[status] ?? 'bg-slate-400';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

const ROLE_STYLES = {
  platform_admin: 'border-slate-900 bg-slate-900 text-white',
  organization_head: 'border-slate-900 bg-slate-900 text-white',
  project_lead: 'border-teal-200 bg-teal-50 text-teal-800',
  team_lead: 'border-teal-200 bg-teal-50 text-teal-800',
  developer: 'border-slate-200 bg-slate-100 text-slate-700',
  member: 'border-slate-200 bg-slate-100 text-slate-700',
};

export function RoleBadge({ role }) {
  if (!role) return null;
  const style =
    ROLE_STYLES[role] ?? 'border-slate-200 bg-slate-100 text-slate-700';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${style}`}
    >
      {formatRole(role)}
    </span>
  );
}
