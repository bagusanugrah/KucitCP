'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight, FileText } from 'lucide-react';
import { DOC_PAGES } from '@/lib/docs-data';

export function DocsSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matches = !q
    ? DOC_PAGES.slice(0, 8)
    : DOC_PAGES.filter((p) => {
        const hay = `${p.title} ${p.section} ${p.description} ${JSON.stringify(p.blocks)}`.toLowerCase();
        return hay.includes(q);
      });

  const go = (slug: string) => {
    router.push(`/docs/${slug}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center pt-[14vh] px-4">
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl site-card overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border)]">
          <Search className="w-4 h-4 text-copper-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search KucitCP docs (SSH, SSL, ConfigLoader, install...)"
            className="flex-1 bg-transparent outline-none text-sm text-[var(--fg)] placeholder:text-[var(--muted)]"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[var(--muted)]">
            ESC
          </kbd>
        </div>
        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {matches.length === 0 ? (
            <p className="text-sm text-[var(--muted)] text-center py-8">No documentation pages matched.</p>
          ) : (
            matches.map((p) => (
              <button
                key={p.slug}
                onClick={() => go(p.slug)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[var(--surface-2)] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-copper-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{p.title}</div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      {p.section} · {p.description}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
