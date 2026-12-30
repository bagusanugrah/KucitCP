import React from 'react';

export const KUCIT_CAT_PATH =
  'M 35 12.2 L 31.5 23 C 29 25.5, 27.5 29.5, 28 33.5 C 28.5 37.5, 30.2 39.8, 28 43 C 23.4 49.5, 22 58.2, 23.5 68.5 C 24.3 74, 24.8 79, 22.8 82.6 C 21.2 85.4, 22.5 88, 25.8 88 L 32.8 88 C 35.8 88, 37.2 85.5, 36.2 82.5 C 34.8 77.5, 35 70.5, 37.5 64 C 38.2 71.5, 39 78.5, 38.5 83.5 C 38.2 86.2, 39.8 88, 42.5 88 L 61.5 88 C 64.5 88, 67 86.5, 68.8 84 C 74.8 85.8, 81 82.2, 85 75.8 C 89.2 69, 89 59.2, 83.8 51.8 C 81.8 48.8, 80 45.6, 80.5 42.8 C 81 40.2, 78.8 38.6, 76.6 40 C 73.2 42.2, 72.5 47.8, 76 53.2 C 80 59.5, 80.8 67.5, 77.5 73 C 74.8 77.4, 71.2 79, 68.2 77.5 C 70 70.5, 68.8 61.5, 64 54.5 C 60.2 48.8, 54.8 45.2, 50.5 41.2 C 48.2 39, 49.2 36.6, 52.5 35.2 C 56 33.8, 58.6 32.5, 59.8 30.2 C 60.6 28.6, 59.9 26.8, 58.2 25.8 C 56.3 24.7, 54.8 23.6, 53.8 22 L 52.2 12.2 C 51.9 10.6, 49.8 10.4, 48.9 11.7 L 43.8 19.2 C 41.8 18.6, 39.6 18.6, 37.8 19.2 L 37.4 12.4 C 37.2 10.8, 35.4 10.6, 35 12.2 Z';

export function KucitCatIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d={KUCIT_CAT_PATH} />
    </svg>
  );
}

export default function KucitLogo({ size = 'md', className = '' }) {
  const sizes = {
    sm: { box: 'w-9 h-9 rounded-xl', icon: 'w-7 h-7' },
    md: { box: 'w-12 h-12 rounded-2xl', icon: 'w-9 h-9' },
    lg: { box: 'w-14 h-14 rounded-2xl', icon: 'w-11 h-11' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div
      className={`${s.box} bg-gradient-to-br from-brand-500 to-orange-700 flex items-center justify-center shadow-lg shadow-brand-500/25 shrink-0 ${className}`}
    >
      <KucitCatIcon className={`${s.icon} text-white`} />
    </div>
  );
}
