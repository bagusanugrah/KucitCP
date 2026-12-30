import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Plus, RefreshCw, Edit3, Trash2, Ban } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function FirewallPage() {
  const { capabilities } = useAuth();
  const toast = useToast();
  const [data, setData] = useState({ engine: '-', rules: [], ipv6Rules: [], bans: [], ipsets: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('rules');
  const [addOpen, setAddOpen] = useState(false);
  const [editRule, setEditRule] = useState(null);
  const [banOpen, setBanOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/firewall');
      setData(res);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load firewall', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const ruleCols = [
    { key: 'rule', label: '#', render: (r) => <span className="font-mono text-xs text-[var(--text-muted)]">#{r.rule}</span> },
    { key: 'ACTION', label: 'Action', render: (r) => <StatusBadge variant={r.ACTION === 'ACCEPT' ? 'green' : 'red'}>{r.ACTION}</StatusBadge> },
    { key: 'PROTOCOL', label: 'Proto', render: (r) => <span className="font-mono text-xs">{r.PROTOCOL}</span> },
    { key: 'PORT', label: 'Port', render: (r) => <span className="font-mono text-xs font-semibold">{r.PORT}</span> },
    { key: 'IP', label: 'IP Source', render: (r) => <span className="font-mono text-xs">{r.IP}</span> },
    { key: 'COMMENT', label: 'Comment', render: (r) => <span className="text-xs text-[var(--text-muted)]">{r.COMMENT || '-'}</span> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => setDeleteTarget(r.rule)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Rule"><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  const banCols = [
    { key: 'ip', label: 'Banned IP', render: (r) => <span className="font-mono font-semibold text-xs text-rose-400">{r.ip}</span> },
    { key: 'CHAIN', label: 'Chain', render: (r) => <StatusBadge variant="orange" dot={false}>{r.CHAIN}</StatusBadge> },
    { key: 'DATE', label: 'Date', render: (r) => <span className="font-mono text-xs">{r.DATE} {r.TIME}</span> },
    {
      key: 'unban',
      label: '',
      align: 'right',
      render: (r) => (
        <button
          onClick={async () => {
            const res = await toast.runTask({
              pending: `Removing ban for ${r.ip}...`,
              task: () => api.del(`/api/firewall/bans/${encodeURIComponent(r.ip)}?chain=${encodeURIComponent(r.CHAIN || 'SSH')}`),
            });
            if (res.ok) load();
          }}
          className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
        >
          Unban
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-rose-400" />
            Firewall &amp; Fail2ban
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Active engine: <span className="font-mono text-brand-400">{data.engine}</span> • Manage port rules, source IPs, and banned IP lists.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          {capabilities?.hasEngine && (
            <button onClick={() => setBanOpen(true)} className="kucit-btn-ghost"><Ban className="w-4 h-4 text-rose-400" />Ban IP</button>
          )}
          <button onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Rule</button>
        </div>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('rules')} className={tab === 'rules' ? 'kucit-btn-primary py-2 text-xs' : 'kucit-btn-ghost py-2 text-xs'}>
          Rules IPv4 ({data.rules.length})
        </button>
        {capabilities?.hasEngine && (
          <button onClick={() => setTab('bans')} className={tab === 'bans' ? 'kucit-btn-primary py-2 text-xs' : 'kucit-btn-ghost py-2 text-xs'}>
            Fail2ban ({data.bans.length})
          </button>
        )}
      </div>

      {tab === 'rules' ? (
        <DataTable columns={ruleCols} rows={data.rules} loading={loading} rowKey={(r) => r.rule} />
      ) : (
        <DataTable columns={banCols} rows={data.bans} loading={loading} rowKey={(r) => `${r.ip}-${r.CHAIN}`} />
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Rule Firewall" size="sm">
        <RuleForm
          initial={{ action: 'ACCEPT', protocol: 'TCP', port: '8080', ip: '0.0.0.0/0', comment: '' }}
          onCancel={() => setAddOpen(false)}
          onSubmit={async (form) => {
            const r = await toast.runTask({
              pending: 'Adding firewall rule...',
              task: () => api.post('/api/firewall/rules', form),
            });
            if (r.ok) { setAddOpen(false); load(); }
          }}
        />
      </Modal>

      <Modal open={Boolean(editRule)} onClose={() => setEditRule(null)} title={`Edit Rule #${editRule}`} size="sm">
        {editRule && (
          <ConfigLoader deps={[editRule]} loader={() => api.get(`/api/firewall/rules/${encodeURIComponent(editRule)}`)}>
            {(res) => (
              <RuleForm
                initial={{
                  action: res.rule.ACTION || 'ACCEPT',
                  protocol: res.rule.PROTOCOL || 'TCP',
                  port: res.rule.PORT || '',
                  ip: res.rule.IP || '0.0.0.0/0',
                  comment: res.rule.COMMENT || '',
                }}
                onCancel={() => setEditRule(null)}
                onSubmit={async (form) => {
                  const r = await toast.runTask({
                    pending: `Saving rule #${editRule}...`,
                    task: () => api.put(`/api/firewall/rules/${encodeURIComponent(editRule)}`, form),
                  });
                  if (r.ok) { setEditRule(null); load(); }
                }}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <BanModal open={banOpen} onClose={() => setBanOpen(false)} onSaved={load} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Rule Firewall"
        message={`Delete firewall rule "${deleteTarget}"?`}
        confirmText="Delete Rule"
        onConfirm={async () => {
          const id = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting rule #${id}...`,
            task: () => api.del(`/api/firewall/rules/${encodeURIComponent(id)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function RuleForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Action</label>
          <select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} className="kucit-input font-mono text-xs">
            <option value="ACCEPT">ACCEPT</option>
            <option value="DROP">DROP</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Protocol</label>
          <select value={form.protocol} onChange={(e) => setForm({ ...form, protocol: e.target.value })} className="kucit-input font-mono text-xs">
            <option value="TCP">TCP</option>
            <option value="UDP">UDP</option>
            <option value="ICMP">ICMP</option>
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold text-[var(--text-muted)]">Port (e.g. 80,443 or 3000:3010)</label>
        <input required value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} className="kucit-input font-mono" />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address / CIDR</label>
        <input required value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} className="kucit-input font-mono" />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold text-[var(--text-muted)]">Comment</label>
        <input value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className="kucit-input text-xs" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Rule</button>
      </div>
    </form>
  );
}

function BanModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [ip, setIp] = useState('');
  const [chain, setChain] = useState('sshd');
  return (
    <Modal open={open} onClose={onClose} title="Ban IP Address" size="sm">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await toast.runTask({
            pending: `Banning IP ${ip}...`,
            task: () => api.post('/api/firewall/bans', { ip, chain }),
          });
          if (r.ok) { setIp(''); onClose(); onSaved(); }
        }}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
          <input required value={ip} onChange={(e) => setIp(e.target.value)} placeholder="1.2.3.4" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Chain</label>
          <select value={chain} onChange={(e) => setChain(e.target.value)} className="kucit-input font-mono">
            {[['sshd', 'SSH'], ['nginx-http-auth', 'WEB'], ['postfix', 'MAIL'], ['kucit', 'PANEL'], ['recidive', 'RECIDIVE']].map(([val, label]) => <option key={val} value={val}>{label}</option>)}
          </select>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Ban IP</button>
        </div>
      </form>
    </Modal>
  );
}
