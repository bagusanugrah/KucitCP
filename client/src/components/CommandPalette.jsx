import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Loader2 } from 'lucide-react';
import { api } from '../lib/api.js';

const SHORTCUTS = [
  { label: 'Dashboard Telemetry', to: '/' },
  { label: 'Web Domains & SSL', to: '/web' },
  { label: 'DNS Zones & Records', to: '/dns' },
  { label: 'Mail Domains & Accounts', to: '/mail' },
  { label: 'Databases (MySQL / PgSQL)', to: '/databases' },
  { label: 'Users & Packages', to: '/users' },
  { label: 'Cron Jobs', to: '/cron' },
  { label: 'Backups & Restore', to: '/backups' },
  { label: 'Firewall & Fail2ban', to: '/firewall' },
  { label: 'SFTP File Manager', to: '/files' },
  { label: 'Server Services & Configs', to: '/server' },
  { label: 'Live SSH Terminal', to: '/terminal' },
];

export default function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState([]);
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      setQuery('');
      setRemote([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setRemote([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get(`/api/server/search?q=${encodeURIComponent(query.trim())}`);
        setRemote(res.results || []);
      } catch {
        setRemote([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const filteredLocal = SHORTCUTS.filter((s) =>
    s.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  const go = (to) => {
    navigate(to);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[14vh] px-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl kucit-card overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-brand-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, domains, databases, users..."
            className="flex-1 bg-transparent outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {searching && <Loader2 className="w-4 h-4 animate-spin text-[var(--text-muted)]" />}
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--text-muted)]">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {remote.length > 0 && (
            <div className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Server Results
            </div>
          )}
          {remote.map((r, i) => (
            <button
              key={`${r.type}-${r.name}-${i}`}
              onClick={() => go(r.to)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-[var(--bg-surface-2)] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 font-mono text-xs">
                <span className="uppercase px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-400 text-[10px]">
                  {r.type}
                </span>
                {r.name}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </button>
          ))}
          <div className="px-2 pt-2 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Quick Navigation
          </div>
          {filteredLocal.map((s) => (
            <button
              key={s.to}
              onClick={() => go(s.to)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm hover:bg-[var(--bg-surface-2)] transition-colors cursor-pointer"
            >
              <span>{s.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
