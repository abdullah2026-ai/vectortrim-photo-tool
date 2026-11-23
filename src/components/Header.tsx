import {Crop, FileImage} from 'lucide-react';
import React from 'react';
import type {WorkspaceTab} from '../types/editor';
import {BrandLogo} from './BrandLogo';
import {PWAInstallButton} from './PWAInstallButton';

interface HeaderProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
}

export const Header: React.FC<HeaderProps> = ({activeTab, onTabChange}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Lockup */}
        <a
          href="#workspace"
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 rounded-md"
          aria-label="VectorTrim by ABD NIMIT home"
        >
          <BrandLogo variant="light" />
        </a>

        {/* Zone 2: Desktop Segmented Mode Tabs */}
        <nav aria-label="Workspace modes" className="hidden md:flex items-center">
          <div
            role="tablist"
            aria-label="Image tool mode"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'converter'}
              onClick={() => onTabChange('converter')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
                activeTab === 'converter'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileImage className="h-4 w-4" aria-hidden="true" />
              <span>JPG / PNG Converter</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'svg-cropper'}
              onClick={() => onTabChange('svg-cropper')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
                activeTab === 'svg-cropper'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Crop className="h-4 w-4" aria-hidden="true" />
              <span>SVG Cropper</span>
            </button>
          </div>
        </nav>

        {/* Zone 3: PWA Install Action */}
        <div className="flex items-center justify-end min-w-[44px] shrink-0">
          <PWAInstallButton />
        </div>
      </div>

      {/* Mobile Compact Mode Switcher Row */}
      <div className="border-t border-slate-100 bg-white px-3 py-1.5 md:hidden">
        <div
          role="tablist"
          aria-label="Image tool mode"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'converter'}
            onClick={() => onTabChange('converter')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
              activeTab === 'converter'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            <FileImage className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>JPG / PNG Converter</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'svg-cropper'}
            onClick={() => onTabChange('svg-cropper')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
              activeTab === 'svg-cropper'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            <Crop className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>SVG Cropper</span>
          </button>
        </div>
      </div>
    </header>
  );
};
