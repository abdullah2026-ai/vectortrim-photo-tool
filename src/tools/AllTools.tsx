import {CircleCheck, Wifi} from 'lucide-react';
import {TOOLS} from './registry';

/** Every tool as a large card. */
export default function AllTools() {
  return (
    <section aria-labelledby="all-tools-title">
      <h1 id="all-tools-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        All Tools
      </h1>
      <p className="mt-1 text-sm text-slate-600">{TOOLS.length} tools. Your files stay on this device, except in the two AI tools.</p>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {TOOLS.map(({id, label, description, icon: Icon, color, needsInternet}) => {
          const NetworkIcon = needsInternet ? Wifi : CircleCheck;
          return (
            <li key={id}>
              <a
                href={`#/${id}`}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <span
                  className="mb-4 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl"
                  style={{color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`}}
                >
                  <Icon className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="font-display text-sm sm:text-base font-semibold text-slate-900">{label}</span>
                <span className="mt-1 mb-3 text-xs sm:text-sm text-slate-600">{description}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <NetworkIcon className="h-3 w-3" aria-hidden="true" />
                  {needsInternet ? 'Needs internet' : 'Works offline'}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
