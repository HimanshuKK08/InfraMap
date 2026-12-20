// For forms that are not needed all the time.
export default function Expandable({ label, children }) {
  return (
    <details>
      <summary className="link cursor-pointer text-sm">{label}</summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}
