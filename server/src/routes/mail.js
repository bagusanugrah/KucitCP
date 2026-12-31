import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp, safeDomain, safeIdent } from '../adapters/kucit-store.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const VMAIL_ROOT = '/var/mail/vhosts';
const DKIM_KEYS_DIR = '/etc/opendkim/keys';
const DOVECOT_USERS_FILE = '/etc/dovecot/users';

async function syncMailStack(session, store) {
  const caps = await detectCapabilities(session);
  if (!caps.hasPostfix) return { provisioned: false };

  const domains = Object.entries(store || {});
  const domainLines = [];
  const mailboxLines = [];
  const aliasLines = [];
  const dovecotLines = [];
  const keyTableLines = [];
  const signingTableLines = [];
  const trustedHosts = ['127.0.0.1', 'localhost'];

  for (const [domain, d] of domains) {
    if (d.SUSPENDED === 'yes') continue;
    domainLines.push(`${domain} OK`);
    trustedHosts.push(domain);
    if (d.CATCHALL) {
      aliasLines.push(`@${domain} ${d.CATCHALL}`);
    }
    if (d.DKIM === 'yes' && d.DKIM_LIVE === 'yes') {
      keyTableLines.push(`mail._domainkey.${domain} ${domain}:mail:${DKIM_KEYS_DIR}/${domain}/mail.private`);
      signingTableLines.push(`*@${domain} mail._domainkey.${domain}`);
    }
    for (const [acc, m] of Object.entries(d.accounts || {})) {
      const addr = `${acc}@${domain}`;
      mailboxLines.push(`${addr} ${domain}/${acc}/`);
      if (m.ALIAS) {
        String(m.ALIAS)
          .split(/[,\s]+/)
          .filter(Boolean)
          .forEach((al) => {
            const left = al.includes('@') ? al : `${al}@${domain}`;
            aliasLines.push(`${left} ${addr}`);
          });
      }
      if (m.FWD) {
        aliasLines.push(`${addr} ${addr},${m.FWD}`);
      }
      if (m.HASH) {
        dovecotLines.push(`${addr}:${m.HASH}:5000:5000::${VMAIL_ROOT}/${domain}/${acc}::userdb_mail=maildir:${VMAIL_ROOT}/${domain}/${acc}`);
      }
    }
  }

  // Write Postfix virtual maps
  await mustExec(
    session,
    `mkdir -p /etc/postfix ${VMAIL_ROOT} && tee /etc/postfix/virtual_domains > /dev/null && postmap /etc/postfix/virtual_domains`,
    { useSudo: true, stdinData: domainLines.join('\n') + (domainLines.length ? '\n' : '') },
    'Failed to sync Postfix virtual_domains'
  );
  await mustExec(
    session,
    `tee /etc/postfix/virtual_mailboxes > /dev/null && postmap /etc/postfix/virtual_mailboxes`,
    { useSudo: true, stdinData: mailboxLines.join('\n') + (mailboxLines.length ? '\n' : '') },
    'Failed to sync Postfix virtual_mailboxes'
  );
  await mustExec(
    session,
    `tee /etc/postfix/virtual_aliases > /dev/null && postmap /etc/postfix/virtual_aliases`,
    { useSudo: true, stdinData: aliasLines.join('\n') + (aliasLines.length ? '\n' : '') },
    'Failed to sync Postfix virtual_aliases'
  );

  if (caps.hasDovecot) {
    await mustExec(
      session,
      `mkdir -p /etc/dovecot && tee ${DOVECOT_USERS_FILE} > /dev/null && chmod 640 ${DOVECOT_USERS_FILE}`,
      { useSudo: true, stdinData: dovecotLines.join('\n') + (dovecotLines.length ? '\n' : '') },
      'Failed to sync Dovecot users file'
    );
  }

  // Sync OpenDKIM tables if opendkim is present
  await sshExec(
    session,
    `if [ -d /etc/opendkim ]; then
      tee /etc/opendkim/key.table > /dev/null <<'__KCP_KEY__'
${keyTableLines.join('\n')}
__KCP_KEY__
      tee /etc/opendkim/signing.table > /dev/null <<'__KCP_SIGN__'
${signingTableLines.join('\n')}
__KCP_SIGN__
      tee /etc/opendkim/trusted.hosts > /dev/null <<'__KCP_TRUST__'
${trustedHosts.join('\n')}
__KCP_TRUST__
      systemctl reload opendkim 2>/dev/null || systemctl restart opendkim 2>/dev/null || true
    fi`,
    { useSudo: true }
  );

  await sshExec(
    session,
    `(postfix reload 2>/dev/null || systemctl reload postfix 2>/dev/null || true) && (systemctl reload dovecot 2>/dev/null || true)`,
    { useSudo: true }
  );

  return { provisioned: true };
}

async function generateDkimKey(session, domain) {
  const r = await sshExec(
    session,
    `if command -v opendkim-genkey >/dev/null 2>&1; then
      mkdir -p ${shellQuote(`${DKIM_KEYS_DIR}/${domain}`)}
      if [ ! -f ${shellQuote(`${DKIM_KEYS_DIR}/${domain}/mail.private`)} ]; then
        opendkim-genkey -b 2048 -s mail -d ${shellQuote(domain)} -D ${shellQuote(`${DKIM_KEYS_DIR}/${domain}`)}
      fi
      chown -R opendkim:opendkim ${shellQuote(`${DKIM_KEYS_DIR}/${domain}`)} 2>/dev/null || true
      chmod 600 ${shellQuote(`${DKIM_KEYS_DIR}/${domain}/mail.private`)}
      echo OK
    else
      echo MISSING
    fi`,
    { useSudo: true }
  );
  return r.stdout.trim().endsWith('OK');
}

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ mode: 'linux', provisioned: caps.hasPostfix, domains: [] });
    const store = await readStore(req.ssh, 'mail', {});
    const domains = Object.entries(store).map(([domain, d]) => ({
      domain,
      ACCOUNTS: Object.keys(d.accounts || {}).length,
      ANTISPAM: d.ANTISPAM || 'yes',
      ANTIVIRUS: d.ANTIVIRUS || 'yes',
      DKIM: d.DKIM || 'yes',
      DKIM_LIVE: d.DKIM_LIVE || 'no',
      SSL: d.SSL || 'no',
      SUSPENDED: d.SUSPENDED || 'no',
    }));
    res.json({ mode: 'kucit', provisioned: caps.hasPostfix && caps.hasDovecot, domains });
  })
);

router.get(
  '/queue',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasPostfix) return res.json({ queue: [], provisioned: false });
    const r = await sshExec(req.ssh, `mailq 2>/dev/null || true`, { useSudo: true });
    const text = r.stdout.trim();
    if (!text || /Mail queue is empty/i.test(text)) {
      return res.json({ queue: [], provisioned: true });
    }
    const queue = text
      .split('\n')
      .filter((l) => /^[A-F0-9]{6,}/i.test(l.trim()))
      .map((line) => {
        const parts = line.trim().split(/\s+/);
        return { id: parts[0], size: parts[1] || '-', info: parts.slice(2).join(' ') };
      });
    res.json({ queue, provisioned: true });
  })
);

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
    const txtRes = await sshExec(
      req.ssh,
      `cat ${shellQuote(`${DKIM_KEYS_DIR}/${domain}/mail.txt`)} 2>/dev/null || true`,
      { useSudo: true }
    );
    const rawTxt = txtRes.stdout.trim();
    const isLiveKey = Boolean(rawTxt);
    res.json({
      dkim: {
        domain,
        selector: `mail._domainkey.${domain}`,
        isLiveKey,
        DKIM_TXT: rawTxt || '(OpenDKIM key not generated yet — install opendkim-tools or enable DKIM)',
        SPF: `v=spf1 a mx ip4:${req.ssh.host} ~all`,
        DMARC: `v=DMARC1; p=quarantine; rua=mailto:admin@${domain}`,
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
    let dkimLive = 'no';
    if (dkim) {
      const ok = await generateDkimKey(req.ssh, domain);
      dkimLive = ok ? 'yes' : 'no';
    }
    store[domain] = {
      ANTISPAM: antispam ? 'yes' : 'no',
      ANTIVIRUS: antivirus ? 'yes' : 'no',
      DKIM: dkim ? 'yes' : 'no',
      DKIM_LIVE: dkimLive,
      REJECT: rejectSpam ? 'yes' : 'no',
      CATCHALL: '',
      RATE_LIMIT: '200',
      SSL: 'no',
      SUSPENDED: 'no',
      accounts: {},
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'mail', store);
    await sshExec(req.ssh, `mkdir -p ${shellQuote(`${VMAIL_ROOT}/${domain}`)} && chown -R 5000:5000 ${shellQuote(`${VMAIL_ROOT}/${domain}`)} 2>/dev/null || true`, { useSudo: true });
    const syncRes = await syncMailStack(req.ssh, store);
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Added mail domain ${domain}`);
    res.json({
      ok: true,
      provisioned: syncRes.provisioned,
      message: syncRes.provisioned
        ? `Mail domain ${domain} provisioned in Postfix/Dovecot${dkimLive === 'yes' ? ' with OpenDKIM' : ''}`
        : `Mail domain ${domain} saved (install Postfix/Dovecot via Kucit Engine for live SMTP/IMAP)`,
    });
  })
);

router.put(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    const { antispam, antivirus, dkim, rejectSpam, catchall, rateLimit, webmail, ssl } = req.body || {};
    let dkimLive = store[domain].DKIM_LIVE || 'no';
    if (dkim === true && dkimLive !== 'yes') {
      dkimLive = (await generateDkimKey(req.ssh, domain)) ? 'yes' : 'no';
    }
    store[domain] = {
      ...store[domain],
      ...(typeof antispam === 'boolean' ? { ANTISPAM: antispam ? 'yes' : 'no' } : {}),
      ...(typeof antivirus === 'boolean' ? { ANTIVIRUS: antivirus ? 'yes' : 'no' } : {}),
      ...(typeof dkim === 'boolean' ? { DKIM: dkim ? 'yes' : 'no', DKIM_LIVE: dkimLive } : {}),
      ...(typeof rejectSpam === 'boolean' ? { REJECT: rejectSpam ? 'yes' : 'no' } : {}),
      ...(catchall !== undefined ? { CATCHALL: catchall } : {}),
      ...(rateLimit !== undefined ? { RATE_LIMIT: String(rateLimit) } : {}),
      ...(webmail !== undefined ? { WEBMAIL: webmail } : {}),
      ...(typeof ssl === 'boolean' && ssl ? { SSL: 'yes' } : {}),
    };
    await writeStore(req.ssh, 'mail', store);
    await syncMailStack(req.ssh, store);
    res.json({ ok: true, message: `Mail domain ${domain} updated` });
  })
);

router.post(
  '/:domain/suspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    store[domain].SUSPENDED = 'yes';
    await writeStore(req.ssh, 'mail', store);
    await syncMailStack(req.ssh, store);
    res.json({ ok: true, message: `Mail domain ${domain} suspended` });
  })
);

router.post(
  '/:domain/unsuspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    store[domain].SUSPENDED = 'no';
    await writeStore(req.ssh, 'mail', store);
    await syncMailStack(req.ssh, store);
    res.json({ ok: true, message: `Mail domain ${domain} enabled` });
  })
);

router.delete(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    delete store[domain];
    await writeStore(req.ssh, 'mail', store);
    await sshExec(
      req.ssh,
      `rm -rf ${shellQuote(`${VMAIL_ROOT}/${domain}`)} ${shellQuote(`${DKIM_KEYS_DIR}/${domain}`)}`,
      { useSudo: true }
    );
    await syncMailStack(req.ssh, store);
    await appendLog(req.ssh, req.ssh.username, `Deleted mail domain ${domain}`);
    res.json({ ok: true, message: `Mail domain ${domain} deleted` });
  })
);

router.get(
  '/:domain/accounts',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    // Never send password hashes to client
    const accounts = Object.values(store[domain].accounts || {}).map(({ HASH: _h, ...rest }) => rest);
    res.json({ accounts });
  })
);

router.post(
  '/:domain/accounts',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const account = safeIdent(req.body?.account, 'Account name').toLowerCase();
    const { password, quota = 'unlimited', aliases = '', fwd = '' } = req.body || {};
    if (!password) throw new Error('Password is required');
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);

    // Generate SHA-512 crypt hash for Dovecot (never store plaintext password)
    const hashRes = await mustExec(
      req.ssh,
      `openssl passwd -6 -stdin`,
      { useSudo: false, stdinData: `${password}\n` },
      'Failed to hash mailbox password'
    );
    const hash = `{SHA512-CRYPT}${hashRes.stdout.trim()}`;

    await sshExec(
      req.ssh,
      `mkdir -p ${shellQuote(`${VMAIL_ROOT}/${domain}/${account}/new`)} ${shellQuote(`${VMAIL_ROOT}/${domain}/${account}/cur`)} ${shellQuote(`${VMAIL_ROOT}/${domain}/${account}/tmp`)} && chown -R 5000:5000 ${shellQuote(`${VMAIL_ROOT}/${domain}/${account}`)} 2>/dev/null || true`,
      { useSudo: true }
    );

    store[domain].accounts = store[domain].accounts || {};
    store[domain].accounts[account] = {
      account,
      QUOTA: String(quota || 'unlimited'),
      U_DISK: '0',
      ALIAS: aliases,
      FWD: fwd,
      HASH: hash,
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'mail', store);
    await syncMailStack(req.ssh, store);
    res.json({ ok: true, message: `Email ${account}@${domain} created successfully` });
  })
);

router.delete(
  '/:domain/accounts/:account',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const account = safeIdent(req.params.account, 'Account name').toLowerCase();
    const store = await readStore(req.ssh, 'mail', {});
    if (!store[domain]) throw new Error(`Mail domain ${domain} not found`);
    delete (store[domain].accounts || {})[account];
    await writeStore(req.ssh, 'mail', store);
    await sshExec(req.ssh, `rm -rf ${shellQuote(`${VMAIL_ROOT}/${domain}/${account}`)}`, { useSudo: true });
    await syncMailStack(req.ssh, store);
    res.json({ ok: true, message: `Account ${account}@${domain} deleted` });
  })
);

export default router;
