import {type LucideIcon, Sparkles, Wifi, WifiOff} from 'lucide-react';
import {TOOLS} from './registry';

/** Small round mark; the words are for screen readers and the mouse. */
function Mark({icon: Icon, label, color}: {icon: LucideIcon; label: string; color: string}) {
  return (
    <span title={label} className="flex h-6 w-6 items-center justify-center rounded-full border bg-white" style={{borderColor: color, color}}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Every tool as a large card. */
export default function AllTools() {
  return (
    <section aria-labelledby="all-tools-title">
      <h1 id="all-tools-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        All Tools
      </h1>
      <p className="mt-1 text-sm text-slate-600">{TOOLS.length} tools. Your files stay on this device, except in the AI tools.</p>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {TOOLS.map(({id, label, description, icon: Icon, color, needsInternet, usesAi}) => (
          <li key={id}>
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
                <span
                  className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl text-[#ffffff] shadow-sm"
                  style={{backgroundColor: color}}
                >
                  <Icon className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="flex gap-1">
                  {usesAi && <Mark icon={Sparkles} label="Uses AI" color="#8b5cf6" />}
                  {needsInternet ? <Mark icon={Wifi} label="Needs internet" color="#d97706" /> : <Mark icon={WifiOff} label="Works offline" color="#059669" />}
                </span>
              </span>
              <span className="font-display text-sm sm:text-base font-semibold text-slate-900">{label}</span>
              <span className="mt-1 text-xs sm:text-sm text-slate-700">{description}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
