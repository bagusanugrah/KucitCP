import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Plus, RefreshCw, Edit3, Trash2, PauseCircle, PlayCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

const PRESETS = [
  { label: 'Every Minute', v: { min: '*', hour: '*', day: '*', month: '*', wday: '*' } },
  { label: 'Every 5 Minutes', v: { min: '*/5', hour: '*', day: '*', month: '*', wday: '*' } },
  { label: 'Hourly', v: { min: '0', hour: '*', day: '*', month: '*', wday: '*' } },
  { label: 'Daily (00:00)', v: { min: '0', hour: '0', day: '*', month: '*', wday: '*' } },
  { label: 'Weekly', v: { min: '0', hour: '2', day: '*', month: '*', wday: '0' } },
];

export default function CronPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editJob, setEditJob] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/cron?user=${encodeURIComponent(activeUser)}`);
      setJobs(res.jobs || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load cron jobs', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => { load(); }, [load]);

  const columns = [
    { key: 'job', label: '#', render: (r) => <span className="font-mono text-xs text-[var(--text-muted)]">#{r.job}</span> },
    {
      key: 'schedule',
      label: 'Schedule',
      render: (r) => (
        <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] text-brand-400">
          {r.MIN} {r.HOUR} {r.DAY} {r.MONTH} {r.WDAY}
        </span>
      ),
    },
    { key: 'CMD', label: 'Command', render: (r) => <span className="font-mono text-xs break-all">{r.CMD}</span> },
    { key: 'STATUS', label: 'Status', render: (r) => r.SUSPENDED === 'yes' ? <StatusBadge variant="red">Suspended</StatusBadge> : <StatusBadge variant="green">Active</StatusBadge> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => setEditJob(r.job)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit Cron"><Edit3 className="w-4 h-4" /></button>
          <button onClick={() => setDeleteTarget(r.job)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Cron"><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-pink-400" />
            Cron Jobs
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">Automate scheduled scripts and workers with quick presets.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Cron</button>
        </div>
      </div>

      <DataTable columns={columns} rows={jobs} loading={loading} rowKey={(r) => r.job} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Cron Job" size="md">
        <CronForm
          initial={{ min: '*/5', hour: '*', day: '*', month: '*', wday: '*', cmd: '' }}
          onCancel={() => setAddOpen(false)}
          onSubmit={async (form) => {
            const res = await toast.runTask({
              pending: 'Adding cron job...',
              task: () => api.post('/api/cron', { user: activeUser, ...form }),
            });
            if (res.ok) { setAddOpen(false); load(); }
          }}
        />
      </Modal>

      <Modal open={Boolean(editJob)} onClose={() => setEditJob(null)} title={`Edit Cron Job #${editJob}`} size="md">
        {editJob && (
          <ConfigLoader
            deps={[editJob, activeUser]}
            loader={() => api.get(`/api/cron/${encodeURIComponent(editJob)}?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <CronForm
                initial={{
                  min: res.job.MIN || '*',
                  hour: res.job.HOUR || '*',
                  day: res.job.DAY || '*',
                  month: res.job.MONTH || '*',
                  wday: res.job.WDAY || '*',
                  cmd: res.job.CMD || '',
                }}
                onCancel={() => setEditJob(null)}
                onSubmit={async (form) => {
                  const r = await toast.runTask({
                    pending: `Saving cron job #${editJob}...`,
                    task: () => api.put(`/api/cron/${encodeURIComponent(editJob)}`, { user: activeUser, ...form }),
                  });
                  if (r.ok) { setEditJob(null); load(); }
                }}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Cron Job"
        message={`Delete cron job #${deleteTarget}?`}
        confirmText="Delete"
        onConfirm={async () => {
          const j = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting cron #${j}...`,
            task: () => api.del(`/api/cron/${encodeURIComponent(j)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function CronForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}
      className="space-y-4"
    >
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setForm((f) => ({ ...f, ...p.v }))}
            className="text-[11px] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 hover:border-brand-500/40 cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-2">
        {[['min', 'Min'], ['hour', 'Hour'], ['day', 'Day'], ['month', 'Mon'], ['wday', 'Dow']].map(([k, l]) => (
          <div key={k} className="space-y-1">
            <label className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">{l}</label>
            <input required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="kucit-input font-mono text-xs text-center" />
          </div>
        ))}
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-muted)]">Command</label>
        <input required value={form.cmd} onChange={(e) => setForm({ ...form, cmd: e.target.value })} placeholder="php /home/admin/web/domain.com/public_html/artisan schedule:run" className="kucit-input font-mono text-xs" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Cron</button>
      </div>
    </form>
  );
}
