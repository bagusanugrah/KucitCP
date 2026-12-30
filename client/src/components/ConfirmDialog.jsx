import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal.jsx';

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmText = 'Yes, Continue',
  danger = true,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="flex gap-4">
        <div
          className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
            danger ? 'bg-rose-500/15 text-rose-500' : 'bg-brand-500/15 text-brand-500'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">{message}</p>
      </div>
      <div className="flex justify-end gap-2.5 mt-6">
        <button onClick={onClose} className="kucit-btn-ghost">
          Cancel
        </button>
        <button
          onClick={() => {
            onClose?.();
            onConfirm?.();
          }}
          className={
            danger
              ? 'inline-flex items-center justify-center rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm px-4 py-2 transition-colors cursor-pointer'
              : 'kucit-btn-primary'
          }
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}
