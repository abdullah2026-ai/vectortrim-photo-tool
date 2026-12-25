/** Shared classes for the large empty-state buttons (upload, camera, open link). */
const BASE =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium active:scale-[0.98] disabled:opacity-60 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export const PRIMARY_BUTTON = `${BASE} bg-indigo-600 px-5 text-white shadow-xs hover:bg-indigo-700`;
export const SECONDARY_BUTTON = `${BASE} border border-slate-200 bg-white px-4 text-slate-700 hover:bg-slate-50 hover:text-slate-900`;
