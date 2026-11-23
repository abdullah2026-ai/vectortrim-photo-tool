import React from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

/**
 * Refined VectorTrim brand mark featuring the minimal crop frame with vector anchor nodes
 * and "by ABD NIMIT" placed neatly as a compact subscript beside the wordmark.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({variant = 'light', size = 'md'}) => {
  const isDark = variant === 'dark';
  const iconSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8 sm:h-9 sm:w-9';
  const titleSize = size === 'sm' ? 'text-base' : 'text-lg sm:text-[19px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`vtMarkGrad-${variant}`} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isDark ? '#6366F1' : '#4F46E5'} />
            <stop offset="100%" stopColor={isDark ? '#4338CA' : '#312E81'} />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="9" fill={`url(#vtMarkGrad-${variant})`} />
        {/* Outer crop alignment guides */}
        <path
          d="M11.5 7V11.5H7M28.5 33V28.5H33"
          stroke="#A5B4FC"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
        {/* Main crop frame */}
        <rect
          x="11.5"
          y="11.5"
          width="17"
          height="17"
          rx="1.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
        />
        {/* Vector apex path */}
        <path
          d="M15.4 24.5L20 15.8L24.6 24.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Four corner anchor nodes */}
        <rect x="9.5" y="9.5" width="4" height="4" rx="1" fill="#FFFFFF" stroke="#312E81" strokeWidth="0.9" />
        <rect x="26.5" y="9.5" width="4" height="4" rx="1" fill="#FFFFFF" stroke="#312E81" strokeWidth="0.9" />
        <rect x="9.5" y="26.5" width="4" height="4" rx="1" fill="#FFFFFF" stroke="#312E81" strokeWidth="0.9" />
        <rect x="26.5" y="26.5" width="4" height="4" rx="1" fill="#FFFFFF" stroke="#312E81" strokeWidth="0.9" />
      </svg>

      <span className="inline-flex items-baseline leading-none">
        <span
          className={`font-display ${titleSize} font-bold tracking-tight ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          VectorTrim
        </span>
        <sub
          className={`ml-1 font-sans text-[10px] sm:text-[10.5px] font-medium tracking-tight leading-none align-baseline relative top-[0.28em] ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          by ABD NIMIT
        </sub>
      </span>
    </div>
  );
};
