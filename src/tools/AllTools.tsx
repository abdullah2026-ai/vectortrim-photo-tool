import {ChevronDown, type LucideIcon, Sparkles, Wifi, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {TOOL_GROUPS, type ToolDef, TOOLS} from './registry';

type GroupId = ToolDef['group'];
const STORAGE_KEY = 'vectortrim-folded-groups';

function readFolded(): GroupId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** Small round mark; the words are for screen readers and the mouse. */
function Mark({icon: Icon, label, color}: {icon: LucideIcon; label: string; color: string}) {
  return (
    <span title={label} className="flex h-6 w-6 items-center justify-center rounded-full border bg-white" style={{borderColor: color, color}}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

function ToolLink({id, group, label, description, icon: Icon, color, needsInternet}: ToolDef) {
  return (
    <a
      href={`#/${id}`}
      className="flex aspect-square flex-col rounded-2xl border p-3.5 sm:p-4 transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      style={{
        // Mixed with the card colour, so it follows the dark theme
        background: `linear-gradient(150deg, color-mix(in srgb, ${color} 30%, var(--color-white)), color-mix(in srgb, ${color} 9%, var(--color-white)))`,
        borderColor: `color-mix(in srgb, ${color} 40%, var(--color-white))`,
      }}
    >
      <span className="mb-auto flex items-start justify-between gap-2">
        <span className="flex h-14 w-14 sm:h-18 sm:w-18 shrink-0 items-center justify-center rounded-2xl text-[#ffffff] shadow-sm" style={{backgroundColor: color}}>
          <Icon className="h-7 w-7 sm:h-9 sm:w-9" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="flex gap-1">
          {group === 'ai' && <Mark icon={Sparkles} label="Uses AI" color="#8b5cf6" />}
          {needsInternet ? <Mark icon={Wifi} label="Needs internet" color="#d97706" /> : <Mark icon={WifiOff} label="Works offline" color="#059669" />}
        </span>
      </span>
      <span className="mt-2 font-display text-sm sm:text-base leading-tight font-semibold text-slate-900">{label}</span>
      <span className="mt-1 line-clamp-2 text-xs leading-snug sm:text-sm sm:leading-snug text-slate-700">{description}</span>
    </a>
  );
}

/** Every tool as a square card, in groups that can be folded away and stay that way. */
export default function AllTools() {
  const [folded, setFolded] = useState(readFolded);
  const toggle = (id: GroupId) => {
    const next = folded.includes(id) ? folded.filter((item) => item !== id) : [...folded, id];
    setFolded(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: the choice lasts until the page closes
    }
  };

  return (
    <section aria-labelledby="all-tools-title">
      <h1 id="all-tools-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
        All Tools
      </h1>
      <p className="mt-1 text-sm text-slate-600">{TOOLS.length} tools. Your files stay on this device, except in the AI tools.</p>
      {TOOL_GROUPS.map(({id, title}) => {
        const open = !folded.includes(id);
        return (
          <section key={id} aria-label={title} className="mt-2">
            <h2>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => toggle(id)}
                className="flex min-h-11 w-full items-center justify-between rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                {title}
                <ChevronDown className={`h-4 w-4 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </h2>
            {open && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
                {TOOLS.filter((tool) => tool.group === id).map((tool) => (
                  <li key={tool.id}>
                    <ToolLink {...tool} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </section>
  );
}
