import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, nowStamp, safeDomain } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

async function syncBindZone(session, domain, zone) {
  const caps = await detectCapabilities(session);
  if (!caps.hasBind) return;
  const serial = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 10);
  const ttl = Number(zone.TTL) || 14400;
  const soa = zone.SOA || `ns1.${domain}`;
  const lines = [
    `$TTL ${ttl}`,
    `@ IN SOA ${soa}. admin.${domain}. ( ${serial} 7200 3600 1209600 3600 )`,
  ];
  for (const r of Object.values(zone.records || {})) {
    const rec = r.RECORD || '@';
    const type = String(r.TYPE || 'A').toUpperCase();
    const prio = type === 'MX' || type === 'SRV' ? `${r.PRIORITY || 10} ` : '';
    const rttl = r.TTL ? `${r.TTL} ` : '';
    lines.push(`${rec} ${rttl}IN ${type} ${prio}${r.VALUE}`);
  }
  const zoneFile = `/etc/bind/zones/db.${domain}`;
  await mustExec(
    session,
    `mkdir -p /etc/bind/zones && tee ${shellQuote(zoneFile)} > /dev/null`,
    { useSudo: true, stdinData: lines.join('\n') + '\n' },
    'Failed to write Bind9 zone file'
  );
  const namedLocal = `zone "${domain}" { type master; file "${zoneFile}"; };`;
  await sshExec(
    session,
    `touch /etc/bind/named.conf.local && (grep -q ${shellQuote(`zone "${domain}"`)} /etc/bind/named.conf.local || printf '%s\\n' ${shellQuote(namedLocal)} >> /etc/bind/named.conf.local) && (rndc reload 2>/dev/null || systemctl reload bind9 2>/dev/null || systemctl reload named 2>/dev/null || true)`,
    { useSudo: true }
  );
}

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ mode: 'linux', zones: [] });
    const store = await readStore(req.ssh, 'dns', {});
    const zones = Object.entries(store).map(([domain, z]) => ({
      domain,
      IP: z.IP || '',
      TPL: z.TPL || 'default',
      TTL: z.TTL || '14400',
      DNSSEC: z.DNSSEC || 'no',
      RECORDS: Object.keys(z.records || {}).length,
      SUSPENDED: z.SUSPENDED || 'no',
    }));
    res.json({ mode: 'kucit', zones });
  })
);

const ALLOWED_DNS_TEMPLATES = ['default', 'child-ns'];

router.get('/templates', (_req, res) => {
  res.json({ templates: ALLOWED_DNS_TEMPLATES });
});

router.get(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    const zone = store[domain];
    if (!zone) throw new Error(`DNS zone ${domain} not found`);
    res.json({ zone: { domain, ...zone } });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const domain = safeDomain(req.body?.domain);
    const { ip, ns = '', tpl = 'default' } = req.body || {};
    if (!ip) throw new Error('IP address is required');
    if (!ALLOWED_DNS_TEMPLATES.includes(tpl)) {
      throw new Error(`Invalid DNS template: ${tpl}`);
    }
    const store = await readStore(req.ssh, 'dns', {});
    const nsList = String(ns || `ns1.${domain},ns2.${domain}`)
      .split(/[,\s]+/)
      .filter(Boolean);
    const records = {
      '1': { id: '1', RECORD: '@', TYPE: 'A', VALUE: ip, PRIORITY: '', TTL: '14400' },
      '2': { id: '2', RECORD: 'www', TYPE: 'A', VALUE: ip, PRIORITY: '', TTL: '14400' },
    };
    nsList.slice(0, 4).forEach((n, idx) => {
      const id = String(idx + 3);
      records[id] = { id, RECORD: '@', TYPE: 'NS', VALUE: n.endsWith('.') ? n : `${n}.`, PRIORITY: '', TTL: '14400' };
    });
    store[domain] = { IP: ip, TPL: tpl, SOA: nsList[0] || `ns1.${domain}`, TTL: '14400', DNSSEC: 'no', SUSPENDED: 'no', records, ...nowStamp() };
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS zone ${domain} added successfully` });
  })
);

router.put(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    const { ip, tpl, soa, exp, ttl, dnssec } = req.body || {};
    if (tpl && !ALLOWED_DNS_TEMPLATES.includes(tpl)) {
      throw new Error(`Invalid DNS template: ${tpl}`);
    }
    store[domain] = {
      ...store[domain],
      ...(ip ? { IP: ip } : {}),
      ...(tpl ? { TPL: tpl } : {}),
      ...(soa ? { SOA: soa } : {}),
      ...(exp ? { EXP: exp } : {}),
      ...(ttl ? { TTL: String(ttl) } : {}),
      ...(typeof dnssec === 'boolean' ? { DNSSEC: dnssec ? 'yes' : 'no' } : {}),
    };
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS zone ${domain} updated successfully` });
  })
);

router.delete(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    delete store[domain];
    await writeStore(req.ssh, 'dns', store);
    const escapedDomain = domain.replace(/\./g, '\\.');
    await sshExec(
      req.ssh,
      `rm -f ${shellQuote(`/etc/bind/zones/db.${domain}`)} && ( [ -f /etc/bind/named.conf.local ] && sed -i ${shellQuote(`/^zone "${escapedDomain}" {/d`)} /etc/bind/named.conf.local || true ) && (rndc reload 2>/dev/null || systemctl reload bind9 2>/dev/null || systemctl reload named 2>/dev/null || true)`,
      { useSudo: true }
    );
    res.json({ ok: true, message: `DNS zone ${domain} deleted` });
  })
);

router.get(
  '/:domain/records',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    const zone = store[domain];
    if (!zone) throw new Error(`DNS zone ${domain} not found`);
    res.json({ records: Object.values(zone.records || {}) });
  })
);

router.post(
  '/:domain/records',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const { record, type, value, priority = '', ttl = '14400' } = req.body || {};
    if (!record || !type || !value) throw new Error('Record, Type, and Value are required');
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    const recs = store[domain].records || {};
    const nextId = String(Math.max(0, ...Object.keys(recs).map((x) => Number(x) || 0)) + 1);
    recs[nextId] = { id: nextId, RECORD: record, TYPE: type, VALUE: value, PRIORITY: String(priority || ''), TTL: String(ttl || '14400') };
    store[domain].records = recs;
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record ${record} (${type}) added successfully` });
  })
);

router.delete(
  '/:domain/records/:id',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    delete (store[domain].records || {})[req.params.id];
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record #${req.params.id} deleted` });
  })
);

export default router;
