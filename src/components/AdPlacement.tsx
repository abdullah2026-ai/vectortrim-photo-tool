import React from 'react';

/**
 * Single, compact, responsive advertisement placement reserved near the bottom of the app
 * above the dark footer. Ready for future Google AdSense snippet insertion without
 * interrupting image processing, cropping, or downloads.
 */
export const AdPlacement: React.FC = () => {
  return (
    <section
      aria-label="Advertisement"
      className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-6 pb-8"
    >
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium tracking-wide text-slate-400">
            Advertisement
          </span>
        </div>

        {/*
          Google AdSense Ready Container:
          Insert your <ins className="adsbygoogle" ...></ins> unit below once approved.
          Fixed minimum height prevents Cumulative Layout Shift (CLS) on desktop and mobile.
        */}
        <div
          id="vectortrim-ad-slot-bottom"
          data-ad-slot="bottom-banner"
          className="flex min-h-[90px] sm:min-h-[100px] w-full items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center"
        >
          <p className="text-xs text-slate-400">
            Reserved responsive ad unit (728×90 desktop · 320×100 mobile)
          </p>
        </div>
      </div>
    </section>
  );
};
