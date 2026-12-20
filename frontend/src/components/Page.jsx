import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

// parents: [{ to, label }], from the top level down.
export function Page({ title, subtitle, parents = [], actions, children }) {
  return (
    <div className="space-y-6">
      <title>{`${title} · InfraMap`}</title>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="min-w-0 space-y-1">
          {parents.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1 text-xs font-medium text-slate-500"
            >
              {parents.map(({ to, label }) => (
                <span key={to} className="inline-flex items-center gap-1">
                  <Link
                    to={to}
                    className="transition-colors hover:text-slate-900"
                  >
                    {label}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                </span>
              ))}
            </nav>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 break-words">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Section({ title, description, actions, children }) {
  return (
    <section className="surface p-5 space-y-4">
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            {title && (
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-slate-500">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// items: [[label, value]]. Empty values are shown as a dash.
export function Details({ items }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-[11rem_1fr]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase sm:pt-0.5">
            {label}
          </dt>
          <dd className="min-w-0 text-slate-800 break-words whitespace-pre-line">
            {value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}
