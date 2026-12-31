import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Plus, RefreshCw, Users, Edit3, Trash2, KeyRound, PauseCircle, PlayCircle, List } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function MailPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [domains, setDomains] = useState([]);
  const [provisioned, setProvisioned] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editDomain, setEditDomain] = useState(null);
  const [accDomain, setAccDomain] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [accLoading, setAccLoading] = useState(false);
  const [dkimInfo, setDkimInfo] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [newAcc, setNewAcc] = useState({ account: '', password: '', quota: 'unlimited', aliases: '', fwd: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/mail?user=${encodeURIComponent(activeUser)}`);
      setDomains(res.domains || []);
      setProvisioned(Boolean(res.provisioned));
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load mail domains', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openAccounts = async (domain) => {
    setAccDomain(domain);
    setAccLoading(true);
    try {
      const res = await api.get(`/api/mail/${encodeURIComponent(domain)}/accounts?user=${encodeURIComponent(activeUser)}`);
      setAccounts(res.accounts || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load mail accounts', message: err.message });
    } finally {
      setAccLoading(false);
    }
  };

  const openDkim = async (domain) => {
    try {
      const res = await api.get(`/api/mail/${encodeURIComponent(domain)}/dkim?user=${encodeURIComponent(activeUser)}`);
      setDkimInfo({ domain, data: res.dkim });
    } catch (err) {
      toast.push({ type: 'error', title: 'Failed to load DKIM', message: err.message });
    }
  };

  const openQueue = async () => {
    setQueueOpen(true);
    try {
      const res = await api.get('/api/mail/queue');
      setQueue(res.queue || []);
    } catch (err) {
      toast.push({ type: 'error', title: 'Failed to load mail queue', message: err.message });
    }
  };

  const toggleSuspend = async (row) => {
    const isSusp = row.SUSPENDED === 'yes';
    const r = await toast.runTask({
      pending: `${isSusp ? 'Enabling' : 'Suspending'} mail domain ${row.domain}...`,
      task: () => api.post(`/api/mail/${encodeURIComponent(row.domain)}/${isSusp ? 'unsuspend' : 'suspend'}`, { user: activeUser }),
    });
    if (r.ok) load();
  };

  const addAccount = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Creating mailbox ${newAcc.account}@${accDomain}...`,
      task: () => api.post(`/api/mail/${encodeURIComponent(accDomain)}/accounts`, { user: activeUser, ...newAcc }),
    });
    if (res.ok) {
      setNewAcc({ account: '', password: '', quota: 'unlimited', aliases: '', fwd: '' });
      openAccounts(accDomain);
      load();
    }
  };

  const columns = [
    { key: 'domain', label: 'Mail Domain', render: (r) => <span className="font-mono font-semibold">{r.domain}</span> },
    { key: 'ACCOUNTS', label: 'Accounts', render: (r) => <StatusBadge variant="cyan">{r.ACCOUNTS ?? 0}</StatusBadge> },
    { key: 'ANTISPAM', label: 'AntiSpam', render: (r) => <StatusBadge variant={r.ANTISPAM === 'yes' ? 'green' : 'slate'}>{r.ANTISPAM || 'no'}</StatusBadge> },
    { key: 'DKIM', label: 'DKIM', render: (r) => <StatusBadge variant={r.DKIM_LIVE === 'yes' ? 'green' : r.DKIM === 'yes' ? 'cyan' : 'slate'}>{r.DKIM_LIVE === 'yes' ? 'Live Key' : r.DKIM || 'no'}</StatusBadge> },
    { key: 'STATUS', label: 'Status', render: (r) => r.SUSPENDED === 'yes' ? <StatusBadge variant="red">Suspended</StatusBadge> : <StatusBadge variant="green">Active</StatusBadge> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => openAccounts(r.domain)} className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer" title="Manage Mailboxes">
            <Users className="w-4 h-4" />
          </button>
          <button onClick={() => openDkim(r.domain)} className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer" title="View DKIM DNS">
            <KeyRound className="w-4 h-4" />
          </button>
          <button onClick={() => setEditDomain(r.domain)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit Domain">
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => toggleSuspend(r)}
            className="p-1.5 rounded-lg hover:bg-amber-500/15 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
            title={r.SUSPENDED === 'yes' ? 'Unsuspend Mail Domain' : 'Suspend Mail Domain'}
          >
            {r.SUSPENDED === 'yes' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
          </button>
          <button onClick={() => setDeleteTarget(r.domain)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Domain">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Mail className="w-6 h-6 text-emerald-400" />
            Mail Server &amp; Accounts
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {provisioned
              ? 'Postfix + Dovecot virtual Maildir stack active — manage domains, mailboxes, OpenDKIM, aliases, and forwarding.'
              : 'Postfix/Dovecot not detected yet — domains save in mail.json until you install the mail stack via Kucit Engine.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={openQueue} className="kucit-btn-ghost"><List className="w-4 h-4" />Queue</button>
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button disabled={!capabilities?.hasEngine} onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Mail Domain</button>
        </div>
      </div>

      <DataTable columns={columns} rows={domains} loading={loading} rowKey={(r) => r.domain} searchPlaceholder="Search mail domains..." />

      <AddMailModal open={addOpen} onClose={() => setAddOpen(false)} user={activeUser} onSaved={load} />

      <Modal open={Boolean(editDomain)} onClose={() => setEditDomain(null)} title={`Edit Mail Domain: ${editDomain}`} size="md">
        {editDomain && (
          <ConfigLoader
            deps={[editDomain, activeUser]}
            loader={() => api.get(`/api/mail/${encodeURIComponent(editDomain)}?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <EditMailForm
                initial={res.domain}
                user={activeUser}
                onDone={() => { setEditDomain(null); load(); }}
                onCancel={() => setEditDomain(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <Modal open={Boolean(accDomain)} onClose={() => setAccDomain(null)} title={`Accounts Email: @${accDomain}`} size="xl">
        <div className="space-y-4">
          <form onSubmit={addAccount} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-2)]/60">
            <input required value={newAcc.account} onChange={(e) => setNewAcc({ ...newAcc, account: e.target.value })} placeholder="info / admin" className="kucit-input font-mono text-xs" />
            <input required type="password" value={newAcc.password} onChange={(e) => setNewAcc({ ...newAcc, password: e.target.value })} placeholder="Password" className="kucit-input font-mono text-xs" />
            <input value={newAcc.quota} onChange={(e) => setNewAcc({ ...newAcc, quota: e.target.value })} placeholder="Quota MB / unlimited" className="kucit-input font-mono text-xs" />
            <input value={newAcc.fwd} onChange={(e) => setNewAcc({ ...newAcc, fwd: e.target.value })} placeholder="Forward to (optional)" className="kucit-input font-mono text-xs" />
            <button type="submit" className="kucit-btn-primary text-xs py-2"><Plus className="w-3.5 h-3.5" />Create Accounts</button>
          </form>
          <DataTable
            loading={accLoading}
            rows={accounts}
            rowKey={(r) => r.account}
            columns={[
              { key: 'account', label: 'Email', render: (r) => <span className="font-mono font-semibold text-xs">{r.account}@{accDomain}</span> },
              { key: 'QUOTA', label: 'Quota', render: (r) => <span className="font-mono text-xs">{r.U_DISK ?? 0} / {r.QUOTA || 'unlimited'}</span> },
              { key: 'FWD', label: 'Forward', render: (r) => <span className="font-mono text-xs">{r.FWD || '-'}</span> },
              {
                key: 'del',
                label: '',
                align: 'right',
                render: (r) => (
                  <button
                    onClick={async () => {
                      const res = await toast.runTask({
                        pending: `Deleting ${r.account}@${accDomain}...`,
                        task: () => api.del(`/api/mail/${encodeURIComponent(accDomain)}/accounts/${encodeURIComponent(r.account)}?user=${encodeURIComponent(activeUser)}`),
                      });
                      if (res.ok) openAccounts(accDomain);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ),
              },
            ]}
          />
        </div>
      </Modal>

      <Modal open={Boolean(dkimInfo)} onClose={() => setDkimInfo(null)} title={`DKIM / SPF / DMARC: ${dkimInfo?.domain}`} size="lg">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <StatusBadge variant={dkimInfo?.data?.isLiveKey ? 'green' : 'orange'}>
              {dkimInfo?.data?.isLiveKey ? 'Live OpenDKIM Key' : 'Template Only (No Key)'}
            </StatusBadge>
            <span className="text-xs font-mono text-[var(--text-muted)]">{dkimInfo?.data?.selector}</span>
          </div>
          <pre className="p-4 rounded-xl bg-black/80 text-cyan-300 font-mono text-xs overflow-auto max-h-80 whitespace-pre-wrap">
{`DKIM TXT (${dkimInfo?.data?.selector}):
${dkimInfo?.data?.DKIM_TXT || '-'}

SPF TXT (@):
${dkimInfo?.data?.SPF || '-'}

DMARC TXT (_dmarc):
${dkimInfo?.data?.DMARC || '-'}`}
          </pre>
        </div>
      </Modal>

      <Modal open={queueOpen} onClose={() => setQueueOpen(false)} title="Postfix Mail Queue" size="lg">
        {queue.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-8 text-center">Mail queue is empty.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto font-mono text-xs">
            {queue.map((q) => (
              <div key={q.id} className="p-2.5 rounded-lg bg-[var(--bg-surface-2)]/60">
                <span className="text-brand-400 font-semibold">{q.id}</span> ({q.size} B) — {q.info}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Mail Domain"
        message={`Delete mail domain "${deleteTarget}" and all of its mailboxes?`}
        confirmText="Delete Mail Domain"
        onConfirm={async () => {
          const d = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting mail domain ${d}...`,
            task: () => api.del(`/api/mail/${encodeURIComponent(d)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddMailModal({ open, onClose, user, onSaved }) {
  const toast = useToast();
  const [domain, setDomain] = useState('');
  const [antispam, setAntispam] = useState(true);
  const [antivirus, setAntivirus] = useState(true);
  const [dkim, setDkim] = useState(true);

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Adding mail domain ${domain}...`,
      task: () => api.post('/api/mail', { user, domain, antispam, antivirus, dkim }),
    });
    if (res.ok) {
      setDomain('');
      onClose(); onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Mail Domain" size="sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Domain</label>
          <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" className="kucit-input font-mono" />
        </div>
        <div className="flex flex-wrap gap-4 text-xs">
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={antispam} onChange={(e) => setAntispam(e.target.checked)} className="accent-orange-500" />AntiSpam</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={antivirus} onChange={(e) => setAntivirus(e.target.checked)} className="accent-orange-500" />AntiVirus</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={dkim} onChange={(e) => setDkim(e.target.checked)} className="accent-orange-500" />DKIM</label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}

function EditMailForm({ initial, user, onDone, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    antispam: initial.ANTISPAM === 'yes',
    antivirus: initial.ANTIVIRUS === 'yes',
    dkim: initial.DKIM === 'yes',
    rejectSpam: initial.REJECT === 'yes',
    catchall: initial.CATCHALL || '',
    rateLimit: initial.RATE_LIMIT || '200',
    webmail: initial.WEBMAIL || '',
    ssl: false,
  });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving configuration for mail ${initial.domain}...`,
      task: () => api.put(`/api/mail/${encodeURIComponent(initial.domain)}`, { user, ...form }),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-[var(--bg-surface-2)]/60 text-xs">
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.antispam} onChange={(e) => setForm({ ...form, antispam: e.target.checked })} className="accent-orange-500" />AntiSpam</label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.antivirus} onChange={(e) => setForm({ ...form, antivirus: e.target.checked })} className="accent-orange-500" />AntiVirus</label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.dkim} onChange={(e) => setForm({ ...form, dkim: e.target.checked })} className="accent-orange-500" />DKIM</label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.rejectSpam} onChange={(e) => setForm({ ...form, rejectSpam: e.target.checked })} className="accent-orange-500" />Reject Spam</label>
        <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.ssl} onChange={(e) => setForm({ ...form, ssl: e.target.checked })} className="accent-orange-500" />Issue LE SSL</label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Catch-all Email</label>
          <input value={form.catchall} onChange={(e) => setForm({ ...form, catchall: e.target.value })} placeholder="optional" className="kucit-input font-mono text-xs" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Rate Limit (/hour)</label>
          <input value={form.rateLimit} onChange={(e) => setForm({ ...form, rateLimit: e.target.value })} className="kucit-input font-mono text-xs" />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Changes</button>
      </div>
    </form>
  );
}
