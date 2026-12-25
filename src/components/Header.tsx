import {AudioLines, Crop, FileImage, Link2, type LucideIcon} from 'lucide-react';
import React from 'react';
import type {WorkspaceTab} from '../types/editor';
import {BrandLogo} from './BrandLogo';
import {PWAInstallButton} from './PWAInstallButton';
import {ThemeToggle} from './ThemeToggle';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
}

interface TabDef {
  id: WorkspaceTab;
  label: string;
  icon: LucideIcon;
}

/** Order matters: new tools get appended here. */
const TABS: TabDef[] = [
  {id: 'converter', label: 'JPG / PNG Converter', icon: FileImage},
  {id: 'svg-cropper', label: 'SVG Cropper', icon: Crop},
  {id: 'audio', label: 'Audio Trimmer', icon: AudioLines},
  {id: 'downloader', label: 'Video Downloader', icon: Link2},
];

/**
 * Only the active tab shows its name; the others collapse to icons so the bar
 * stays compact as more tools are added.
 */
const ModeTabs: React.FC<HeaderProps & {compact?: boolean}> = ({activeTab, onTabChange, compact}) => (
  <div
    role="tablist"
    aria-label="Tool"
    className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 [scrollbar-width:none]"
  >
    {TABS.map(({id, label, icon: Icon}) => {
      const active = activeTab === id;
      return (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={active}
          aria-label={label}
          title={label}
          onClick={() => onTabChange(id)}
          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
            compact ? 'h-9 text-xs' : 'h-8 text-sm'
          } ${active ? 'bg-white px-3 text-indigo-700 shadow-xs' : 'w-9 text-slate-500 hover:bg-white/60 hover:text-slate-900'}`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {active && <span>{label}</span>}
        </button>
      );
    })}
  </div>
);

export const Header: React.FC<HeaderProps> = ({activeTab, onTabChange}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <a
          href="#workspace"
          className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 rounded-md"
          aria-label="VectorTrim by ABD NIMIT home"
        >
          <BrandLogo variant="light" />
        </a>

        <nav aria-label="Tools" className="hidden md:flex min-w-0 items-center">
          <ModeTabs activeTab={activeTab} onTabChange={onTabChange} />
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <ThemeToggle />
          <PWAInstallButton />
        </div>
      </div>

      {/* Mobile tool switcher row */}
      <nav aria-label="Tools" className="border-t border-slate-100 bg-white px-3 py-1.5 md:hidden">
        <ModeTabs activeTab={activeTab} onTabChange={onTabChange} compact />
      </nav>
    </header>
  );
};
