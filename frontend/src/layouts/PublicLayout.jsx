import BrandMark from '../components/BrandMark.jsx';

export default function PublicLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-12 sm:px-6">
      <title>{`${title} · InfraMap`}</title>
      <div className="mx-auto w-full max-w-5xl">
        <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-slate-900 p-8 text-white lg:col-span-5 lg:p-10">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2.5">
                <BrandMark className="h-8 w-8" />
                <span className="text-lg font-bold tracking-tight">
                  InfraMap
                </span>
              </div>
              <div className="space-y-2">
                <p className="text-xl font-semibold tracking-tight text-white">
                  Engineering hierarchy, clarified.
                </p>
                <p className="text-sm leading-relaxed text-slate-300">
                  Manage organizations, projects, teams, and contextual roles
                  from one structured workspace.
                </p>
              </div>
            </div>

            <div className="mt-10 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex flex-col items-center gap-2 text-xs">
                <span className="rounded-md border border-teal-500/40 bg-teal-500/15 px-3 py-1 font-medium text-teal-300">
                  Organization
                </span>
                <span className="h-3 w-px bg-slate-700" />
                <span className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 font-medium text-slate-200">
                  Projects &amp; Leads
                </span>
                <span className="h-3 w-px bg-slate-700" />
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-slate-300">
                    Teams
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-slate-300">
                    Members
                  </span>
                </div>
              </div>
            </div>
          </div>

          <main className="p-8 lg:col-span-7 lg:p-10">
            <div className="mx-auto max-w-md space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-sm text-slate-500">{subtitle}</p>
                )}
              </div>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
