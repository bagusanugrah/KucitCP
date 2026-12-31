import express from 'express';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, nowStamp, safeDomain, safeIdent } from '../adapters/kucit-store.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ mode: 'linux', domains: [] });
    const store = await readStore(req.ssh, 'mail', {});
    const domains = Object.entries(store).map(([domain, d]) => ({
      domain,
      ACCOUNTS: Object.keys(d.accounts || {}).length,
      ANTISPAM: d.ANTISPAM || 'yes',
      ANTIVIRUS: d.ANTIVIRUS || 'yes',
      DKIM: d.DKIM || 'yes',
      SSL: d.SSL || 'no',
      SUSPENDED: d.SUSPENDED || 'no',
    }));
    res.json({ mode: 'kucit', domains });
  })
);

router.get('/queue', (_req, res) => {
  res.json({ queue: [] });
});

router.get(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    res.json({ domain: { domain, ...store[domain] } });
  })
);

router.get(
  '/:domain/dkim',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    res.json({
      dkim: {
        domain,
        selector: `mail._domainkey.${domain}`,
        SPF: `v=spf1 a mx ip4:${req.ssh.host} ~all`,
        DMARC: `v=DMARC1; p=none; rua=mailto:admin@${domain}`,
        DKIM_ENABLED: store[domain].DKIM || 'yes',
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const domain = safeDomain(req.body?.domain);
    const { antispam = true, antivirus = true, dkim = true, rejectSpam = false } = req.body || {};
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) {
      await checkQuota(req.ssh, req.body?.user || req.ssh.username, 'MAIL_DOMAINS', Object.keys(store).length);
    }
    store[domain] = {
      ANTISPAM: antispam ? 'yes' : 'no',
      ANTIVIRUS: antivirus ? 'yes' : 'no',
      DKIM: dkim ? 'yes' : 'no',
      REJECT: rejectSpam ? 'yes' : 'no',
      CATCHALL: '',
      RATE_LIMIT: '200',
      SSL: 'no',
      SUSPENDED: 'no',
      accounts: {},
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'mail', store);
    res.json({ ok: true, message: `Mail domain ${domain} added successfully` });
  })
);

router.put(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    const { antispam, antivirus, dkim, rejectSpam, catchall, rateLimit, webmail } = req.body || {};
    store[domain] = {
      ...store[domain],
      ...(typeof antispam === 'boolean' ? { ANTISPAM: antispam ? 'yes' : 'no' } : {}),
      ...(typeof antivirus === 'boolean' ? { ANTIVIRUS: antivirus ? 'yes' : 'no' } : {}),
      ...(typeof dkim === 'boolean' ? { DKIM: dkim ? 'yes' : 'no' } : {}),
      ...(typeof rejectSpam === 'boolean' ? { REJECT: rejectSpam ? 'yes' : 'no' } : {}),
      ...(catchall !== undefined ? { CATCHALL: catchall } : {}),
      ...(rateLimit !== undefined ? { RATE_LIMIT: String(rateLimit) } : {}),
      ...(webmail !== undefined ? { WEBMAIL: webmail } : {}),
    };
    await writeStore(req.ssh, 'mail', store);
    res.json({ ok: true, message: `Mail domain ${domain} updated` });
  })
);

router.delete(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    delete store[domain];
    await writeStore(req.ssh, 'mail', store);
    res.json({ ok: true, message: `Mail domain ${domain} deleted` });
  })
);

router.get(
  '/:domain/accounts',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    res.json({ accounts: Object.values(store[domain].accounts || {}) });
  })
);

router.post(
  '/:domain/accounts',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const account = safeIdent(req.body?.account, 'Account name');
    const { password, quota = 'unlimited', aliases = '', fwd = '' } = req.body || {};
    if (!password) throw new Error('Password is required');
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    store[domain].accounts = store[domain].accounts || {};
    store[domain].accounts[account] = {
      account,
      QUOTA: String(quota || 'unlimited'),
      U_DISK: '0',
      ALIAS: aliases,
      FWD: fwd,
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'mail', store);
    res.json({ ok: true, message: `Email ${account}@${domain} created successfully` });
  })
);

router.delete(
  '/:domain/accounts/:account',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const account = safeIdent(req.params.account, 'Account name');
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    delete (store[domain].accounts || {})[account];
    await writeStore(req.ssh, 'mail', store);
    res.json({ ok: true, message: `Account ${account}@${domain} deleted` });
  })
);

export default router;
