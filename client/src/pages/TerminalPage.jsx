import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Terminal as TerminalIcon, RotateCw } from 'lucide-react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { getToken } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function TerminalPage() {
  const { session } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = params.get('mode') || 'shell';
  const containerRef = useRef(null);
  const [status, setStatus] = useState('connecting');
  const [reconnectKey, setReconnectKey] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: '"JetBrains Mono", monospace',
      theme: {
        background: '#090a0d',
        foreground: '#f4f4f6',
        cursor: '#f97316',
        selectionBackground: 'rgba(249, 115, 22, 0.35)',
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current);
    fit.fit();

    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws/terminal?token=${encodeURIComponent(getToken())}&mode=${encodeURIComponent(mode)}`;
    const ws = new WebSocket(wsUrl);
    setStatus('connecting');

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'ready') {
          setStatus('connected');
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
        } else if (msg.type === 'output') {
          term.write(msg.data);
        } else if (msg.type === 'error') {
          if (msg.data === 'SSH_DISCONNECTED') {
            toast.push({ type: 'error', title: 'SSH connection lost', message: 'Redirecting to login...' });
            navigate('/login', { replace: true });
          } else {
            term.writeln(`\r\n\x1b[31m${msg.data}\x1b[0m`);
          }
        } else if (msg.type === 'exit') {
          setStatus('closed');
          term.writeln(`\r\n\x1b[33m${msg.data}\x1b[0m`);
        }
      } catch {
        term.write(ev.data);
      }
    };

    ws.onclose = () => setStatus('closed');
    ws.onerror = () => setStatus('error');

    const disp = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    const onResize = () => {
      fit.fit();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      disp.dispose();
      ws.close();
      term.dispose();
    };
  }, [mode, reconnectKey, navigate, toast]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <TerminalIcon className="w-6 h-6 text-brand-500" />
            Live SSH Terminal
          </h1>
          <p className="text-xs text-[var(--text-muted)] font-mono mt-1">
            {session?.username}@{session?.host}:{session?.port} {mode === 'install-engine' ? '• Mode: Engine Installer' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge variant={status === 'connected' ? 'green' : status === 'connecting' ? 'orange' : 'red'}>
            {status}
          </StatusBadge>
          <button onClick={() => setReconnectKey((k) => k + 1)} className="kucit-btn-ghost py-1.5 text-xs">
            <RotateCw className="w-3.5 h-3.5" /> Reconnect
          </button>
        </div>
      </div>

      <div className="kucit-card p-3 bg-[#090a0d] overflow-hidden">
        <div ref={containerRef} className="w-full h-[68vh]" />
      </div>
    </div>
  );
}
