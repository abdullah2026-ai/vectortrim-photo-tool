import {Wifi, WifiOff} from 'lucide-react';
import {TOOL_GROUPS, type ToolDef, TOOLS} from './registry';

/** Large enough to see at a glance; the colours are fixed so they read the same in dark mode. */
function NetworkBadge({needsInternet}: {needsInternet?: boolean}) {
  const Icon = needsInternet ? Wifi : WifiOff;
  return (
    <span className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-semibold text-[#ffffff] ${needsInternet ? 'bg-[#b45309]' : 'bg-[#047857]'}`}>
      <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
      <span className="sr-only">{needsInternet ? 'Needs' : 'Works'}</span>
      {needsInternet ? 'Internet' : 'Offline'}
    </span>
  );
}

function ToolLink({id, label, description, icon: Icon, color, needsInternet}: ToolDef) {
  return (
    <a
      href={`#/${id}`}
      className="flex h-full flex-col rounded-2xl border p-4 sm:p-5 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      style={{
        // Mixed with the card colour, so it follows the dark theme
        background: `linear-gradient(150deg, color-mix(in srgb, ${color} 30%, var(--color-white)), color-mix(in srgb, ${color} 9%, var(--color-white)))`,
        borderColor: `color-mix(in srgb, ${color} 40%, var(--color-white))`,
      }}
    >
      <span className="mb-4 flex items-start justify-between gap-2">
        <span className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl text-[#ffffff] shadow-sm" style={{backgroundColor: color}}>
          <Icon className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <NetworkBadge needsInternet={needsInternet} />
      </span>
      <span className="font-display text-sm sm:text-base font-semibold text-slate-900">{label}</span>
      <span className="mt-1 text-xs sm:text-sm text-slate-700">{description}</span>
    </a>
  );
}

/** Every tool as a large card, by group. */
export default function AllTools() {
  return (
    <section aria-labelledby="all-tools-title">
      <h1 id="all-tools-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        All Tools
      </h1>
      <p className="mt-1 text-sm text-slate-600">{TOOLS.length} tools. Your files stay on this device, except in the AI tools.</p>
      {TOOL_GROUPS.map(({id, title, note}) => (
        <section key={id} aria-labelledby={`group-${id}`} className="mt-8">
          <h2 id={`group-${id}`} className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{note}</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {TOOLS.filter((tool) => tool.group === id).map((tool) => (
              <li key={tool.id}>
                <ToolLink {...tool} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
