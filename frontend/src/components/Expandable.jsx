import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

// For secondary forms that are not needed all the time.
export default function Expandable({ label, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 transition-colors hover:text-teal-800"
      >
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
        {label}
      </button>
      {open && <div className="animate-panel-reveal pt-4">{children}</div>}
    </div>
  );
}
