import {LayoutGrid, type LucideIcon} from 'lucide-react';
import React from 'react';
import {PINNED_COUNT, TOOLS} from '../tools/registry';
import type {AppView} from '../types/editor';
import {BrandLogo} from './BrandLogo';
import {PWAInstallButton} from './PWAInstallButton';
import {ThemeToggle} from './ThemeToggle';

interface HeaderProps {
  view: AppView;
}

const ALL_TOOLS: {id: AppView; label: string; icon: LucideIcon} = {id: 'tools', label: 'All Tools', icon: LayoutGrid};

/**
 * Pinned tools, the open one, and All Tools. Only the open one shows its name,
 * so the bar stays compact however many tools there are. On a narrow phone that name is cut
 * short: a bar that scrolls sideways shows a line under it in some browsers.
 */
const ModeTabs: React.FC<HeaderProps & {compact?: boolean}> = ({view, compact}) => (
  <div className="inline-flex max-w-full items-center gap-0.5 sm:gap-1 rounded-lg bg-slate-100 p-1">
    {[...TOOLS.filter((tool, i) => i < PINNED_COUNT || tool.id === view), ALL_TOOLS].map(({id, label, icon: Icon}) => {
      const active = view === id;
      return (
        <a
          key={id}
          href={`#/${id}`}
          aria-current={active ? 'page' : undefined}
          aria-label={label}
          title={label}
          className={`inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
            compact ? 'h-9 text-xs' : 'h-8 text-sm'
          } ${
            active
              ? 'min-w-0 bg-indigo-600 px-3 text-white shadow-xs'
              : `${compact ? 'w-8' : 'w-9'} shrink-0 text-slate-500 hover:bg-white hover:text-slate-900`
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {active && <span className="truncate">{label}</span>}
        </a>
      );
    })}
  </div>
);

export const Header: React.FC<HeaderProps> = ({view}) => {
  return (
    <header className="sticky top-0 z-30 border-slate-200 md:border-b bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 lg:flex-1">
          <a
            href="#/converter"
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 rounded-md"
            aria-label="VectorTrim by ABD NIMIT home"
          >
            <BrandLogo variant="light" />
          </a>
        </div>

        <nav aria-label="Tools" className="hidden md:flex min-w-0 items-center">
          <ModeTabs view={view} />
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-2 lg:flex-1">
          <ThemeToggle />
          <PWAInstallButton />
        </div>
      </div>

      {/* Mobile tool switcher row */}
      <nav aria-label="Tools" className="flex justify-center px-3 pb-2 md:hidden">
        <ModeTabs view={view} compact />
      </nav>
    </header>
  );
};
