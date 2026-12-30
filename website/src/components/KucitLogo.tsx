import React from 'react';

export function KucitLogo({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/favicon.svg"
      alt="KucitCP"
      width={size}
      height={size}
      className="rounded-xl shrink-0 shadow-lg shadow-orange-500/20"
    />
  );
}
