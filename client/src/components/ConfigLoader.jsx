import React, { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, RefreshCw, Loader2 } from 'lucide-react';

/**
 * ConfigLoader — enforces KucitCP's strict existing-config UX:
 * 1. Shows loading skeleton + spinner while fetching existing config from server.
 * 2. Stops loading and calls children(data) once populated.
 * 3. On failure: shows clear error state and NEVER renders the form!
 * 4. On SSH disconnect: api.js automatically redirects to /login immediately.
 */
export default function ConfigLoader({
  loader,
  deps = [],
  label = 'Loading configuration from server...',
  errorTitle = 'Failed to load configuration',
  children,
}) {
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [data, setData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const runLoad = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    setData(null);
    try {
      const result = await loader();
      setData(result);
      setStatus('ready');
    } catch (err) {
      if (err?.isDisconnect) {
        // api.js already triggers immediate redirect to /login
        return;
      }
      setErrorMsg(err?.message || 'Could not fetch configuration data from the server.');
      setStatus('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    runLoad();
  }, [runLoad]);

  if (status === 'loading') {
    return (
      <div className="space-y-4 py-2" aria-busy="true">
        <div className="flex items-center gap-2.5 text-sm font-medium text-brand-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{label}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="skeleton h-3.5 w-28" />
              <div className="skeleton h-10 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <div className="skeleton h-3.5 w-36" />
          <div className="skeleton h-24 w-full" />
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 flex items-center justify-center">
          <AlertOctagon className="w-6 h-6 text-rose-500" />
        </div>
        <div className="space-y-1">
          <h4 className="text-base font-bold text-[var(--text-primary)]">{errorTitle}</h4>
          <p className="text-sm text-rose-400 break-words max-w-md mx-auto">{errorMsg}</p>
          <p className="text-xs text-[var(--text-muted)] pt-1">
            The form is intentionally hidden so existing server configuration cannot be overwritten accidentally.
          </p>
        </div>
        <button onClick={runLoad} className="kucit-btn-ghost border-rose-500/30 hover:bg-rose-500/15">
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  return typeof children === 'function' ? children(data, runLoad) : children;
}
