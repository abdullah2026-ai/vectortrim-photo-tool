import {ChevronDown} from 'lucide-react';
import React, {useState} from 'react';

interface CollapsibleSectionProps {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  summary,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="border-b border-slate-200 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full min-h-[46px] items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/80 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-600"
      >
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900 whitespace-nowrap">
            {title}
          </h2>
          {summary && !open && (
            <span className="text-xs text-slate-500 truncate font-mono tabular-nums">
              {summary}
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && <div className="px-4 pb-4 pt-1 space-y-3.5">{children}</div>}
    </section>
  );
};
