export default function PublicLayout({ title, children }) {
  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-12">
      <title>{`${title} · InfraMap`}</title>
      <p className="font-semibold">InfraMap</p>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
