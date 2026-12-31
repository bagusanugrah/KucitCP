import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp, safeDomain, safeIdent } from '../adapters/kucit-store.js';
import { buildTemplateRecords, syncBindZone } from './dns.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const WEB_TEMPLATES = ['default', 'no-php', 'wordpress', 'spa', 'proxy'];
const PROXY_TEMPLATES = ['default', 'caching', 'websocket'];

function cacheZoneName(domain) {
  return `kcp_${domain.replace(/[^a-z0-9]/gi, '_')}`;
}

function resolveDocroot(meta) {
  if (!meta.CUSTOM_DOCROOT) return `/var/www/${meta.domain}`;
  return meta.CUSTOM_DOCROOT.startsWith('/')
    ? `/var/www/${meta.domain}${meta.CUSTOM_DOCROOT}`
    : meta.CUSTOM_DOCROOT;
}

function resolvePhpSocket(backend) {
  const m = String(backend || '').match(/^PHP-(\d+\.\d+)$/i);
  if (m) return `unix:/run/php/php${m[1]}-fpm.sock`;
  return null;
}

function buildLocationBlock(meta, phpSocket, cacheEnabled) {
  const domain = meta.domain;
  const tpl = meta.TPL || 'default';
  const proxy = meta.PROXY || 'default';

  if (meta.APP_PORT) {
    const wsHeaders = proxy === 'websocket' || true
      ? `        proxy_http_version 1.1;\n        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n`
      : '';
    return `    location / {\n        proxy_pass http://127.0.0.1:${meta.APP_PORT};\n${wsHeaders}        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n        proxy_set_header X-Forwarded-Proto $scheme;\n        proxy_cache_bypass $http_upgrade;\n    }\n`;
  }

  const fastcgiCacheBlock = cacheEnabled
    ? `            fastcgi_cache ${cacheZoneName(domain)};\n            fastcgi_cache_valid 200 ${meta.FASTCGI_DURATION || '5m'};\n            fastcgi_cache_valid 301 302 10m;\n            fastcgi_cache_valid 404 10m;\n            fastcgi_cache_bypass $no_cache;\n            fastcgi_no_cache $no_cache;\n            set $no_cache 0;\n`
    : '';

  const wpCacheBypass = cacheEnabled && tpl === 'wordpress'
    ? `            if ($request_uri ~* "/wp-admin/|/wp-json/|wp-.*.php|xmlrpc.php|/store.*|/cart.*|/my-account.*|/checkout.*") { set $no_cache 1; }\n            if ($http_cookie ~* "comment_author|wordpress_[a-f0-9]+|wp-postpass|wordpress_no_cache|wordpress_logged_in|woocommerce_items_in_cart|PHPSESSID") { set $no_cache 1; }\n`
    : '';

  const phpHandler = phpSocket
    ? `        location ~ [^/]\\.php(/|$) {\n            try_files $uri =404;\n            include /etc/nginx/fastcgi_params;\n            fastcgi_index index.php;\n            fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;\n            fastcgi_param HTTP_HOST $host;\n            fastcgi_pass ${phpSocket};\n${fastcgiCacheBlock}${wpCacheBypass}        }\n`
    : '';

  if (tpl === 'no-php') {
    return `    location / {\n        location ~* ^.+\\.(jpeg|jpg|png|webp|gif|bmp|ico|svg|css|js|woff|woff2)$ {\n            expires max;\n            fastcgi_hide_header "Set-Cookie";\n        }\n    }\n    location ~ [^/]\\.php(/|$) {\n        types { } default_type "text/html";\n    }\n`;
  }

  if (tpl === 'spa') {
    return `    location / {\n        try_files $uri $uri/ /index.html;\n        location ~* ^.+\\.(jpeg|jpg|png|webp|gif|bmp|ico|svg|css|js|woff|woff2)$ {\n            expires 30d;\n        }\n    }\n`;
  }

  if (tpl === 'wordpress') {
    return `    location = /favicon.ico { log_not_found off; access_log off; }\n    location = /robots.txt { try_files $uri $uri/ /index.php?$args; log_not_found off; access_log off; }\n    location / {\n        try_files $uri $uri/ /index.php?$args;\n        location ~* ^.+\\.(ogg|ogv|svg|svgz|woff|woff2|jpg|jpeg|gif|png|webp|ico|css|js)$ {\n            expires 30d;\n            fastcgi_hide_header "Set-Cookie";\n        }\n        location ~* /(?:uploads|files)/.*\\.php$ {\n            deny all;\n            return 404;\n        }\n${phpHandler}    }\n`;
  }

  // default (PHP-FPM + static caching)
  return `    location / {\n        try_files $uri $uri/ /index.php?$query_string =404;\n        location ~* ^.+\\.(jpeg|jpg|png|webp|gif|bmp|ico|svg|css|js|woff|woff2)$ {\n            expires max;\n            fastcgi_hide_header "Set-Cookie";\n        }\n${phpHandler}    }\n`;
}

function buildNginxConf(meta, { phpSocket = null, hasHtpasswd = false } = {}) {
  const domain = meta.domain;
  const aliases = String(meta.ALIAS || '')
    .split(/[,\s]+/)
    .filter(Boolean)
    .join(' ');
  const docroot = resolveDocroot(meta);
  const serverNames = [domain, aliases].filter(Boolean).join(' ');
  const hasSsl = meta.SSL === 'yes' && meta.SSL_CERT && meta.SSL_KEY;
  const forceHttps = hasSsl && meta.SSL_FORCE === 'yes';
  const cacheEnabled = meta.FASTCGI_CACHE === 'yes' && Boolean(phpSocket) && !meta.APP_PORT;
  const authBlock = hasHtpasswd
    ? `    auth_basic "${domain} password access";\n    auth_basic_user_file /usr/local/kucit/data/htpasswd/${domain};\n`
    : '';
  const denyDotfiles = `    location ~ /\\.(?!well-known\\/) {\n        deny all;\n        return 404;\n    }\n`;
  const redirectBlock = meta.REDIRECT
    ? `    return ${meta.REDIRECT_CODE || '301'} ${meta.REDIRECT};\n`
    : '';
  const hstsHeader = hasSsl && meta.SSL_HSTS === 'yes'
    ? `    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;\n`
    : '';
  const locationBlock = meta.REDIRECT ? redirectBlock : buildLocationBlock(meta, phpSocket, cacheEnabled);

  if (hasSsl) {
    const httpBody = forceHttps
      ? `    location /.well-known/ {\n        allow all;\n    }\n    location / {\n        return 301 https://$host$request_uri;\n    }\n`
      : `${denyDotfiles}${authBlock}${locationBlock}`;

    return `# KucitCP managed vhost for ${domain}
server {
    listen 80;
    server_name ${serverNames};
    root ${docroot};
    index index.php index.html index.htm;
    access_log /var/log/nginx/${domain}.access.log;
    error_log /var/log/nginx/${domain}.error.log;
${httpBody}}

server {
    listen 443 ssl${meta.SSL_HTTP3 === 'yes' ? ' http2' : ''};
    server_name ${serverNames};
    root ${docroot};
    index index.php index.html index.htm;
    access_log /var/log/nginx/${domain}.access.log;
    error_log /var/log/nginx/${domain}.error.log;
    ssl_certificate ${meta.SSL_CERT};
    ssl_certificate_key ${meta.SSL_KEY};
${hstsHeader}${denyDotfiles}${authBlock}${locationBlock}}
`;
  }

  return `# KucitCP managed vhost for ${domain}
server {
    listen 80;
    server_name ${serverNames};
    root ${docroot};
    index index.php index.html index.htm;
    access_log /var/log/nginx/${domain}.access.log;
    error_log /var/log/nginx/${domain}.error.log;
${denyDotfiles}${authBlock}${locationBlock}}
`;
}

async function detectDefaultPhpSocket(session, requestedBackend) {
  const explicit = resolvePhpSocket(requestedBackend);
  if (explicit) {
    const check = await sshExec(session, `test -S ${shellQuote(explicit.replace(/^unix:/, ''))} && echo yes || echo no`, { useSudo: true });
    if (check.stdout.trim() === 'yes') return explicit;
  }
  const r = await sshExec(session, `ls -1 /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -n1`, { useSudo: true });
  const found = r.stdout.trim();
  return found ? `unix:${found}` : null;
}

async function syncFastcgiPool(session, domain, enabled) {
  const poolFile = `/etc/nginx/conf.d/kucit_fastcgi_${domain}.conf`;
  const cacheDir = `/var/cache/nginx/micro/${domain}`;
  if (!enabled) {
    await sshExec(session, `rm -f ${shellQuote(poolFile)} && rm -rf ${shellQuote(cacheDir)}`, { useSudo: true });
    return;
  }
  const line = `fastcgi_cache_path ${cacheDir} levels=1:2 keys_zone=${cacheZoneName(domain)}:10m max_size=512m inactive=30m use_temp_path=off;\n`;
  await mustExec(
    session,
    `mkdir -p ${shellQuote(cacheDir)} /etc/nginx/conf.d && tee ${shellQuote(poolFile)} > /dev/null`,
    { useSudo: true, stdinData: line },
    'Failed to configure FastCGI cache pool'
  );
}

async function applyHtpasswd(session, domain, user, pass) {
  const dir = '/usr/local/kucit/data/htpasswd';
  const file = `${dir}/${domain}`;
  if (user && pass) {
    const cleanUser = String(user).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!cleanUser) throw new Error('Invalid HTTP Auth username');
    await mustExec(
      session,
      `mkdir -p ${shellQuote(dir)} && chmod 700 ${shellQuote(dir)} && HASH=$(openssl passwd -6 ${shellQuote(pass)}) && printf '%s:%s\\n' ${shellQuote(cleanUser)} "$HASH" > ${shellQuote(file)} && chmod 644 ${shellQuote(file)}`,
      { useSudo: true },
      'Failed to configure HTTP Basic Auth'
    );
    return { hasHtpasswd: true, authUser: cleanUser };
  }
  if (user === '') {
    await sshExec(session, `rm -f ${shellQuote(file)}`, { useSudo: true });
    return { hasHtpasswd: false, authUser: '' };
  }
  const check = await sshExec(session, `test -f ${shellQuote(file)} && echo yes || echo no`, { useSudo: true });
  return { hasHtpasswd: check.stdout.trim() === 'yes', authUser: user };
}

async function removeFtpAccount(session, ftpUser, docroot) {
  if (!ftpUser) return;
  const protectedUsers = new Set(['root', 'www-data', 'vmail', 'nobody', 'daemon', 'nginx', 'apache', 'mysql', 'postgres']);
  if (protectedUsers.has(ftpUser)) return;
  const usersStore = await readStore(session, 'users', {}).catch(() => ({}));
  if (usersStore[ftpUser]) return;
  const safeUser = String(ftpUser).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!safeUser) return;
  await sshExec(
    session,
    `
    if [ -f /etc/vsftpd.userlist ]; then
      sed -i "/^${safeUser}$/d" /etc/vsftpd.userlist || true
    fi
    if id ${shellQuote(safeUser)} >/dev/null 2>&1; then
      ENTRY="$(getent passwd ${shellQuote(safeUser)} || true)"
      SHELL_NOW="$(printf '%s' "$ENTRY" | cut -d: -f7)"
      HOME_NOW="$(printf '%s' "$ENTRY" | cut -d: -f6)"
      if [ "$SHELL_NOW" = "/usr/sbin/nologin" ] && [ "$HOME_NOW" = ${shellQuote(docroot)} ]; then
        userdel ${shellQuote(safeUser)} >/dev/null 2>&1 || true
      fi
    fi
    `,
    { useSudo: true }
  );
}

async function applyFtpAccount(session, domain, currentFtpUser, requestedUser, requestedPass, docroot) {
  const nextUserRaw = requestedUser === undefined ? currentFtpUser : String(requestedUser || '').trim();
  if (!nextUserRaw) {
    if (currentFtpUser) {
      await removeFtpAccount(session, currentFtpUser, docroot);
    }
    return '';
  }
  const ftpUser = safeIdent(nextUserRaw, 'FTP username');
  const protectedUsers = new Set(['root', 'www-data', 'vmail', 'nobody', 'daemon', 'nginx', 'apache', 'mysql', 'postgres']);
  if (protectedUsers.has(ftpUser)) {
    throw new Error(`FTP username "${ftpUser}" is reserved by the system`);
  }
  const hasVsftpd = await sshExec(session, 'command -v vsftpd >/dev/null 2>&1 && echo yes || echo no', { useSudo: true });
  if (hasVsftpd.stdout.trim() !== 'yes') {
    throw new Error('vsftpd is not installed on this server. Install vsftpd first (e.g. apt install vsftpd) or use SFTP File Manager.');
  }
  const existingCheck = await sshExec(session, `id ${shellQuote(ftpUser)} >/dev/null 2>&1 && echo yes || echo no`, { useSudo: true });
  const isNew = existingCheck.stdout.trim() !== 'yes';
  if (isNew && !requestedPass) {
    throw new Error('FTP password is required when creating a new FTP user');
  }
  if (isNew) {
    const usersStore = await readStore(session, 'users', {}).catch(() => ({}));
    if (usersStore[ftpUser]) {
      throw new Error(`FTP username "${ftpUser}" conflicts with an existing panel user`);
    }
  }
  if (currentFtpUser && currentFtpUser !== ftpUser) {
    await removeFtpAccount(session, currentFtpUser, docroot);
  }
  await mustExec(
    session,
    `
    set -e
    mkdir -p ${shellQuote(docroot)}
    grep -qxF '/usr/sbin/nologin' /etc/shells 2>/dev/null || echo '/usr/sbin/nologin' >> /etc/shells
    if ! id ${shellQuote(ftpUser)} >/dev/null 2>&1; then
      useradd -M -d ${shellQuote(docroot)} -s /usr/sbin/nologin -c ${shellQuote(`KucitCP FTP (${domain})`)} ${shellQuote(ftpUser)}
    else
      ENTRY="$(getent passwd ${shellQuote(ftpUser)})"
      SHELL_NOW="$(printf '%s' "$ENTRY" | cut -d: -f7)"
      HOME_NOW="$(printf '%s' "$ENTRY" | cut -d: -f6)"
      if [ "$SHELL_NOW" != "/usr/sbin/nologin" ] || [ "$HOME_NOW" != ${shellQuote(docroot)} ]; then
        echo "FTP username already belongs to a different system account" >&2
        exit 1
      fi
    fi
    touch /etc/vsftpd.userlist
    grep -qxF ${shellQuote(ftpUser)} /etc/vsftpd.userlist || echo ${shellQuote(ftpUser)} >> /etc/vsftpd.userlist
    if [ -f /etc/vsftpd.conf ] && ! grep -q '^# KucitCP managed vsftpd$' /etc/vsftpd.conf; then
      cp -n /etc/vsftpd.conf /etc/vsftpd.conf.kucitbak 2>/dev/null || true
      cat >> /etc/vsftpd.conf <<'VSFTPD_EOF'

# KucitCP managed vsftpd
local_enable=YES
write_enable=YES
chroot_local_user=YES
allow_writeable_chroot=YES
userlist_enable=YES
userlist_file=/etc/vsftpd.userlist
userlist_deny=NO
VSFTPD_EOF
    fi
    systemctl enable --now vsftpd >/dev/null 2>&1 || true
    systemctl reload vsftpd >/dev/null 2>&1 || systemctl restart vsftpd >/dev/null 2>&1 || true
    `,
    { useSudo: true },
    'Failed to configure vsftpd FTP user'
  );
  if (requestedPass) {
    await mustExec(
      session,
      'chpasswd',
      { useSudo: true, stdinData: `${ftpUser}:${requestedPass}\n` },
      'Failed to set FTP user password'
    );
  }
  return ftpUser;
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
      map[domain] = { domain, user: m.USER || req.query.user || 'root', ...m };
    }
    for (const line of r.stdout.trim().split('\n').filter(Boolean)) {
      const [domain, docroot, ssl, file] = line.split('|');
      if (!domain) continue;
      map[domain] = {
        IP: req.ssh.host,
        DOCUMENT_ROOT: docroot || `/var/www/${domain}`,
        SSL: ssl,
        TPL: 'default',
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
      webTemplates: WEB_TEMPLATES,
      backendTemplates: ['default', ...phpVers],
      proxyTemplates: PROXY_TEMPLATES,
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
        AUTH_USER: '',
        FTP_USER: '',
        SUSPENDED: 'no',
        ...(existing || {}),
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const {
      user = req.ssh.username,
      domain: rawD,
      ip = '',
      aliases = '',
      createDns = false,
      createMail = false,
      letsencrypt = false,
    } = req.body || {};
    const domain = safeDomain(rawD);
    const effectiveIp = ip || req.ssh.host;
    const docroot = `/var/www/${domain}`;
    const confPath = `/etc/nginx/sites-available/${domain}`;
    const meta = {
      domain,
      USER: user,
      IP: effectiveIp,
      ALIAS: aliases,
      DOCUMENT_ROOT: docroot,
      TPL: 'default',
      BACKEND: 'default',
      PROXY: 'default',
      SSL: 'no',
      SSL_FORCE: 'no',
      SSL_HSTS: 'no',
      SSL_HTTP3: 'no',
      FASTCGI_CACHE: 'no',
      FASTCGI_DURATION: '5m',
      SUSPENDED: 'no',
      ...nowStamp(),
    };
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const storeCheck = await readStore(req.ssh, 'web', {});
      if (!storeCheck[domain]) {
        await checkQuota(req.ssh, user, 'WEB_DOMAINS', Object.keys(storeCheck).length);
      }
    }
    const phpSocket = await detectDefaultPhpSocket(req.ssh, 'default');
    const conf = buildNginxConf(meta, { phpSocket, hasHtpasswd: false });
    await mustExec(
      req.ssh,
      `mkdir -p ${shellQuote(docroot)} /etc/nginx/sites-available /etc/nginx/sites-enabled && ([ -f ${shellQuote(`${docroot}/index.html`)} ] || echo ${shellQuote(`<h1>${domain} is live — KucitCP</h1>`)} > ${shellQuote(`${docroot}/index.html`)}) && tee ${shellQuote(confPath)} > /dev/null && ln -sf ${shellQuote(confPath)} ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} && nginx -t && systemctl reload nginx`,
      { useSudo: true, stdinData: conf },
      'Failed to create Nginx vhost'
    );
    if (caps.hasEngine) {
      const store = await readStore(req.ssh, 'web', {});
      store[domain] = meta;
      await writeStore(req.ssh, 'web', store);
      if (createDns) {
        const dnsStore = await readStore(req.ssh, 'dns', {});
        if (!dnsStore[domain]) {
          const exp = new Date();
          exp.setFullYear(exp.getFullYear() + 1);
          const nsList = [`ns1.${domain}`, `ns2.${domain}`];
          dnsStore[domain] = {
            IP: effectiveIp,
            TPL: 'default',
            SOA: nsList[0],
            TTL: '14400',
            EXP: exp.toISOString().slice(0, 10),
            DNSSEC: 'no',
            SUSPENDED: 'no',
            records: buildTemplateRecords({ template: 'default', domain, ip: effectiveIp, nsList }),
            ...nowStamp(),
          };
          await writeStore(req.ssh, 'dns', dnsStore);
          await syncBindZone(req.ssh, domain, dnsStore[domain]).catch(() => {});
        }
      }
      if (createMail) {
        const mailStore = await readStore(req.ssh, 'mail', {});
        if (!mailStore[domain]) {
          mailStore[domain] = {
            ANTISPAM: 'yes',
            ANTIVIRUS: 'yes',
            DKIM: 'yes',
            REJECT: 'no',
            CATCHALL: '',
            RATE_LIMIT: '200',
            SSL: 'no',
            SUSPENDED: 'no',
            accounts: {},
            ...nowStamp(),
          };
          await writeStore(req.ssh, 'mail', mailStore);
        }
      }
      await appendLog(req.ssh, user, `Added web domain ${domain}`);
    }

    let sslWarning = '';
    if (letsencrypt) {
      try {
        await mustExec(
          req.ssh,
          `certbot --nginx -d ${shellQuote(domain)} --non-interactive --agree-tos --register-unsafely-without-email`,
          { useSudo: true, timeoutMs: 120_000 },
          'Certbot SSL failed'
        );
        if (caps.hasEngine) {
          const store = await readStore(req.ssh, 'web', {});
          if (store[domain]) {
            store[domain].SSL = 'yes';
            store[domain].LETSENCRYPT = 'yes';
            store[domain].SSL_CERT = `/etc/letsencrypt/live/${domain}/fullchain.pem`;
            store[domain].SSL_KEY = `/etc/letsencrypt/live/${domain}/privkey.pem`;
            await writeStore(req.ssh, 'web', store);
          }
        }
      } catch (sslErr) {
        if (sslErr?.code === 'SSH_DISCONNECTED') throw sslErr;
        sslWarning = sslErr?.message || 'Certbot SSL challenge failed. Ensure DNS points to this server and port 80 is reachable.';
        if (caps.hasEngine) {
          await appendLog(req.ssh, user, `Added ${domain}, but Let's Encrypt SSL failed`);
        }
      }
    }
    if (sslWarning) {
      return res.json({
        ok: true,
        message: `Domain ${domain} added, but SSL was skipped`,
        warning: sslWarning,
      });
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
    const nextTpl = body.tpl ?? current.TPL ?? 'default';
    if (!WEB_TEMPLATES.includes(nextTpl)) {
      throw new Error(`Invalid web template: ${nextTpl}`);
    }
    const nextDuration = String(body.fastcgiDuration ?? current.FASTCGI_DURATION ?? '5m').trim();
    if (body.fastcgiCache && !/^[1-9][0-9]*[smd]$/.test(nextDuration)) {
      throw new Error('Invalid FastCGI cache duration (use e.g. 30s, 5m, 1d)');
    }
    const next = {
      ...current,
      domain,
      IP: body.ip ?? current.IP,
      ALIAS: body.alias ?? current.ALIAS ?? '',
      TPL: nextTpl,
      BACKEND: body.backend ?? current.BACKEND ?? 'default',
      PROXY: body.proxy ?? current.PROXY ?? 'default',
      CUSTOM_DOCROOT: body.customDocroot ?? current.CUSTOM_DOCROOT ?? '',
      REDIRECT: body.redirect ?? current.REDIRECT ?? '',
      REDIRECT_CODE: body.redirectCode ?? current.REDIRECT_CODE ?? '301',
      SSL_FORCE: typeof body.sslForce === 'boolean' ? (body.sslForce ? 'yes' : 'no') : current.SSL_FORCE || 'no',
      SSL_HSTS: typeof body.sslHsts === 'boolean' ? (body.sslHsts ? 'yes' : 'no') : current.SSL_HSTS || 'no',
      SSL_HTTP3: typeof body.sslHttp3 === 'boolean' ? (body.sslHttp3 ? 'yes' : 'no') : current.SSL_HTTP3 || 'no',
      FASTCGI_CACHE: typeof body.fastcgiCache === 'boolean' ? (body.fastcgiCache ? 'yes' : 'no') : current.FASTCGI_CACHE || 'no',
      FASTCGI_DURATION: nextDuration,
    };

    const { hasHtpasswd, authUser } = await applyHtpasswd(
      req.ssh,
      domain,
      body.httpAuthUser !== undefined ? body.httpAuthUser : current.AUTH_USER,
      body.httpAuthPass || ''
    );
    next.AUTH_USER = authUser || '';

    const docrootNow = resolveDocroot(next);
    if (body.ftpUser !== undefined || body.ftpPass) {
      next.FTP_USER = await applyFtpAccount(
        req.ssh,
        domain,
        current.FTP_USER || '',
        body.ftpUser,
        body.ftpPass || '',
        docrootNow
      );
    }

    const phpSocket = nextTpl === 'no-php' || nextTpl === 'spa'
      ? null
      : await detectDefaultPhpSocket(req.ssh, next.BACKEND);
    const cacheEnabled = next.FASTCGI_CACHE === 'yes' && Boolean(phpSocket) && !next.APP_PORT;
    await syncFastcgiPool(req.ssh, domain, cacheEnabled);

    const confPath = `/etc/nginx/sites-available/${domain}`;
    const conf = buildNginxConf(next, { phpSocket, hasHtpasswd });
    await mustExec(
      req.ssh,
      `mkdir -p ${shellQuote(resolveDocroot(next))} && tee ${shellQuote(confPath)} > /dev/null && nginx -t && systemctl reload nginx`,
      { useSudo: true, stdinData: conf },
      'Failed to update Nginx configuration'
    );
    store[domain] = next;
    await writeStore(req.ssh, 'web', store);
    await appendLog(req.ssh, body.user || req.ssh.username, `Updated web domain ${domain}`);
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
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const store = await readStore(req.ssh, 'web', {});
      store[domain] = {
        ...(store[domain] || { domain }),
        SSL: 'yes',
        LETSENCRYPT: 'yes',
        SSL_CERT: `/etc/letsencrypt/live/${domain}/fullchain.pem`,
        SSL_KEY: `/etc/letsencrypt/live/${domain}/privkey.pem`,
      };
      await writeStore(req.ssh, 'web', store);
    }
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
    const phpSocket = meta.TPL === 'no-php' || meta.TPL === 'spa' ? null : await detectDefaultPhpSocket(req.ssh, meta.BACKEND);
    const hasHtpasswd = Boolean(meta.AUTH_USER);
    const conf = buildNginxConf(meta, { phpSocket, hasHtpasswd });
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
    const htpasswd = `/usr/local/kucit/data/htpasswd/${domain}`;
    await mustExec(
      req.ssh,
      `rm -f ${shellQuote(`/etc/nginx/sites-enabled/${domain}`)} ${shellQuote(`/etc/nginx/sites-available/${domain}`)} ${shellQuote(`/etc/nginx/conf.d/kucit_fastcgi_${domain}.conf`)} && rm -rf ${shellQuote(`/var/cache/nginx/micro/${domain}`)} && nginx -t && systemctl reload nginx`,
      { useSudo: true },
      'Failed to delete Nginx vhost'
    );
    await sshExec(
      req.ssh,
      `if [ -f ${shellQuote(`/etc/systemd/system/${unitName}`)} ]; then systemctl disable --now ${shellQuote(unitName)} 2>/dev/null || true; rm -f ${shellQuote(`/etc/systemd/system/${unitName}`)}; systemctl daemon-reload 2>/dev/null || true; fi; rm -rf ${shellQuote(sslDir)} ${shellQuote(htpasswd)}`,
      { useSudo: true }
    );
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const store = await readStore(req.ssh, 'web', {});
      const prev = store[domain];
      if (prev?.FTP_USER) {
        await removeFtpAccount(req.ssh, prev.FTP_USER, resolveDocroot(prev)).catch(() => {});
      }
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
    let port = apps[domain]?.port ? Number(apps[domain].port) : 3100;
    if (!apps[domain]) {
      while (usedPorts.has(port)) port++;
    }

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
    const meta = { ...(store[domain] || { domain }), APP_PORT: port, TPL: 'proxy' };
    await syncFastcgiPool(req.ssh, domain, false);
    const hasHtpasswd = Boolean(meta.AUTH_USER);
    await mustExec(
      req.ssh,
      `tee ${shellQuote(`/etc/nginx/sites-available/${domain}`)} > /dev/null && nginx -t && systemctl reload nginx`,
      { useSudo: true, stdinData: buildNginxConf(meta, { hasHtpasswd }) },
      'Failed to update Nginx proxy'
    );
    store[domain] = meta;
    await writeStore(req.ssh, 'web', store);
    res.json({ ok: true, message: `App ${runtime} running on port ${port} and proxied to ${domain}` });
  })
);

export default router;
