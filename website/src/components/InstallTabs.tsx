'use client';

import React, { useState } from 'react';
import { Copy, Check, Terminal, MousePointerClick } from 'lucide-react';

const TABS = [
  {
    id: 'linux',
    label: 'Linux / macOS',
    cmd: `git clone https://github.com/bagusanugrah/KucitCP.git && cd KucitCP && bash install.sh`,
    note: 'Auto-installs curl & Node.js 22 LTS if missing, sets up systemd user service on port 47831, and opens your browser.',
  },
  {
    id: 'windows',
    label: 'Windows (PowerShell)',
    cmd: `git clone https://github.com/bagusanugrah/KucitCP.git; cd KucitCP; powershell -ExecutionPolicy Bypass -File .\\install.ps1`,
    note: 'Auto-installs Node.js 22 LTS via winget (MSI fallback), runs hidden on login, adds Desktop shortcut & opens browser.',
  },
  {
    id: 'bat',
    label: 'Windows (1-Click)',
    cmd: '',
    isGui: true,
    note: 'Auto-installs Node.js 22 LTS via winget (MSI fallback), adds a Desktop shortcut, and opens your browser automatically.',
  },
  {
    id: 'manual',
    label: 'Manual Dev',
    cmd: `npm run install:all && npm run build && npm start`,
    note: 'For contributors or custom process managers. Starts locally at http://127.0.0.1:47831.',
  },
];

export function InstallTabs() {
  const [active, setActive] = useState('linux');
  const [copied, setCopied] = useState(false);
  const current = TABS.find((t) => t.id === active) || TABS[0];

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="site-card overflow-hidden max-w-3xl mx-auto text-left">
      <div className="flex flex-wrap items-center gap-1 p-2 border-b border-[var(--border)] bg-[var(--surface-2)]/60">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActive(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              active === t.id
                ? 'bg-copper-500 text-white shadow'
                : 'text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {current.isGui ? (
        <div className="p-4 bg-[var(--surface)] text-[var(--fg)] flex items-start gap-3">
          <MousePointerClick className="w-4 h-4 text-copper-500 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm leading-relaxed">
            Download the repository ZIP (or release archive), extract the folder, and double-click{' '}
            <strong className="font-semibold">install.bat</strong> — no terminal commands required.
          </p>
        </div>
      ) : (
        <div className="p-4 bg-[var(--code-bg)] text-[var(--code-fg)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 font-mono text-xs sm:text-sm overflow-x-auto">
            <Terminal className="w-4 h-4 text-copper-400 shrink-0" />
            <code className="whitespace-nowrap">{current.cmd}</code>
          </div>
          <button
            onClick={onCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
      <div className="px-4 py-2.5 text-xs text-[var(--muted)] border-t border-[var(--border)]">
        {current.note}
      </div>
    </div>
  );
}
