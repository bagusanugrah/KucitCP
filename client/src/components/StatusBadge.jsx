import React from 'react';

const VARIANTS = {
  green: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  orange: 'bg-brand-500/12 text-brand-400 border-brand-500/25',
  red: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
  cyan: 'bg-cyan-500/12 text-cyan-400 border-cyan-500/25',
  slate: 'bg-slate-500/12 text-slate-400 border-slate-500/25',
};

export default function StatusBadge({ variant = 'slate', dot = true, children }) {
  const dotColor = {
    green: 'bg-emerald-500',
    orange: 'bg-brand-500',
    red: 'bg-rose-500',
    cyan: 'bg-cyan-500',
    slate: 'bg-slate-400',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border tracking-wide whitespace-nowrap ${
        VARIANTS[variant] || VARIANTS.slate
      }`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}
