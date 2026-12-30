'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { DOC_PAGES, DOC_SECTIONS } from '@/lib/docs-data';

export function DocsSidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const navContent = (
    <nav className="space-y-6">
      {DOC_SECTIONS.map((section) => {
        const items = DOC_PAGES.filter((p) => p.section === section);
        return (
          <div key={section} className="space-y-1.5">
            <h4 className="px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              {section}
            </h4>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const href = item.slug === 'introduction' ? '/docs' : `/docs/${item.slug}`;
                const active = pathname === href || pathname === `/docs/${item.slug}`;
                return (
                  <li key={item.slug}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      className={`block px-3 py-1.5 rounded-lg text-[13.5px] transition-colors ${
                        active
                          ? 'text-copper-600 dark:text-copper-400 font-semibold bg-copper-500/10'
                          : 'text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle */}
      <div className="lg:hidden mb-4">
        <button
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-medium cursor-pointer"
        >
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          Documentation Menu
        </button>
        {open && <div className="mt-3 site-card p-4">{navContent}</div>}
      </div>

      {/* Desktop sticky rail */}
      <aside className="hidden lg:block w-72 shrink-0">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-3">
          {navContent}
        </div>
      </aside>
    </>
  );
}
