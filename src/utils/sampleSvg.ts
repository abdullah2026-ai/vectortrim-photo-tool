/**
 * Built-in layered geometric brand mark Sample SVG.
 * Uses linear gradients, radial gradients, clipPaths, and layered vector shapes
 * so users can verify lossless SVG-to-SVG cropping as well as raster conversion.
 */
export const SAMPLE_SVG_NAME = 'vectortrim-sample-mark.svg';

export const SAMPLE_SVG_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="vtSampleIndigo" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4F46E5" />
      <stop offset="55%" stop-color="#6366F1" />
      <stop offset="100%" stop-color="#312E81" />
    </linearGradient>
    <linearGradient id="vtSampleCyan" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#818CF8" />
    </linearGradient>
    <radialGradient id="vtSampleGlow" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#EEF2FF" stop-opacity="1" />
      <stop offset="100%" stop-color="#E0E7FF" stop-opacity="0.35" />
    </radialGradient>
    <clipPath id="vtSampleBadgeClip">
      <rect x="220" y="120" width="360" height="360" rx="76" />
    </clipPath>
    <clipPath id="vtSampleInnerCircle">
      <circle cx="400" cy="300" r="126" />
    </clipPath>
  </defs>

  <!-- Subtle architectural drafting grid -->
  <g opacity="0.55" stroke="#CBD5E1" stroke-width="1">
    <line x1="80" y1="120" x2="720" y2="120" stroke-dasharray="6 6" />
    <line x1="80" y1="480" x2="720" y2="480" stroke-dasharray="6 6" />
    <line x1="220" y1="60" x2="220" y2="540" stroke-dasharray="6 6" />
    <line x1="580" y1="60" x2="580" y2="540" stroke-dasharray="6 6" />
  </g>

  <!-- Soft radial backdrop halo -->
  <circle cx="400" cy="300" r="228" fill="url(#vtSampleGlow)" />

  <!-- Clipped layered emblem -->
  <g clip-path="url(#vtSampleBadgeClip)">
    <rect x="220" y="120" width="360" height="360" fill="url(#vtSampleIndigo)" />
    <!-- Diagonal ribbon layer clipped inside badge -->
    <polygon points="220,375 580,175 580,480 220,480" fill="url(#vtSampleCyan)" opacity="0.38" />
    <circle cx="515" cy="185" r="118" fill="#818CF8" opacity="0.28" />
    <circle cx="285" cy="430" r="95" fill="#1E1B4B" opacity="0.32" />

    <!-- Inner clipped geometric prism -->
    <g clip-path="url(#vtSampleInnerCircle)">
      <rect x="274" y="174" width="252" height="252" fill="#FFFFFF" fill-opacity="0.1" />
      <path d="M260 365 L400 170 L540 365 Z" fill="#FFFFFF" fill-opacity="0.16" />
    </g>

    <!-- Precision crop frame lines inside badge -->
    <rect x="296" y="196" width="208" height="208" rx="14" fill="none" stroke="#FFFFFF" stroke-width="14" />
    <path d="M336 352 L400 236 L464 352" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Vector anchor nodes -->
    <rect x="282" y="182" width="28" height="28" rx="6" fill="#FFFFFF" stroke="#312E81" stroke-width="5" />
    <rect x="490" y="182" width="28" height="28" rx="6" fill="#FFFFFF" stroke="#312E81" stroke-width="5" />
    <rect x="282" y="390" width="28" height="28" rx="6" fill="#FFFFFF" stroke="#312E81" stroke-width="5" />
    <rect x="490" y="390" width="28" height="28" rx="6" fill="#FFFFFF" stroke="#312E81" stroke-width="5" />
    <circle cx="400" cy="236" r="11" fill="#38BDF8" stroke="#FFFFFF" stroke-width="5" />
  </g>

  <!-- Outer registration marks for precision crop testing -->
  <g stroke="#4F46E5" stroke-width="3" stroke-linecap="round">
    <path d="M188 120 H206 M220 88 V106" />
    <path d="M594 120 H612 M580 88 V106" />
    <path d="M188 480 H206 M220 494 V512" />
    <path d="M594 480 H612 M580 494 V512" />
  </g>
</svg>`;
