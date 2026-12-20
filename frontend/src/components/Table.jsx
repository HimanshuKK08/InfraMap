// rows: [{ id, cells }], with one cell per column.
export default function Table({ columns, rows }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200/80">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase">
          <tr>
            {columns.map((column) => (
              <th key={column} className="px-3.5 py-2.5">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map(({ id, cells }) => (
            <tr
              key={id}
              className="transition-colors hover:bg-slate-50/70"
            >
              {cells.map((cell, index) => (
                <td key={columns[index]} className="px-3.5 py-3 text-slate-700">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
