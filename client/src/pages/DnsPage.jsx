import React, { useCallback, useEffect, useState } from 'react';
import {
  Network,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  List,
  Shield,
  PauseCircle,
  PlayCircle,
  Check,
  X,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

const TPL_LABELS = {
  default: 'default — Standard web + mail + SRV',
  'default-nomail': 'default-nomail — Web only (no mail/MX/SPF)',
  'child-ns': 'child-ns — Custom nameserver glue (ns1/ns2 A)',
  gmail: 'gmail — Google Workspace MX & SPF',
  office365: 'office365 — Microsoft 365 MX/SRV/CNAME',
  zoho: 'zoho — Zoho Mail MX & SPF',
};

const TPL_HINTS = {
  default: 'Creates NS, @ (A), www/ftp (CNAME), mail (A), webmail, MX, SPF, DMARC, and mail SRV records.',
  'default-nomail': 'Creates NS, @ (A), www (CNAME), and ftp (CNAME) only — ideal when email is handled elsewhere.',
  'child-ns': 'Uses ns1/ns2.<domain> and automatically creates A glue records for both nameservers plus mail/SPF/DMARC.',
  gmail: 'Configures Google Workspace MX records and includes _spf.google.com.',
  office365: 'Configures Microsoft 365 autodiscover, SIP, Teams/Lync CNAME/SRV, and SPF/DMARC records.',
  zoho: 'Configures Zoho Mail MX records (mx/mx2/mx3.zoho.com) and includes zoho.com in SPF.',
};

const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR'];

export default function DnsPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [templates, setTemplates] = useState(Object.keys(TPL_LABELS));
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editZone, setEditZone] = useState(null);
  const [recordsZone, setRecordsZone] = useState(null);
  const [records, setRecords] = useState([]);
  const [recLoading, setRecLoading] = useState(false);
  const [deleteZone, setDeleteZone] = useState(null);
  const [newRec, setNewRec] = useState({ record: '@', type: 'A', value: '', priority: '', ttl: '14400' });
  const [editingRecId, setEditingRecId] = useState(null);
  const [editRec, setEditRec] = useState({ record: '', type: 'A', value: '', priority: '', ttl: '14400' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, tplRes] = await Promise.all([
        api.get(`/api/dns?user=${encodeURIComponent(activeUser)}`),
        api.get('/api/dns/templates').catch(() => ({ templates: Object.keys(TPL_LABELS) })),
      ]);
      setZones(res.zones || []);
      if (Array.isArray(tplRes?.templates) && tplRes.templates.length > 0) {
        setTemplates(tplRes.templates);
      }
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load DNS zones', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openRecords = async (domain) => {
    setRecordsZone(domain);
    setEditingRecId(null);
    setRecLoading(true);
    try {
      const res = await api.get(`/api/dns/${encodeURIComponent(domain)}/records?user=${encodeURIComponent(activeUser)}`);
      setRecords(res.records || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load DNS records', message: err.message });
    } finally {
      setRecLoading(false);
    }
  };

  const addRecord = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Adding DNS record ${newRec.record}...`,
      task: () => api.post(`/api/dns/${encodeURIComponent(recordsZone)}/records`, { user: activeUser, ...newRec }),
    });
    if (res.ok) {
      setNewRec({ record: '', type: 'A', value: '', priority: '', ttl: '14400' });
      openRecords(recordsZone);
      load();
    }
  };

  const saveEditRecord = async (id) => {
    const res = await toast.runTask({
      pending: `Updating record #${id}...`,
      task: () => api.put(`/api/dns/${encodeURIComponent(recordsZone)}/records/${id}`, { user: activeUser, ...editRec }),
    });
    if (res.ok) {
      setEditingRecId(null);
      openRecords(recordsZone);
    }
  };

  const toggleZoneSuspend = async (row) => {
    const isSusp = row.SUSPENDED === 'yes';
    const r = await toast.runTask({
      pending: `${isSusp ? 'Enabling' : 'Suspending'} zone ${row.domain}...`,
      task: () => api.post(`/api/dns/${encodeURIComponent(row.domain)}/${isSusp ? 'unsuspend' : 'suspend'}`, { user: activeUser }),
    });
    if (r.ok) load();
  };

  const toggleRecordSuspend = async (rec) => {
    const isSusp = rec.SUSPENDED === 'yes';
    const r = await toast.runTask({
      pending: `${isSusp ? 'Enabling' : 'Suspending'} record #${rec.id}...`,
      task: () =>
        api.post(`/api/dns/${encodeURIComponent(recordsZone)}/records/${rec.id}/${isSusp ? 'unsuspend' : 'suspend'}`, {
          user: activeUser,
        }),
    });
    if (r.ok) openRecords(recordsZone);
  };

  const columns = [
    {
      key: 'domain',
      label: 'Zone Domain',
      render: (r) => (
        <div>
          <div className="font-mono font-semibold">{r.domain}</div>
          {r.EXP && <div className="text-[11px] font-mono text-[var(--text-muted)]">Exp: {r.EXP}</div>}
        </div>
      ),
    },
    { key: 'IP', label: 'IP', render: (r) => <span className="font-mono text-xs">{r.IP}</span> },
    { key: 'RECORDS', label: 'Records', render: (r) => <StatusBadge variant="cyan">{r.RECORDS ?? 0} rec</StatusBadge> },
    { key: 'TPL', label: 'Template', render: (r) => <span className="font-mono text-xs">{r.TPL || 'default'}</span> },
    {
      key: 'STATUS',
      label: 'Status',
      render: (r) => (r.SUSPENDED === 'yes' ? <StatusBadge variant="red">Suspended</StatusBadge> : <StatusBadge variant="green">Active</StatusBadge>),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => openRecords(r.domain)} className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer" title="Manage Records">
            <List className="w-4 h-4" />
          </button>
          <button onClick={() => setEditZone(r.domain)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit Zone">
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => toggleZoneSuspend(r)}
            className="p-1.5 rounded-lg hover:bg-amber-500/15 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
            title={r.SUSPENDED === 'yes' ? 'Unsuspend Zone' : 'Suspend Zone'}
          >
            {r.SUSPENDED === 'yes' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
          </button>
          <button onClick={() => setDeleteZone(r.domain)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Zone">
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
            <Network className="w-6 h-6 text-cyan-400" />
            DNS Zones &amp; Records
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage Bind9 zones, templates (default, no-mail, child-ns, Google, Microsoft 365, Zoho), records, TTL, and expiration.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button disabled={!capabilities?.hasEngine} onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Zone</button>
        </div>
      </div>

      {!capabilities?.hasEngine && (
        <div className="kucit-card p-4 text-sm text-[var(--text-muted)] border-amber-500/30">
          Full DNS zone management requires Kucit Engine (Bind9). You can still edit raw Bind9 config in <strong>Server &amp; Config</strong>.
        </div>
      )}

      <DataTable columns={columns} rows={zones} loading={loading} rowKey={(r) => r.domain} searchPlaceholder="Search DNS zones..." />

      <AddZoneModal open={addOpen} onClose={() => setAddOpen(false)} user={activeUser} templates={templates} onSaved={load} />

      <Modal open={Boolean(editZone)} onClose={() => setEditZone(null)} title={`Edit DNS Zone: ${editZone}`} size="md">
        {editZone && (
          <ConfigLoader
            deps={[editZone, activeUser]}
            loader={() => api.get(`/api/dns/${encodeURIComponent(editZone)}?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <EditZoneForm
                initial={res.zone}
                user={activeUser}
                templates={templates}
                onDone={() => { setEditZone(null); load(); }}
                onCancel={() => setEditZone(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <Modal open={Boolean(recordsZone)} onClose={() => setRecordsZone(null)} title={`DNS Records: ${recordsZone}`} size="xl">
        <div className="space-y-4">
          <form onSubmit={addRecord} className="grid grid-cols-2 sm:grid-cols-7 gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-2)]/60">
            <input required value={newRec.record} onChange={(e) => setNewRec({ ...newRec, record: e.target.value })} placeholder="@ / www" className="kucit-input font-mono text-xs" />
            <select value={newRec.type} onChange={(e) => setNewRec({ ...newRec, type: e.target.value })} className="kucit-input font-mono text-xs">
              {RECORD_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input required value={newRec.value} onChange={(e) => setNewRec({ ...newRec, value: e.target.value })} placeholder="IP / Target / TXT" className="kucit-input font-mono text-xs sm:col-span-2" />
            <input value={newRec.priority} onChange={(e) => setNewRec({ ...newRec, priority: e.target.value })} placeholder="Prio" className="kucit-input font-mono text-xs" />
            <input value={newRec.ttl} onChange={(e) => setNewRec({ ...newRec, ttl: e.target.value })} placeholder="TTL" className="kucit-input font-mono text-xs" />
            <button type="submit" className="kucit-btn-primary text-xs py-2"><Plus className="w-3.5 h-3.5" />Add</button>
          </form>

          <DataTable
            loading={recLoading}
            rows={records}
            rowKey={(r) => r.id}
            searchPlaceholder="Search records..."
            columns={[
              {
                key: 'RECORD',
                label: 'Record',
                render: (r) =>
                  editingRecId === r.id ? (
                    <input value={editRec.record} onChange={(e) => setEditRec({ ...editRec, record: e.target.value })} className="kucit-input py-1 px-2 font-mono text-xs w-28" />
                  ) : (
                    <span className={`font-mono font-semibold text-xs ${r.SUSPENDED === 'yes' ? 'line-through opacity-55' : ''}`}>{r.RECORD}</span>
                  ),
              },
              {
                key: 'TYPE',
                label: 'Type',
                render: (r) =>
                  editingRecId === r.id ? (
                    <select value={editRec.type} onChange={(e) => setEditRec({ ...editRec, type: e.target.value })} className="kucit-input py-1 px-2 font-mono text-xs w-24">
                      {RECORD_TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  ) : (
                    <StatusBadge variant={r.SUSPENDED === 'yes' ? 'slate' : 'orange'} dot={false}>{r.TYPE}</StatusBadge>
                  ),
              },
              {
                key: 'VALUE',
                label: 'Value',
                render: (r) =>
                  editingRecId === r.id ? (
                    <input value={editRec.value} onChange={(e) => setEditRec({ ...editRec, value: e.target.value })} className="kucit-input py-1 px-2 font-mono text-xs min-w-[180px]" />
                  ) : (
                    <span className={`font-mono text-xs break-all max-w-md inline-block ${r.SUSPENDED === 'yes' ? 'opacity-55' : ''}`}>{r.VALUE}</span>
                  ),
              },
              {
                key: 'PRIORITY',
                label: 'Prio',
                render: (r) =>
                  editingRecId === r.id ? (
                    <input value={editRec.priority} onChange={(e) => setEditRec({ ...editRec, priority: e.target.value })} className="kucit-input py-1 px-2 font-mono text-xs w-16" />
                  ) : (
                    <span className="font-mono text-xs">{r.PRIORITY || '-'}</span>
                  ),
              },
              {
                key: 'TTL',
                label: 'TTL',
                render: (r) =>
                  editingRecId === r.id ? (
                    <input value={editRec.ttl} onChange={(e) => setEditRec({ ...editRec, ttl: e.target.value })} className="kucit-input py-1 px-2 font-mono text-xs w-20" />
                  ) : (
                    <span className="font-mono text-xs">{r.TTL || '-'}</span>
                  ),
              },
              {
                key: 'actions',
                label: '',
                align: 'right',
                render: (r) =>
                  editingRecId === r.id ? (
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => saveEditRecord(r.id)} className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-emerald-400 cursor-pointer" title="Save">
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setEditingRecId(null)} className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-2)] text-[var(--text-muted)] cursor-pointer" title="Cancel">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditingRecId(r.id);
                          setEditRec({
                            record: r.RECORD || '@',
                            type: r.TYPE || 'A',
                            value: r.VALUE || '',
                            priority: r.PRIORITY || '',
                            ttl: r.TTL || '14400',
                          });
                        }}
                        className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer"
                        title="Edit Record"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => toggleRecordSuspend(r)}
                        className="p-1.5 rounded-lg hover:bg-amber-500/15 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                        title={r.SUSPENDED === 'yes' ? 'Unsuspend Record' : 'Suspend Record'}
                      >
                        {r.SUSPENDED === 'yes' ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={async () => {
                          const res = await toast.runTask({
                            pending: `Deleting record #${r.id}...`,
                            task: () => api.del(`/api/dns/${encodeURIComponent(recordsZone)}/records/${r.id}?user=${encodeURIComponent(activeUser)}`),
                          });
                          if (res.ok) openRecords(recordsZone);
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                        title="Delete Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ),
              },
            ]}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteZone)}
        onClose={() => setDeleteZone(null)}
        title="Delete DNS Zone"
        message={`Delete entire zone "${deleteZone}" and all its records?`}
        confirmText="Delete Zone"
        onConfirm={async () => {
          const z = deleteZone;
          const r = await toast.runTask({
            pending: `Deleting DNS zone ${z}...`,
            task: () => api.del(`/api/dns/${encodeURIComponent(z)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddZoneModal({ open, onClose, user, templates, onSaved }) {
  const toast = useToast();
  const [domain, setDomain] = useState('');
  const [ip, setIp] = useState('');
  const [tpl, setTpl] = useState('default');
  const [ns, setNs] = useState('');
  const [ttl, setTtl] = useState('14400');

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Creating DNS zone ${domain}...`,
      task: () => api.post('/api/dns', { user, domain, ip, tpl, ns, ttl }),
    });
    if (res.ok) {
      setDomain(''); setIp(''); setTpl('default'); setNs(''); setTtl('14400');
      onClose(); onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add DNS Zone" size="md">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Domain</label>
          <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" className="kucit-input font-mono" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
            <input required value={ip} onChange={(e) => setIp(e.target.value)} placeholder="103.xx.xx.xx" className="kucit-input font-mono" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">TTL (seconds)</label>
            <input value={ttl} onChange={(e) => setTtl(e.target.value)} placeholder="14400" className="kucit-input font-mono" />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Template (Bind9)</label>
          <select value={tpl} onChange={(e) => setTpl(e.target.value)} className="kucit-input font-mono text-xs cursor-pointer">
            {(templates?.length ? templates : Object.keys(TPL_LABELS)).map((t) => (
              <option key={t} value={t}>{TPL_LABELS[t] || t}</option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">{TPL_HINTS[tpl] || ''}</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Nameservers (optional, comma-separated)</label>
          <input
            value={ns}
            onChange={(e) => setNs(e.target.value)}
            placeholder={domain ? `ns1.${domain},ns2.${domain}` : 'ns1.example.com,ns2.example.com'}
            className="kucit-input font-mono text-xs"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save Zone</button>
        </div>
      </form>
    </Modal>
  );
}

function EditZoneForm({ initial, user, templates, onDone, onCancel }) {
  const toast = useToast();
  const tplOptions = Array.from(new Set([...(templates?.length ? templates : Object.keys(TPL_LABELS)), initial.TPL || 'default']));
  const [form, setForm] = useState({
    ip: initial.IP || '',
    tpl: initial.TPL || 'default',
    soa: initial.SOA || '',
    exp: initial.EXP || '',
    ttl: initial.TTL || '14400',
    dnssec: initial.DNSSEC === 'yes',
  });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving zone ${initial.domain}...`,
      task: () => api.put(`/api/dns/${encodeURIComponent(initial.domain)}`, { user, ...form }),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
          <input value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Expiration Date (YYYY-MM-DD)</label>
          <input type="date" value={form.exp} onChange={(e) => setForm({ ...form, exp: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Template (Bind9)</label>
          <select value={form.tpl} onChange={(e) => setForm({ ...form, tpl: e.target.value })} className="kucit-input font-mono text-xs cursor-pointer">
            {tplOptions.map((t) => (
              <option key={t} value={t}>{TPL_LABELS[t] || t}</option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">{TPL_HINTS[form.tpl] || ''}</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">SOA</label>
          <input value={form.soa} onChange={(e) => setForm({ ...form, soa: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">TTL</label>
          <input value={form.ttl} onChange={(e) => setForm({ ...form, ttl: e.target.value })} className="kucit-input font-mono" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
        <input type="checkbox" checked={form.dnssec} onChange={(e) => setForm({ ...form, dnssec: e.target.checked })} className="accent-orange-500" />
        <Shield className="w-3.5 h-3.5 text-emerald-400" /> Enable DNSSEC (metadata flag)
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Changes</button>
      </div>
    </form>
  );
}
