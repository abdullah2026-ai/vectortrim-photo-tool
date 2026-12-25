import {Github, Globe, Heart, ShieldCheck} from 'lucide-react';
import React from 'react';
import {BrandLogo} from './BrandLogo';

const LINK = 'inline-flex min-h-11 items-center gap-1.5 text-slate-300 transition-colors hover:text-white sm:min-h-0';

/** `aboveBar`: the export bar covers the bottom of the page on phones, so leave room for it. */
export const Footer: React.FC<{aboveBar?: boolean}> = ({aboveBar}) => (
  <footer className="mt-auto border-t border-slate-800 bg-[#0F172A] text-xs text-slate-400">
    <div
      className={`mx-auto flex max-w-[1440px] flex-col gap-4 px-4 pt-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 lg:pb-6 ${aboveBar ? 'pb-24' : 'pb-5'}`}
    >
      <div className="space-y-2">
        <BrandLogo variant="dark" size="sm" />
        <p className="max-w-md leading-relaxed">Everyday tools for photos, documents, audio and video, right in your browser. Most work offline.</p>
        <p className="flex items-center gap-1.5 font-medium text-slate-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
          Files stay on your device, except in the AI tools
        </p>
      </div>

      <div className="flex flex-col sm:items-end sm:gap-2.5">
        <div className="flex items-center gap-5">
          <a href="https://github.com/abdnimit1203" target="_blank" rel="noopener noreferrer" className={LINK}>
            <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
            GitHub
          </a>
          <a href="https://abdullah-ibne-ali.vercel.app" target="_blank" rel="noopener noreferrer" className={LINK}>
            <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
            Portfolio
          </a>
        </div>
        <p className="flex flex-wrap items-center gap-x-1">
          © {new Date().getFullYear()} VectorTrim. Made with
          <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" aria-label="love" />
          by ABD NIMIT
        </p>
      </div>
    </div>
  </footer>
);
