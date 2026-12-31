import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp, safeDomain } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

function buildNginxConf(meta) {
  const domain = meta.domain;
  const aliases = String(meta.ALIAS || '')
    .split(/[,\s]+/)
    .filter(Boolean)
    .join(' ');
  const docroot = meta.CUSTOM_DOCROOT
    ? meta.CUSTOM_DOCROOT.startsWith('/')
      ? `/var/www/${domain}${meta.CUSTOM_DOCROOT}`
      : meta.CUSTOM_DOCROOT
    : `/var/www/${domain}`;
  const serverNames = [domain, aliases].filter(Boolean).join(' ');
  const redirectBlock = meta.REDIRECT
    ? `    return ${meta.REDIRECT_CODE || '301'} ${meta.REDIRECT};\n`
    : '';
  const hstsHeader = meta.SSL_HSTS === 'yes' ? `    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;\n` : '';
  const appBlock = meta.APP_PORT
    ? `    location / {\n        proxy_pass http://127.0.0.1:${meta.APP_PORT};\n        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection 'upgrade';\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_cache_bypass $http_upgrade;\n    }\n`
    : `    location / {\n        try_files $uri $uri/ /index.php?$query_string =404;\n    }\n`;
  const sslLines =
    meta.SSL === 'yes' && meta.SSL_CERT && meta.SSL_KEY
      ? `    listen 443 ssl${meta.SSL_HTTP3 === 'yes' ? ' http2' : ''};\n    ssl_certificate ${meta.SSL_CERT};\n    ssl_certificate_key ${meta.SSL_KEY};\n${hstsHeader}`
      : '';

  return `server {
    listen 80;
${sslLines}    server_name ${serverNames};
    root ${docroot};
    index index.html index.htm index.php;
    access_log /var/log/nginx/${domain}.access.log;
    error_log /var/log/nginx/${domain}.error.log;
${redirectBlock}${appBlock}}
`;
}

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    const store = caps.hasEngine ? await readStore(req.ssh, 'web', {}) : {};
    const r = await sshExec(
      req.ssh,
      `
      for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf /etc/apache2/sites-enabled/*.conf /etc/httpd/conf.d/*.conf; do
        [ -f "$f" ] || continue
        srv=$(grep -m1 -E 'server_name|ServerName' "$f" 2>/dev/null | sed -E 's/.*(server_name|ServerName)[[:space:]]+//; s/;.*//' | awk '{print $1}')
        root=$(grep -m1 -E '^[[:space:]]*(root|DocumentRoot)' "$f" 2>/dev/null | sed -E 's/.*(root|DocumentRoot)[[:space:]]+//; s/;.*//' | tr -d '"')
        ssl=$(grep -qE '443|ssl_certificate|SSLEngine on' "$f" 2>/dev/null && echo yes || echo no)
        [ -n "$srv" ] && [ "$srv" != "_" ] && echo "$srv|$root|$ssl|$f"
      done
      `,
      { useSudo: true }
    );
    const map = {};
    for (const [domain, m] of Object.entries(store)) {
      map[domain] = { domain, user: m.USER || req.query.user || 'admin', ...m };
    }
    for (const line of r.stdout.trim().split('\n').filter(Boolean)) {
      const [domain, docroot, ssl, file] = line.split('|');
      if (!domain) continue;
      map[domain] = {
        IP: req.ssh.host,
        DOCUMENT_ROOT: docroot || `/var/www/${domain}`,
        SSL: ssl,
        TPL: 'nginx',
        BACKEND: 'default',
        SUSPENDED: 'no',
        CONFIG_FILE: file,
        ...(map[domain] || {}),
        domain,
      };
    }
    res.json({ mode: caps.hasEngine ? 'kucit' : 'linux', domains: Object.values(map) });
  })
);

router.get(
  '/meta',
  wrap(async (req, res) => {
    const ipRes = await sshExec(req.ssh, `ip -o -4 addr show | awk '{print $4}' | cut -d/ -f1 | grep -v '^127\\.'`).catch(() => ({ stdout: '' }));
    const ips = [...new Set([...ipRes.stdout.trim().split('\n').filter(Boolean), req.ssh.host])];
    const phpRes = await sshExec(req.ssh, `ls -1 /etc/php 2>/dev/null || true`).catch(() => ({ stdout: '' }));
    const phpVers = phpRes.stdout.trim().split('\n').filter(Boolean).map((v) => `PHP-${v}`);
    res.json({
      mode: req.ssh.capabilities?.hasEngine ? 'kucit' : 'linux',
      webTemplates: ['default', 'static', 'php', 'proxy', 'spa'],
      backendTemplates: ['default', ...phpVers],
      proxyTemplates: ['default', 'caching', 'websocket'],
      ips,
      apps: [
        { id: 'node', label: 'Node.js App', hint: 'npm start (listen $PORT)' },
        { id: 'python', label: 'Python App', hint: 'gunicorn -b 127.0.0.1:$PORT app:app' },
        { id: 'custom', label: 'Custom Command', hint: 'binary / script (listen $PORT)' },
      ],
    });
  })
);

router.get(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const store = await readStore(req.ssh, 'web', {});
    const existing = store[domain];
    if (!existing) {
      const check = await sshExec(req.ssh, `test -f ${shellQuote(`/etc/nginx/sites-available/${domain}`)} && echo yes || echo no`, { useSudo: true });
      if (check.stdout.trim() !== 'yes') throw new Error(`Domain ${domain} not found`);
    }
    res.json({
      mode: 'kucit',
      domain: {
        domain,
        IP: req.ssh.host,
        DOCUMENT_ROOT: `/var/www/${domain}`,
        TPL: 'default',
        BACKEND: 'default',
        PROXY: 'default',
        ALIAS: '',
        SSL: 'no',
        SSL_FORCE: 'no',
        SSL_HSTS: 'no',
        SSL_HTTP3: 'no',
        FASTCGI_CACHE: 'no',
        FASTCGI_DURATION: '5m',
        REDIRECT: '',
        REDIRECT_CODE: '301',
        CUSTOM_DOCROOT: '',
        SUSPENDED: 'no',
        ...(existing || {}),
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const { user = 'admin', domain: rawD, ip = '', aliases = '', letsencrypt = false } = req.body || {};
    const domain = safeDomain(rawD);
    const docroot = `/var/www/${domain}`;
    const confPath = `/etc/nginx/sites-available/${domain}`;
    const meta = {
      domain,
      USER: user,
      IP: ip || req.ssh.host,
      ALIAS: aliases,
      DOCUMENT_ROOT: docroot,
      TPL: 'default',
      BACKEND: 'default',
      PROXY: 'default',
      SSL: 'no',
      SUSPENDED: 'no',
      ...nowStamp(),
    };
    const conf = buildNginxConf(meta);
    await mustExec(
      req.ssh,
      `mkdir -p ${shellQuote(docroot)} /etc/nginx/sites-available /etc/nginx/sites-enabled && ([ -f ${shellQuote(`${docroot}/index.html`)} ] || echo ${shellQuote(`<h1>${domain} is live — KucitCP</h1>`)} > ${shellQuote(`${docroot}/index.html`)}) && tee ${shellQuote(confPath)} > /dev/null && ln -sf ${shellQuote(confPath)} ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} && nginx -t && systemctl reload nginx`,
      { useSudo: true, stdinData: conf },
      'Failed to create Nginx vhost'
    );
    const store = await readStore(req.ssh, 'web', {});
    store[domain] = meta;
    await writeStore(req.ssh, 'web', store);
    await appendLog(req.ssh, user, `Added web domain ${domain}`);

    if (letsencrypt) {
      await mustExec(
        req.ssh,
        `certbot --nginx -d ${shellQuote(domain)} --non-interactive --agree-tos --register-unsafely-without-email`,
        { useSudo: true, timeoutMs: 120_000 },
        'Domain created, but Certbot SSL failed'
      );
      store[domain].SSL = 'yes';
      store[domain].LETSENCRYPT = 'yes';
      await writeStore(req.ssh, 'web', store);
    }
    res.json({ ok: true, message: `Domain ${domain} added successfully` });
  })
);

router.put(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const body = req.body || {};
    const store = await readStore(req.ssh, 'web', {});
    const current = store[domain] || { domain, IP: req.ssh.host, DOCUMENT_ROOT: `/var/www/${domain}`, SUSPENDED: 'no' };
    const next = {
      ...current,
      domain,
      IP: body.ip ?? current.IP,
      ALIAS: body.alias ?? current.ALIAS ?? '',
      TPL: body.tpl ?? current.TPL ?? 'default',
      BACKEND: body.backend ?? current.BACKEND ?? 'default',
      PROXY: body.proxy ?? current.PROXY ?? 'default',
      CUSTOM_DOCROOT: body.customDocroot ?? current.CUSTOM_DOCROOT ?? '',
      REDIRECT: body.redirect ?? current.REDIRECT ?? '',
      REDIRECT_CODE: body.redirectCode ?? current.REDIRECT_CODE ?? '301',
      SSL_FORCE: typeof body.sslForce === 'boolean' ? (body.sslForce ? 'yes' : 'no') : current.SSL_FORCE || 'no',
      SSL_HSTS: typeof body.sslHsts === 'boolean' ? (body.sslHsts ? 'yes' : 'no') : current.SSL_HSTS || 'no',
      SSL_HTTP3: typeof body.sslHttp3 === 'boolean' ? (body.sslHttp3 ? 'yes' : 'no') : current.SSL_HTTP3 || 'no',
      FASTCGI_CACHE: typeof body.fastcgiCache === 'boolean' ? (body.fastcgiCache ? 'yes' : 'no') : current.FASTCGI_CACHE || 'no',
      FASTCGI_DURATION: body.fastcgiDuration ?? current.FASTCGI_DURATION ?? '5m',
    };
    const confPath = `/etc/nginx/sites-available/${domain}`;
    const conf = buildNginxConf(next);
    await mustExec(
      req.ssh,
      `tee ${shellQuote(confPath)} > /dev/null && nginx -t && systemctl reload nginx`,
      { useSudo: true, stdinData: conf },
      'Failed to update Nginx configuration'
    );
    store[domain] = next;
    await writeStore(req.ssh, 'web', store);
    await appendLog(req.ssh, body.user || 'admin', `Updated web domain ${domain}`);
    res.json({ ok: true, message: `Domain ${domain} configuration saved successfully` });
  })
);

router.post(
  '/:domain/ssl/letsencrypt',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    await mustExec(
      req.ssh,
      `certbot --nginx -d ${shellQuote(domain)} --non-interactive --agree-tos --register-unsafely-without-email`,
      { useSudo: true, timeoutMs: 120_000 },
      'Failed to issue Certbot SSL'
    );
    const store = await readStore(req.ssh, 'web', {});
    store[domain] = { ...(store[domain] || { domain }), SSL: 'yes', LETSENCRYPT: 'yes' };
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `Let's Encrypt SSL active for ${domain}` });
  })
);

router.post(
  '/:domain/ssl/custom',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const { cert, key, ca = '' } = req.body || {};
    if (!cert || !key) throw new Error('SSL Certificate and Private Key are required');
    const sslDir = `/usr/local/kucit/data/ssl/${domain}`;
    const fullChain = ca?.trim() ? `${cert.trim()}\n${ca.trim()}\n` : `${cert.trim()}\n`;
    await mustExec(req.ssh, `mkdir -p ${shellQuote(sslDir)} && chmod 700 ${shellQuote(sslDir)}`, { useSudo: true }, 'Failed to create SSL directory');
    await mustExec(req.ssh, `tee ${shellQuote(`${sslDir}/fullchain.pem`)} > /dev/null`, { useSudo: true, stdinData: fullChain }, 'Failed to save SSL certificate');
    await mustExec(req.ssh, `tee ${shellQuote(`${sslDir}/privkey.pem`)} > /dev/null && chmod 600 ${shellQuote(`${sslDir}/privkey.pem`)}`, { useSudo: true, stdinData: `${key.trim()}\n` }, 'Failed to save SSL private key');
    const store = await readStore(req.ssh, 'web', {});
    const meta = {
      ...(store[domain] || { domain }),
      SSL: 'yes',
      LETSENCRYPT: 'no',
      SSL_CERT: `${sslDir}/fullchain.pem`,
      SSL_KEY: `${sslDir}/privkey.pem`,
    };
    const conf = buildNginxConf(meta);
    await mustExec(req.ssh, `tee ${shellQuote(`/etc/nginx/sites-available/${domain}`)} > /dev/null && nginx -t && systemctl reload nginx`, { useSudo: true, stdinData: conf }, 'Failed to configure SSL in Nginx');
    store[domain] = meta;
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `Custom SSL installed on ${domain}` });
  })
);

router.get(
  '/:domain/logs',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const type = req.query.type === 'error' ? 'error' : 'access';
    const lines = Math.min(500, Math.max(20, Number(req.query.lines) || 120));
    const logPath = `/var/log/nginx/${domain}.${type}.log`;
    const r = await sshExec(
      req.ssh,
      `tail -n ${lines} ${shellQuote(logPath)} 2>/dev/null || tail -n ${lines} /var/log/nginx/${type}.log 2>/dev/null || echo "(empty log)"`,
      { useSudo: true }
    );
    res.json({ log: r.stdout });
  })
);

router.post(
  '/:domain/suspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    await mustExec(req.ssh, `rm -f ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} && nginx -t && systemctl reload nginx`, { useSudo: true }, 'Failed to suspend domain');
    const store = await readStore(req.ssh, 'web', {});
    store[domain] = { ...(store[domain] || { domain }), SUSPENDED: 'yes' };
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `Domain ${domain} suspended` });
  })
);

router.post(
  '/:domain/unsuspend',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    await mustExec(req.ssh, `ln -sf ${shellQuote(`/etc/nginx/sites-available/${domain}`)} ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} && nginx -t && systemctl reload nginx`, { useSudo: true }, 'Failed to enable domain');
    const store = await readStore(req.ssh, 'web', {});
    store[domain] = { ...(store[domain] || { domain }), SUSPENDED: 'no' };
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `Domain ${domain} enabled` });
  })
);

router.delete(
  '/:domain',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const unitName = `kucit-app-${domain.replace(/[^a-z0-9-]/g, '-')}.service`;
    const sslDir = `/usr/local/kucit/data/ssl/${domain}`;
    await mustExec(
      req.ssh,
      `rm -f ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} ${shellQuote(`/etc/nginx/sites-available/${domain}`)} && nginx -t && systemctl reload nginx`,
      { useSudo: true },
      'Failed to delete Nginx vhost'
    );
    await sshExec(
      req.ssh,
      `if [ -f ${shellQuote(`/etc/systemd/system/${unitName}`)} ]; then systemctl disable --now ${shellQuote(unitName)} 2>/dev/null || true; rm -f ${shellQuote(`/etc/systemd/system/${unitName}`)}; systemctl daemon-reload 2>/dev/null || true; fi; rm -rf ${shellQuote(sslDir)}`,
      { useSudo: true }
    );
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const store = await readStore(req.ssh, 'web', {});
      delete store[domain];
      await writeStore(req.ssh, 'web', store);
      const apps = await readStore(req.ssh, 'apps', {});
      if (apps[domain]) {
        delete apps[domain];
        await writeStore(req.ssh, 'apps', apps);
      }
      await appendLog(req.ssh, req.ssh.username, `Deleted web domain ${domain}`);
    }
    res.json({ ok: true, message: `Domain ${domain} deleted successfully` });
  })
);

// Deploy Node.js / Python / Custom app as a real systemd service proxied by Nginx
router.post(
  '/:domain/quick-install',
  wrap(async (req, res) => {
    const domain = safeDomain(req.params.domain);
    const { runtime = 'node', cmd = '', dir = 'app', installCmd = '' } = req.body || {};
    if (!['node', 'python', 'custom'].includes(runtime)) {
      throw new Error('Invalid runtime: choose node, python, or custom');
    }
    const startCmd = cmd.trim() || (runtime === 'node' ? 'npm start' : '');
    if (!startCmd) throw new Error(`Start command is required for runtime ${runtime}`);

    const apps = await readStore(req.ssh, 'apps', {});
    const usedPorts = new Set(Object.values(apps).map((a) => Number(a.port)));
    let port = 3100;
    while (usedPorts.has(port)) port++;

    const workDir = `/var/www/${domain}/${dir.replace(/^\/+/, '') || 'app'}`;
    const unitName = `kucit-app-${domain.replace(/[^a-z0-9-]/g, '-')}.service`;
    const unitContent = `[Unit]
Description=KucitCP App (${domain})
After=network.target

[Service]
Type=simple
WorkingDirectory=${workDir}
Environment=PORT=${port}
ExecStart=/bin/bash -lc ${JSON.stringify(startCmd)}
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
`;
    await mustExec(req.ssh, `mkdir -p ${shellQuote(workDir)}`, { useSudo: true }, 'Failed to create app directory');
    if (installCmd.trim()) {
      await mustExec(req.ssh, `cd ${shellQuote(workDir)} && ${installCmd.trim()}`, { useSudo: true, timeoutMs: 180_000 }, 'Install command failed');
    }
    await mustExec(
      req.ssh,
      `tee ${shellQuote(`/etc/systemd/system/${unitName}`)} > /dev/null && systemctl daemon-reload && systemctl enable --now ${shellQuote(unitName)}`,
      { useSudo: true, stdinData: unitContent },
      'Failed to register app systemd service'
    );
    apps[domain] = { domain, runtime, cmd: startCmd, dir, port, unit: unitName, ...nowStamp() };
    await writeStore(req.ssh, 'apps', apps);

    const store = await readStore(req.ssh, 'web', {});
    const meta = { ...(store[domain] || { domain }), APP_PORT: port };
    await mustExec(req.ssh, `tee ${shellQuote(`/etc/nginx/sites-available/${domain}`)} > /dev/null && nginx -t && systemctl reload nginx`, { useSudo: true, stdinData: buildNginxConf(meta) }, 'Failed to update Nginx proxy');
    store[domain] = meta;
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `App ${runtime} running on port ${port} and proxied to ${domain}` });
  })
);

export default router;
