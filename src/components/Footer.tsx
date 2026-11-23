import {Github, Globe, Heart, ShieldCheck} from 'lucide-react';
import React from 'react';
import {BrandLogo} from './BrandLogo';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-800 bg-[#0F172A] text-slate-300">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <BrandLogo variant="dark" size="sm" />
            <p className="max-w-md text-xs leading-relaxed text-slate-400">
              Precision browser-based SVG cropper, image resizer, converter, and ICO generator.
              Lossless vector fidelity and fast local compression with offline PWA support.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2.5 text-xs text-slate-400">
            <div className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
              <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0" aria-hidden="true" />
              <span>100% Local Processing — Files Never Leave Your Device</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300">
              <span className="inline-flex items-center gap-1">
                <span>Developed with</span>
                <Heart
                  className="h-3.5 w-3.5 fill-rose-500 text-rose-500 shrink-0"
                  aria-label="love"
                />
                <span>by</span>
                <a
                  href="https://github.com/abdnimit1203"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline decoration-indigo-400/70 underline-offset-4 hover:text-indigo-300 transition-colors"
                >
                  ABD NIMIT
                </a>
              </span>

              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>

              <a
                href="https://github.com/abdnimit1203"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ABD NIMIT GitHub Profile"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
              >
                <Github className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>GitHub</span>
              </a>

              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>

              <a
                href="https://abdullah-ibne-ali.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ABD NIMIT Portfolio Website"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
              >
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Portfolio</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-500">
              <span>SVG · PNG · JPG · WebP · ICO</span>
              <span aria-hidden="true" className="text-slate-700">
                ·
              </span>
              <span>© {year} VectorTrim by ABD NIMIT</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
