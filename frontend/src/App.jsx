import { Routes, Route } from 'react-router-dom';

function HomePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-xl text-center space-y-3">
        <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 border border-emerald-500/20">
          Phase 1 Initialized
        </span>
        <h1 className="text-3xl font-bold tracking-tight">InfraMap</h1>
        <p className="text-sm text-slate-400">
          Organization-centric engineering workspace. Frontend is running with React, Vite, React Router, and Tailwind CSS.
        </p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
    </Routes>
  );
}
