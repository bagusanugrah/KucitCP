'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, Sun, Moon, Github, Menu, X } from 'lucide-react';
import { KucitLogo } from './KucitLogo';
import { useTheme } from './ThemeProvider';
import { DocsSearchModal } from './DocsSearchModal';

const LINKS = [
  { href: '/docs', label: 'Documentation' },
  { href: '/download', label: 'Download' },
  { href: '/changelog', label: 'Changelog' },
  { href: '/docs/community/contributing', label: 'Contribute' },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2.5 group">
              <KucitLogo size={34} />
              <span className="text-lg font-extrabold tracking-tight">
                Kucit<span className="text-copper-500">CP</span>
              </span>
            </Link>
            <nav className="hidden md:flex items-center gap-1">
              {LINKS.map((l) => {
                const active =
                  l.href === '/docs'
                    ? pathname === '/docs' || (pathname.startsWith('/docs/') && !pathname.startsWith('/docs/community/contributing'))
                    : pathname === l.href;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'text-copper-600 dark:text-copper-400 bg-copper-500/10'
                        : 'text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-2)]'
                    }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-copper-500/40 text-xs text-[var(--muted)] w-48 lg:w-56 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="flex-1 text-left truncate">Search docs...</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-2)]">⌘K</kbd>
            </button>

            <button
              onClick={toggle}
              className="p-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-copper-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <a
              href="https://github.com/bagusanugrah/KucitCP"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub repository"
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-copper-500/40 text-xs font-semibold transition-colors"
            >
              <Github className="w-4 h-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-[var(--border)] cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 space-y-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-[var(--surface-2)]"
              >
                {l.label}
              </Link>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                setSearchOpen(true);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-copper-400 hover:bg-[var(--surface-2)]"
            >
              Search Docs (⌘K)
            </button>
            <a
              href="https://github.com/bagusanugrah/KucitCP"
              target="_blank"
              rel="noreferrer"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium hover:bg-[var(--surface-2)]"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          </div>
        )}
      </header>

      <DocsSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
