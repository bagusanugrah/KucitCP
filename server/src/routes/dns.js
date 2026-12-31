import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp, safeDomain } from '../adapters/kucit-store.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

export const DNS_TEMPLATES = ['default', 'default-nomail', 'child-ns', 'gmail', 'office365', 'zoho'];

const DOT_TYPES = new Set(['NS', 'CNAME', 'MX', 'PTR', 'SRV']);
const PRIO_TYPES = new Set(['MX', 'SRV']);
const ALLOWED_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR']);

function defaultExpDate() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

function normalizeRecordValue(type, rawValue) {
  let val = String(rawValue || '').trim();
  if (type === 'TXT') {
    if (!(val.startsWith('"') && val.endsWith('"'))) {
      val = `"${val.replace(/"/g, '\\"')}"`;
    }
    return val;
  }
  if (DOT_TYPES.has(type)) {
    // SRV values look like "0 587 mail.example.com"
    if (val && !val.endsWith('.') && /[a-zA-Z]/.test(val)) {
      val = `${val}.`;
    }
  }
  return val;
}

function validateRecord({ record, type, value, priority }) {
  const cleanRec = String(record || '').trim().toLowerCase() || '@';
  const cleanType = String(type || 'A').trim().toUpperCase();
  if (!ALLOWED_TYPES.has(cleanType)) {
    throw new Error(`Unsupported DNS record type: ${cleanType}`);
  }
  if (cleanRec === '@' && cleanType === 'CNAME') {
    throw new Error('CNAME on root (@) is not allowed');
  }
  const cleanVal = normalizeRecordValue(cleanType, value);
  if (!cleanVal) {
    throw new Error('DNS record value is required');
  }
  const cleanPrio = PRIO_TYPES.has(cleanType) ? String(priority ?? '10').trim() || '10' : '';
  return { cleanRec, cleanType, cleanVal, cleanPrio };
}

export function buildTemplateRecords({ template = 'default', domain, ip, nsList }) {
  const stamp = nowStamp();
  const list = [];
  const push = (RECORD, TYPE, VALUE, PRIORITY = '', TTL = '14400') => {
    list.push({ RECORD, TYPE, VALUE, PRIORITY, TTL, SUSPENDED: 'no', ...stamp });
  };

  const effectiveNs = (template === 'child-ns' ? [`ns1.${domain}`, `ns2.${domain}`] : nsList)
    .map((n) => String(n || '').replace(/\.$/, '').toLowerCase())
    .filter(Boolean)
    .slice(0, 8);

  effectiveNs.forEach((n) => push('@', 'NS', `${n}.`));
  push('@', 'A', ip);

  if (template === 'child-ns') {
    const suffix = `.${domain.toLowerCase()}`;
    const seen = new Set();
    effectiveNs.forEach((n) => {
      if (n.endsWith(suffix)) {
        const label = n.slice(0, -suffix.length);
        if (label && !seen.has(label)) {
          seen.add(label);
          push(label, 'A', ip);
        }
      }
    });
  }

  push('www', 'CNAME', `${domain}.`);
  push('ftp', 'CNAME', `${domain}.`);

  if (template === 'default' || template === 'child-ns') {
    push('mail', 'A', ip);
    push('webmail', 'CNAME', `mail.${domain}.`);
    push('@', 'MX', `mail.${domain}.`, '0');
    push('@', 'TXT', `"v=spf1 a mx ip4:${ip} -all"`);
    push('_dmarc', 'TXT', `"v=DMARC1; p=quarantine; pct=100"`);
    if (template === 'default') {
      push('_submission._tcp', 'SRV', `0 587 mail.${domain}.`, '1');
      push('_imap._tcp', 'SRV', `0 143 mail.${domain}.`, '1');
      push('_imaps._tcp', 'SRV', `0 993 mail.${domain}.`, '1');
      push('_pop3._tcp', 'SRV', `0 110 mail.${domain}.`, '1');
      push('_pop3s._tcp', 'SRV', `0 995 mail.${domain}.`, '1');
    }
  } else if (template === 'gmail') {
    push('@', 'MX', 'ASPMX.L.GOOGLE.COM.', '1');
    push('@', 'MX', 'ALT1.ASPMX.L.GOOGLE.COM.', '5');
    push('@', 'MX', 'ALT2.ASPMX.L.GOOGLE.COM.', '5');
    push('@', 'MX', 'ALT3.ASPMX.L.GOOGLE.COM.', '10');
    push('@', 'MX', 'ALT4.ASPMX.L.GOOGLE.COM.', '10');
    push('@', 'TXT', `"v=spf1 a mx ip4:${ip} include:_spf.google.com -all"`);
  } else if (template === 'office365') {
    push('@', 'TXT', `"v=spf1 a mx ip4:${ip} include:spf.protection.outlook.com -all"`);
    push('_dmarc', 'TXT', `"v=DMARC1; p=none; pct=100; fo=1"`);
    push('autodiscover', 'CNAME', 'autodiscover.outlook.com.');
    push('lyncdiscover', 'CNAME', 'webdir.online.lync.com.');
    push('sip', 'CNAME', 'sipdir.online.lync.com.');
    push('enterpriseregistration', 'CNAME', 'enterpriseregistration.windows.net.');
    push('enterpriseenrollment', 'CNAME', 'enterpriseenrollment.manage.microsoft.com.');
    push('_sip._tls', 'SRV', '1 443 sipdir.online.lync.com.', '100');
    push('_sipfederationtls._tcp', 'SRV', '1 5061 sipfed.online.lync.com.', '100');
    push('login', 'CNAME', 'login.microsoftonline.com.');
    push('mail', 'CNAME', 'mail.office365.com.');
  } else if (template === 'zoho') {
    push('@', 'MX', 'mx.zoho.com.', '10');
    push('@', 'MX', 'mx2.zoho.com.', '20');
    push('@', 'MX', 'mx3.zoho.com.', '50');
    push('@', 'TXT', `"v=spf1 a mx ip4:${ip} include:zoho.com -all"`);
  }

  const map = {};
  list.forEach((rec, i) => {
    const id = String(i + 1);
    map[id] = { id, ...rec };
  });
  return map;
}

export async function syncBindZone(session, domain, zone) {
  const caps = await detectCapabilities(session);
  if (!caps.hasBind) return;
  const zoneFile = `/etc/bind/zones/db.${domain}`;
  const escapedDomain = domain.replace(/\./g, '\\.');

  if (zone.SUSPENDED === 'yes') {
    await sshExec(
      session,
      `([ -f /etc/bind/named.conf.local ] && sed -i ${shellQuote(`/^zone "${escapedDomain}" {/d`)} /etc/bind/named.conf.local || true) && (rndc reload 2>/dev/null || systemctl reload bind9 2>/dev/null || systemctl reload named 2>/dev/null || true)`,
      { useSudo: true }
    );
    return;
  }

  const serial = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 10);
  const ttl = Number(zone.TTL) || 14400;
  const soa = String(zone.SOA || `ns1.${domain}`).replace(/\.$/, '');
  const lines = [
    `$TTL ${ttl}`,
    `@ IN SOA ${soa}. admin.${domain}. ( ${serial} 7200 3600 1209600 3600 )`,
  ];
  for (const r of Object.values(zone.records || {})) {
    if (r.SUSPENDED === 'yes') continue;
    const rec = r.RECORD || '@';
    const type = String(r.TYPE || 'A').toUpperCase();
    const prio = PRIO_TYPES.has(type) ? `${r.PRIORITY || 10} ` : '';
    const rttl = r.TTL ? `${r.TTL} ` : '';
    const val = normalizeRecordValue(type, r.VALUE);
    lines.push(`${rec} ${rttl}IN ${type} ${prio}${val}`);
  }
  await mustExec(
    session,
    `mkdir -p /etc/bind/zones && tee ${shellQuote(zoneFile)} > /dev/null`,
    { useSudo: true, stdinData: lines.join('\n') + '\n' },
    'Failed to write Bind9 zone file'
  );
  // Validate with named-checkzone if available before reloading
  const check = await sshExec(
    session,
    `command -v named-checkzone >/dev/null 2>&1 && named-checkzone ${shellQuote(domain)} ${shellQuote(zoneFile)} || true`,
    { useSudo: true }
  );
  if (check.code !== 0) {
    throw new Error(`Bind9 zone validation failed: ${(check.stderr || check.stdout).trim()}`);
  }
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
      EXP: z.EXP || '',
      SOA: z.SOA || '',
      DNSSEC: z.DNSSEC || 'no',
      RECORDS: Object.keys(z.records || {}).length,
      SUSPENDED: z.SUSPENDED || 'no',
    }));
    res.json({ mode: 'kucit', zones });
  })
);

router.get('/templates', (_req, res) => {
  res.json({ templates: DNS_TEMPLATES });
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
    const { ip, ns = '', tpl = 'default', ttl = '14400', exp = '' } = req.body || {};
    if (!ip) throw new Error('IP address is required');
    if (!DNS_TEMPLATES.includes(tpl)) {
      throw new Error(`Invalid DNS template: ${tpl}`);
    }
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) {
      await checkQuota(req.ssh, req.body?.user || req.ssh.username, 'DNS_DOMAINS', Object.keys(store).length);
    }
    const nsList = String(ns || `ns1.${domain},ns2.${domain}`)
      .split(/[,\s]+/)
      .filter(Boolean);
    const records = buildTemplateRecords({ template: tpl, domain, ip, nsList });
    store[domain] = {
      IP: ip,
      TPL: tpl,
      SOA: tpl === 'child-ns' ? `ns1.${domain}` : (nsList[0] || `ns1.${domain}`).replace(/\.$/, ''),
      TTL: String(Number(ttl) || 14400),
      EXP: exp || defaultExpDate(),
      DNSSEC: 'no',
      SUSPENDED: 'no',
      records,
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Added DNS zone ${domain} (${tpl})`);
    res.json({ ok: true, message: `DNS zone ${domain} added successfully (${tpl})` });
  })
);

router.put(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    const { ip, tpl, soa, exp, ttl, dnssec } = req.body || {};
    if (tpl && !DNS_TEMPLATES.includes(tpl)) {
      throw new Error(`Invalid DNS template: ${tpl}`);
    }
    const nextZone = {
      ...store[domain],
      ...(ip ? { IP: ip } : {}),
      ...(tpl ? { TPL: tpl } : {}),
      ...(soa ? { SOA: soa.replace(/\.$/, '') } : {}),
      ...(exp !== undefined ? { EXP: exp } : {}),
      ...(ttl ? { TTL: String(Number(ttl) || 14400) } : {}),
      ...(typeof dnssec === 'boolean' ? { DNSSEC: dnssec ? 'yes' : 'no' } : {}),
    };
    // When switching to child-ns, auto-create missing A glue records for domain NS hosts
    if (tpl === 'child-ns' && nextZone.IP) {
      const recs = { ...(nextZone.records || {}) };
      const suffix = `.${domain.toLowerCase()}`;
      const existingA = new Set(
        Object.values(recs)
          .filter((r) => String(r.TYPE || '').toUpperCase() === 'A')
          .map((r) => String(r.RECORD || '').toLowerCase())
      );
      let nextId = Math.max(0, ...Object.keys(recs).map((x) => Number(x) || 0)) + 1;
      for (const r of Object.values(recs)) {
        if (String(r.TYPE || '').toUpperCase() !== 'NS') continue;
        const cleanNs = String(r.VALUE || '').replace(/\.$/, '').toLowerCase();
        if (cleanNs.endsWith(suffix)) {
          const label = cleanNs.slice(0, -suffix.length);
          if (label && !existingA.has(label)) {
            existingA.add(label);
            const id = String(nextId++);
            recs[id] = { id, RECORD: label, TYPE: 'A', VALUE: nextZone.IP, PRIORITY: '', TTL: String(nextZone.TTL || '14400'), SUSPENDED: 'no', ...nowStamp() };
          }
        }
      }
      nextZone.records = recs;
    }
    store[domain] = nextZone;
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Updated DNS zone ${domain}`);
    res.json({ ok: true, message: `DNS zone ${domain} updated successfully` });
  })
);

router.post(
  '/:domain/suspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    store[domain].SUSPENDED = 'yes';
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Suspended DNS zone ${domain}`);
    res.json({ ok: true, message: `DNS zone ${domain} suspended` });
  })
);

router.post(
  '/:domain/unsuspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    store[domain].SUSPENDED = 'no';
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Unsuspended DNS zone ${domain}`);
    res.json({ ok: true, message: `DNS zone ${domain} re-enabled` });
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
    await appendLog(req.ssh, req.ssh.username, `Deleted DNS zone ${domain}`);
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
    const { cleanRec, cleanType, cleanVal, cleanPrio } = validateRecord({ record, type, value, priority });
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    const recs = store[domain].records || {};
    const nextId = String(Math.max(0, ...Object.keys(recs).map((x) => Number(x) || 0)) + 1);
    recs[nextId] = {
      id: nextId,
      RECORD: cleanRec,
      TYPE: cleanType,
      VALUE: cleanVal,
      PRIORITY: cleanPrio,
      TTL: String(Number(ttl) || 14400),
      SUSPENDED: 'no',
      ...nowStamp(),
    };
    store[domain].records = recs;
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record ${cleanRec} (${cleanType}) added successfully` });
  })
);

router.put(
  '/:domain/records/:id',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const id = String(req.params.id);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]) throw new Error(`DNS zone ${domain} not found`);
    const recs = store[domain].records || {};
    if (!recs[id]) throw new Error(`DNS record #${id} not found`);
    const { record, type, value, priority = '', ttl = recs[id].TTL || '14400' } = req.body || {};
    const { cleanRec, cleanType, cleanVal, cleanPrio } = validateRecord({
      record: record ?? recs[id].RECORD,
      type: type ?? recs[id].TYPE,
      value: value ?? recs[id].VALUE,
      priority: priority ?? recs[id].PRIORITY,
    });
    recs[id] = {
      ...recs[id],
      id,
      RECORD: cleanRec,
      TYPE: cleanType,
      VALUE: cleanVal,
      PRIORITY: cleanPrio,
      TTL: String(Number(ttl) || 14400),
    };
    store[domain].records = recs;
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record #${id} updated` });
  })
);

router.post(
  '/:domain/records/:id/suspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const id = String(req.params.id);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]?.records?.[id]) throw new Error(`DNS record #${id} not found`);
    store[domain].records[id].SUSPENDED = 'yes';
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record #${id} suspended` });
  })
);

router.post(
  '/:domain/records/:id/unsuspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const id = String(req.params.id);
    const store = await readStore(req.ssh, 'dns', {});
    if (!store[domain]?.records?.[id]) throw new Error(`DNS record #${id} not found`);
    store[domain].records[id].SUSPENDED = 'no';
    await writeStore(req.ssh, 'dns', store);
    await syncBindZone(req.ssh, domain, store[domain]);
    res.json({ ok: true, message: `DNS record #${id} re-enabled` });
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
