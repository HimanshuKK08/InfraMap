import { Link } from 'react-router-dom';

// parents: [{ to, label }], from the top level down.
export function Page({ title, parents = [], children }) {
  return (
    <div className="space-y-6">
      <title>{`${title} · InfraMap`}</title>
      <div>
        {parents.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-1 text-sm text-slate-500">
            {parents.map(({ to, label }) => (
              <span key={to}>
                <Link to={to} className="link">
                  {label}
                </Link>
                {' / '}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-semibold break-words">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Section({ title, children }) {
  return (
    <section className="space-y-3 rounded border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// items: [[label, value]]. Empty values are shown as a dash.
export function Details({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-slate-500">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line">
            {value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}
