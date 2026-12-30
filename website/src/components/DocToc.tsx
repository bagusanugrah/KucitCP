'use client';

import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';

export interface TocHeading {
  id: string;
  text: string;
  level: 'h2' | 'h3';
}

function stripInlineSyntax(raw: string): string {
  return raw
    .replace(/\{icon:[A-Za-z0-9]+\}/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function DocToc({ headings }: { headings: TocHeading[] }) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id || '');

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const handleScroll = () => {
      const scrollY = window.scrollY + 130;
      let current = headings[0].id;
      for (const el of elements) {
        if (el.offsetTop <= scrollY) {
          current = el.id;
        }
      }
      setActiveId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <aside className="hidden xl:block w-60 shrink-0">
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pl-4 border-l border-[var(--border)]">
        <h5 className="text-xs font-bold tracking-tight text-[var(--fg)] mb-3">
          On this page
        </h5>
        <ul className="space-y-1.5 text-[13px]">
          {headings.map((h) => {
            const isActive = activeId === h.id;
            const clean = stripInlineSyntax(h.text);
            return (
              <li key={h.id} className="relative">
                {isActive && (
                  <span
                    className="absolute -left-[17px] top-0.5 bottom-0.5 w-[2px] rounded-full bg-copper-500 dark:bg-copper-400"
                    aria-hidden="true"
                  />
                )}
                <a
                  href={`#${h.id}`}
                  onClick={() => setActiveId(h.id)}
                  className={`flex items-start gap-1 leading-snug py-0.5 transition-colors ${
                    h.level === 'h3' ? 'pl-3' : ''
                  } ${
                    isActive
                      ? 'text-copper-600 dark:text-copper-400 font-medium'
                      : 'text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {h.level === 'h3' && (
                    <ChevronRight className="w-3 h-3 mt-1 shrink-0 opacity-60" />
                  )}
                  <span className="line-clamp-2">{clean}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
