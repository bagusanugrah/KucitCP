import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Loader2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(({ type = 'info', title, message = '', duration = 4500 }) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-5), { id, type, title, message }]);
    if (duration > 0 && type !== 'loading') {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const update = useCallback((id, patch) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
    if (patch.type && patch.type !== 'loading') {
      const duration = patch.duration ?? (patch.type === 'error' ? 6500 : patch.type === 'warning' ? 7500 : 4200);
      setTimeout(() => dismiss(id), duration);
    }
  }, [dismiss]);

  // Run any save/action asynchronously in background with live notification — NO page reload!
  const runTask = useCallback(
    async ({ pending = 'Saving changes in the background...', success, errorPrefix = 'Operation failed', task }) => {
      const id = push({ type: 'loading', title: pending, message: 'Please wait while the operation completes...' });
      try {
        const res = await task();
        if (res?.warning) {
          update(id, {
            type: 'warning',
            title: res.message || success || 'Saved with warning',
            message: res.warning,
            duration: 7500,
          });
        } else {
          update(id, {
            type: 'success',
            title: success || res?.message || 'Saved successfully',
            message: res?.message && success ? res.message : '',
          });
        }
        return { ok: true, data: res };
      } catch (err) {
        update(id, {
          type: 'error',
          title: errorPrefix,
          message: err?.message || 'An error occurred on the server',
        });
        return { ok: false, error: err };
      }
    },
    [push, update]
  );

  const value = { push, update, dismiss, runTask };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const styles = {
            loading: 'border-brand-500/40 bg-[var(--bg-surface)]',
            success: 'border-emerald-500/40 bg-[var(--bg-surface)]',
            warning: 'border-amber-500/50 bg-[var(--bg-surface)]',
            error: 'border-rose-500/50 bg-[var(--bg-surface)]',
            info: 'border-cyan-500/40 bg-[var(--bg-surface)]',
          }[t.type] || 'border-[var(--border-subtle)] bg-[var(--bg-surface)]';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-2xl backdrop-blur-xl transition-all duration-200 ${styles}`}
            >
              <div className="mt-0.5 shrink-0">
                {t.type === 'loading' && <Loader2 className="w-5 h-5 text-brand-500 animate-spin" />}
                {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-400" />}
                {t.type === 'error' && <AlertTriangle className="w-5 h-5 text-rose-500" />}
                {t.type === 'info' && <Info className="w-5 h-5 text-cyan-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">{t.title}</p>
                {t.message && (
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 break-words">{t.message}</p>
                )}
              </div>
              {t.type !== 'loading' && (
                <button
                  onClick={() => dismiss(t.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
