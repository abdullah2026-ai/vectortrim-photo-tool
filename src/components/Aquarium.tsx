import {ChevronDown, Fish} from 'lucide-react';
import React, {lazy, Suspense, useState} from 'react';

const STORAGE_KEY = 'vectortrim-aquarium';
const AquariumTank = lazy(() => import('./AquariumTank'));

/** A small aquarium above the footer. It can be folded away, and stays that way. */
export const Aquarium: React.FC = () => {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== 'hidden';
    } catch {
      return true;
    }
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(STORAGE_KEY, open ? 'hidden' : 'shown');
    } catch {
      // Storage blocked: the choice lasts until the page closes
    }
  };

  return (
    <section aria-label="Aquarium" className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 lg:px-8 pt-4 pb-6">
      <div className="flex justify-end">
        <button
          type="button"
          aria-expanded={open}
          onClick={toggle}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          <Fish className="h-4 w-4" aria-hidden="true" />
          {open ? 'Hide aquarium' : 'Show aquarium'}
          <ChevronDown className={`h-4 w-4 ${open ? '' : 'rotate-180'}`} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="relative h-48 overflow-hidden rounded-2xl border border-slate-200 bg-[#2b8fc0] sm:h-60">
          <Suspense fallback={null}>
            <AquariumTank />
          </Suspense>
        </div>
      )}
    </section>
  );
};
