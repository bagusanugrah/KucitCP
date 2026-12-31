import { DocPage } from './types';

export const ARCH_REF_COMMUNITY_PAGES: DocPage[] = [
  // ─── Architecture & Security ───────────────────────────────────────────────
  {
    slug: 'architecture/core-ux',
    section: 'Architecture & Security',
    title: 'Core UX Patterns',
    description: 'How strict <ConfigLoader> hydration, async background saves, and standby SSH keepalive work under the hood.',
    blocks: [
      { type: 'h2', id: 'config-loader', text: 'Strict `<ConfigLoader>` hydration' },
      {
        type: 'p',
        text: 'Most control panels render an empty edit form while fetching data, which tricks users into submitting blank fields if a network request fails. KucitCP wraps every edit modal and settings tab in `<ConfigLoader>`:',
      },
      {
        type: 'ordered',
        items: [
          '**Loading state:** Shows a pulsing shimmer skeleton while the `GET` request fetches live config over SSH.',
          '**Success state:** Mounts the form pre-populated with exact server values.',
          '**Error state (non-disconnect):** Keeps the form **completely unmounted** and displays the error message plus a **Retry** button.',
          '**Disconnect state (`401` / `503` `SSH_DISCONNECTED`):** Clears the session token and redirects immediately to `/login`.',
        ],
      },
      { type: 'h2', id: 'background-saves', text: 'Background saves (zero page reloads)' },
      {
        type: 'p',
        text: 'Every mutation calls `toast.runTask({ pending, success, errorPrefix, task })` from `ToastContext.jsx`. A floating toast appears immediately, waits for the SSH command to exit, reports the real result (success or exact stderr), and refreshes only the affected table — never `window.location.reload()`.',
      },
      { type: 'h2', id: 'standby-ssh', text: 'Standby SSH sessions (no idle auto-logout)' },
      {
        type: 'p',
        text: 'Unlike traditional web panels that kick you out after 15 minutes of inactivity, KucitCP keeps you logged in as long as SSH stays alive:',
      },
      {
        type: 'list',
        items: [
          '`ssh2` sends keepalive probes every **`10_000 ms`** (`keepaliveCountMax: 3`).',
          '`AuthContext.jsx` sends a lightweight heartbeat check every **`30` seconds**.',
          'Backend session cleanup expires sessions only after **`6` hours** without activity (`SESSION_IDLE_TIMEOUT_MS`), or immediately when the SSH connection drops, the local KucitCP process restarts, or you click {icon:LogOut} **Disconnect SSH**.',
        ],
      },
    ],
  },
  {
    slug: 'architecture/security',
    section: 'Architecture & Security',
    title: 'Security Model',
    description: 'Loopback-only binding, AES-256-GCM encrypted saved profiles, safe sudo stdin handling, and shell quoting.',
    blocks: [
      { type: 'h2', id: 'network-exposure', text: 'Loopback-only binding' },
      {
        type: 'p',
        text: 'The Express backend listens strictly on `127.0.0.1` (default port `47831`). It does not expose a web server port on your VPS and does not accept connections from your LAN unless you deliberately override the bind host.',
      },
      { type: 'h2', id: 'credential-encryption', text: 'Encrypted local profiles (`~/.kucitcp/`)' },
      {
        type: 'list',
        items: [
          'Saved server profiles (host, port, username, password/private key, passphrase) are encrypted at rest with **`AES-256-GCM`** inside `~/.kucitcp/profiles.enc`.',
          'The random 32-byte encryption key is stored in `~/.kucitcp/secret` (`chmod 600`).',
          'Active SSH session tokens live strictly in memory inside the Node.js process and vanish the instant the process stops.',
        ],
      },
      { type: 'h2', id: 'shell-safety', text: 'Command quoting & safe `sudo -S` stdin' },
      {
        type: 'list',
        items: [
          'Dynamic arguments (domains, usernames, paths, unit names) are sanitized via `shellQuote()` and `safeDomain()` before reaching SSH.',
          'Non-root `sudo -S` commands that also carry `stdinData` (e.g. writing Nginx vhosts, SQL statements, or private SSL keys) write the payload to a private **`umask 077`** temporary file first, then invoke `sudo -S` reading from that file, then immediately delete it — preventing secrets from appearing in process args.',
          'SQL queries (`mariadb` / `mysql` / `psql`) are piped via `stdin`, not `-e "..."` command strings.',
        ],
      },
      { type: 'h2', id: 'key-value-parsing', text: 'Safe `KEY=VALUE` parsing' },
      {
        type: 'p',
        text: 'Remote scripts emit plain `KEY=VALUE` lines instead of interpolated JSON strings, avoiding breakage when hostnames, OS names, or config fields contain quotes or special characters.',
      },
    ],
  },
  {
    slug: 'architecture/project-structure',
    section: 'Architecture & Security',
    title: 'Project Structure',
    description: 'Clean repository layout separating the local Express backend, React 19 UI, native engine script, and Next.js docs site.',
    blocks: [
      {
        type: 'code',
        language: 'text',
        output: true,
        code: `KucitCP/
├─ install.sh / uninstall.sh  # Linux / macOS zero-config installer & uninstaller
├─ install.ps1 / install.bat  # Windows 10/11 installer
├─ uninstall.ps1              # Windows clean uninstaller (supports -Purge)
├─ engine/
│  ├─ kucit-engine-install.sh   # Pure native Linux server stack (/usr/local/kucit)
│  └─ kucit-engine-uninstall.sh # Surgical VPS uninstaller (preserves Docker & user data)
├─ server/src/
│  ├─ index.js                # Express + WebSocket bootstrap (127.0.0.1:47831)
│  ├─ ssh/pool.js             # ssh2 connection pool, keepalive, mustExec, safe sudo -S
│  ├─ store/profiles.js       # AES-256-GCM ~/.kucitcp/profiles.enc store
│  ├─ adapters/
│  │  ├─ detect.js            # OS & /usr/local/kucit/engine.conf capability detector
│  │  └─ kucit-store.js       # Atomic JSON store + /var/log/kucit audit logger
│  ├─ middleware/auth.js      # Bearer token & SSH_DISCONNECTED (401/503) guard
│  ├─ ws/terminal.js          # WebSocket PTY bridge + install-engine uploader
│  └─ routes/                 # auth, dashboard, web, dns, mail, db, users, cron, backups, firewall, files, server
├─ client/src/
│  ├─ pages/                  # 13 React pages (Login, Dashboard, Web, DNS, Mail, DB, Users, Cron, Backups, Firewall, Files, Server, Terminal)
│  ├─ components/             # Layout, ConfigLoader, DataTable, Modal, ConfirmDialog, StatusBadge, CommandPalette, KucitLogo
│  └─ context/                # AuthContext (30s heartbeat), ToastContext (runTask), ThemeContext
├─ website/                   # Official Next.js 15 docs & landing site (Vercel-ready)
│  └─ src/lib/docs/           # Modular TypeScript documentation pages
└─ assets/                    # Master SVG & PNG KucitCP brand logos`,
      },
    ],
  },

  // ─── Developer Reference ───────────────────────────────────────────────────
  {
    slug: 'reference/cli',
    section: 'Developer Reference',
    title: 'Local CLI (`kucitcp`)',
    description: 'Commands installed into ~/.local/bin/kucitcp for controlling the local background service.',
    blocks: [
      {
        type: 'p',
        text: 'After running `install.sh`, the `kucitcp` wrapper script is available on your `PATH` (`~/.local/bin/kucitcp`).',
      },
      {
        type: 'table',
        headers: ['Command', 'Description'],
        rows: [
          ['`kucitcp start`', 'Starts the background service (`systemd --user` or `nohup` fallback).'],
          ['`kucitcp stop`', 'Stops the running local KucitCP server.'],
          ['`kucitcp restart`', 'Restarts the server (note: disconnects active in-memory SSH sessions).'],
          ['`kucitcp status`', 'Prints service state and health endpoint status.'],
          ['`kucitcp url`', 'Prints `http://127.0.0.1:47831` (or your configured host/port).'],
          ['`kucitcp open`', 'Opens `http://127.0.0.1:47831` in your default browser.'],
          ['`kucitcp logs`', 'Tails logs from `journalctl --user -u kucitcp` or `~/.kucitcp/kucitcp.log`.'],
          ['`kucitcp uninstall`', 'Stops and removes service, crontab entry, CLI binary, desktop entry, and icon (keeps `~/.kucitcp/`).'],
          ['`kucitcp uninstall --purge`', 'Full clean uninstall — also deletes `~/.kucitcp/` (`profiles.enc`, `secret`, logs).'],
        ],
      },
      { type: 'h2', id: 'custom-port', text: 'Running on a different local port' },
      {
        type: 'code',
        language: 'bash',
        code: `KUCITCP_PORT=47839 node server/src/index.js`,
      },
    ],
  },
  {
    slug: 'reference/rest-api',
    section: 'Developer Reference',
    title: 'REST API Endpoints',
    description: 'Complete local HTTP API exposed by server/src/index.js on http://127.0.0.1:47831/api.',
    blocks: [
      {
        type: 'p',
        text: 'All routes except `/api/health` and `/api/auth/*` require an `Authorization: Bearer <token>` header. When an SSH session is missing or dropped, the backend responds with HTTP `401` or `503` containing `{ "error": "SSH_DISCONNECTED" }`.',
      },
      {
        type: 'table',
        headers: ['Prefix', 'Key Endpoints'],
        rows: [
          ['`/api/health`', '`GET /` (unauthenticated liveness check)'],
          ['`/api/auth`', '`POST /login`, `POST /logout`, `GET /session`, `GET /profiles`, `DELETE /profiles/:id`, `POST /engine-check`'],
          ['`/api/dashboard`', '`GET /overview`, `POST /notifications/:id/ack`'],
          ['`/api/web`', '`GET /`, `GET /meta`, `GET /:domain`, `POST /`, `PUT /:domain`, `DELETE /:domain`, `POST /:domain/ssl/letsencrypt`, `POST /:domain/ssl/custom`, `POST /:domain/quick-install`, `POST /:domain/suspend`, `POST /:domain/unsuspend`, `GET /:domain/logs`'],
          ['`/api/dns`', '`GET /`, `GET /templates`, `GET /:domain`, `POST /`, `PUT /:domain`, `POST /:domain/suspend`, `POST /:domain/unsuspend`, `DELETE /:domain`, `GET/POST /:domain/records`, `PUT /:domain/records/:id`, `POST /:domain/records/:id/suspend`, `POST /:domain/records/:id/unsuspend`, `DELETE /:domain/records/:id`'],
          ['`/api/mail`', '`GET /`, `GET /queue`, `POST /`, `GET/PUT/DELETE /:domain`, `POST /:domain/suspend`, `POST /:domain/unsuspend`, `GET/POST /:domain/accounts`, `DELETE /:domain/accounts/:account`, `GET /:domain/dkim`'],
          ['`/api/db`', '`GET /`, `GET /meta`, `POST /`, `GET/PUT/DELETE /:database`'],
          ['`/api/users`', '`GET /`, `GET /packages`, `GET /shells`, `POST /`, `GET/PUT/DELETE /:username`, `POST /:username/suspend`, `POST /:username/unsuspend`, `GET/POST/DELETE /:username/ssh-keys`, `GET/POST/DELETE /:username/access-keys`, `GET /:username/logs`, `POST /packages`, `PUT/DELETE /packages/:name`'],
          ['`/api/cron`', '`GET /`, `POST /`, `GET/PUT/DELETE /:job`'],
          ['`/api/backups`', '`GET /`, `POST /`, `POST /:backup/restore`, `GET /:backup/download`, `DELETE /:backup`, `GET/PUT /exclusions`'],
          ['`/api/firewall`', '`GET /`, `POST /rules`, `DELETE /rules/:rule`, `POST /bans`, `DELETE /bans/:ip`'],
          ['`/api/files`', '`GET /list`, `GET /read`, `PUT /write`, `POST /upload`, `POST /mkdir`, `GET /download`, `DELETE /delete`'],
          ['`/api/server`', '`GET /services`, `POST /services/:name/:action`, `GET/PUT /config`, `GET /ips`, `GET/PUT /service-config/:svc`, `GET /logs`, `GET /updates`, `GET /search`'],
        ],
      },
    ],
  },
  {
    slug: 'reference/engine-store',
    section: 'Developer Reference',
    title: 'Kucit Engine JSON Store',
    description: 'Schema and locations of the native configuration and metadata files stored under /usr/local/kucit/.',
    blocks: [
      {
        type: 'p',
        text: 'All state files are protected with `chmod 700` on `/usr/local/kucit/data/` and `chmod 600` on individual `.json` files.',
      },
      {
        type: 'table',
        headers: ['File Path', 'Contents'],
        rows: [
          ['`/usr/local/kucit/engine.conf`', 'Flat `KEY=VALUE` config (`VERSION`, `APP_NAME`, `HOSTNAME`, `TIMEZONE`, `LANGUAGE`, `API_SYSTEM`, `FROM_EMAIL`, `BACKUP_GZIP`).'],
          ['`/usr/local/kucit/data/web.json`', 'Web domain metadata (aliases, template, PHP backend, docroot, SSL paths, redirect, `APP_PORT`).'],
          ['`/usr/local/kucit/data/apps.json`', 'Deployed app runtime registry (`runtime`, `cmd`, `dir`, `port`, `unit`).'],
          ['`/usr/local/kucit/data/dns.json`', 'Bind9 zone metadata & record map synced to `/etc/bind/zones/db.<domain>`.'],
          ['`/usr/local/kucit/data/mail.json`', 'Mail domain & mailbox metadata (`v1.0.0` metadata-only).'],
          ['`/usr/local/kucit/data/db.json`', 'Database tracking metadata alongside real MariaDB/PostgreSQL grants.'],
          ['`/usr/local/kucit/data/users.json`', 'User metadata mapped alongside real Linux accounts.'],
          ['`/usr/local/kucit/data/packages.json`', 'Resource quota package templates (`v1.0.0` metadata-only).'],
          ['`/usr/local/kucit/data/access-keys.json`', 'API access key records (`v1.0.0` metadata-only).'],
          ['`/usr/local/kucit/data/logs.json`', 'Panel audit log JSON (capped at `300` entries, mirrored to `/var/log/kucit/system.log`).'],
          ['`/usr/local/kucit/data/firewall.json`', 'Recorded Fail2ban / firewall IP bans (`ip`, `CHAIN`, `DATE`, `TIME`).'],
          ['`/usr/local/kucit/data/exclusions.json`', 'Stored backup exclusion patterns.'],
        ],
      },
    ],
  },
  {
    slug: 'reference/server-paths',
    section: 'Developer Reference',
    title: 'Key File Paths Reference',
    description: 'Quick cheat-sheet of every local and remote path touched by KucitCP.',
    blocks: [
      { type: 'h2', id: 'local-paths', text: 'On your local machine' },
      {
        type: 'table',
        headers: ['Path', 'Purpose'],
        rows: [
          ['`~/.kucitcp/profiles.enc`', 'AES-256-GCM encrypted saved SSH profiles.'],
          ['`~/.kucitcp/secret`', 'Local encryption key (`chmod 600`).'],
          ['`~/.local/bin/kucitcp`', 'CLI wrapper script (`start`, `stop`, `restart`, `status`, `open`, `logs`, `uninstall`).'],
          ['`~/.config/systemd/user/kucitcp.service`', 'Persistent user service unit on Linux (`systemd`).'],
        ],
      },
      { type: 'h2', id: 'remote-paths', text: 'On your remote VPS' },
      {
        type: 'table',
        headers: ['Path', 'Purpose'],
        rows: [
          ['`/usr/local/kucit/`', 'Kucit Engine root (`engine.conf`, `data/`, `data/ssl/`).'],
          ['`/var/log/kucit/system.log`', 'Kucit Engine audit log entries.'],
          ['`/etc/nginx/sites-available/`', 'Nginx virtual hosts created by KucitCP.'],
          ['`/etc/nginx/sites-enabled/`', 'Symlinks for active (non-suspended) domains.'],
          ['`/etc/systemd/system/kucit-app-*.service`', 'Managed Node.js / Python / Custom app units.'],
          ['`/etc/bind/zones/db.<domain>`', 'Generated Bind9 zone files.'],
          ['`/var/backups/kucitcp/`', 'Backup archives (`kucitcp-backup-*.tar.gz`).'],
          ['`/tmp/kucit-engine-install.sh`', 'Uploaded engine installer script (via `mode=install-engine`).'],
          ['`*.kucitbak`', 'Automatic backup created beside any file edited in **Config Editor**.'],
        ],
      },
    ],
  },

  // ─── Community & Support ───────────────────────────────────────────────────
  {
    slug: 'community/troubleshooting',
    section: 'Community & Support',
    title: 'Troubleshooting FAQ',
    description: 'Direct answers to the most common installation, SSH, SSL, and engine issues.',
    blocks: [
      { type: 'h2', id: 'port-in-use', text: 'Port `47831` is already in use or browser shows “Unable to connect”' },
      {
        type: 'code',
        language: 'bash',
        code: `kucitcp status
kucitcp logs
ss -tlnp | grep 47831`,
      },
      {
        type: 'p',
        text: 'If the service is stopped, run `kucitcp start`. If another program occupies `47831`, override `KUCITCP_PORT` when starting.',
      },
      { type: 'h2', id: 'kicked-to-login', text: 'Why was I suddenly redirected to `/login`?' },
      {
        type: 'p',
        text: 'KucitCP does **not** auto-logout after a few minutes idle. You only land back on `/login` for one of four reasons:',
      },
      {
        type: 'ordered',
        items: [
          'The SSH tunnel actually dropped (ISP hiccup, laptop sleep, or VPS reboot).',
          'The session exceeded `6` hours with zero requests (`SESSION_IDLE_TIMEOUT_MS`).',
          'The local `kucitcp` service restarted (in-memory auth tokens are cleared on restart).',
          'You clicked {icon:LogOut} **Disconnect SSH**.',
        ],
      },
      { type: 'h2', id: 'config-loader-error', text: 'Why is the edit form hidden with a Retry button?' },
      {
        type: 'p',
        text: 'That is intentional `<ConfigLoader>` protection. Fetching the current config from the VPS failed, so KucitCP refuses to display an empty form that might overwrite your real settings. Check the error banner message (usually missing file permissions or a non-root user missing `sudo`), then click **Retry**.',
      },
      { type: 'h2', id: 'apt-oom', text: '`kucit-engine-install.sh` got killed during `apt-get` on a 512 MB–1 GB VPS' },
      {
        type: 'p',
        text: 'Small VPS instances run out of RAM during MariaDB or PHP package installation. Add a `1 GB` swap file (see [Best Practices](/docs/introduction/best-practices)) and re-run `sudo bash /tmp/kucit-engine-install.sh`. The script is safe to re-run.',
      },
      { type: 'h2', id: 'node-not-found-install', text: 'Installer fails with `nvm` error under `set -u`' },
      {
        type: 'p',
        text: 'Ensure you are on the latest release (`v1.0.0` wraps `source "$NVM_DIR/nvm.sh"` with `set +u` / `set -u`). Alternatively install Node.js 22 LTS manually and re-run `bash install.sh`.',
      },
    ],
  },
  {
    slug: 'community/contributing',
    section: 'Community & Support',
    title: 'Contributing',
    description: 'How to set up a local dev environment, follow code conventions, and verify pull requests.',
    blocks: [
      {
        type: 'p',
        text: 'Contributions are welcome under **GPL-3.0**. Keep changes strictly in **English**, avoid introducing any third-party control panel branding, and keep **honest documentation** matching actual code behavior.',
      },
      { type: 'h2', id: 'dev-setup', text: 'Local development setup' },
      {
        type: 'code',
        language: 'bash',
        code: `git clone https://github.com/bagusanugrah/KucitCP.git
cd KucitCP
npm --prefix server install
npm --prefix client install
npm --prefix website install`,
      },
      { type: 'h2', id: 'pre-pr-checks', text: 'Pre-PR verification checklist' },
      {
        type: 'p',
        text: 'Run all four checks before opening a pull request:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `bash -n install.sh && bash -n engine/kucit-engine-install.sh
for f in server/src/*.js server/src/*/*.js; do node --check "$f" || exit 1; done
npm --prefix client run build
npm --prefix website run build`,
      },
      { type: 'h2', id: 'docs-syntax', text: 'Documentation formatting syntax' },
      {
        type: 'p',
        text: 'Pages live under `website/src/lib/docs/`. You can use inline formatting inside any `p`, `list`, `ordered`, `table`, `callout`, or heading:',
      },
      {
        type: 'list',
        items: [
          'Wrap paths, commands, ports, and flags in backticks to render highlighted inline chips (e.g. `` `/etc/nginx/nginx.conf` ``).',
          'Wrap UI labels in double asterisks (e.g. `**Add Domain**`).',
          'Insert exact KucitCP UI icons inline using `{icon:Plus}`, `{icon:Edit3}`, `{icon:Save}`, `{icon:Trash2}`, `{icon:Rocket}`, `{icon:Lock}`, `{icon:ShieldCheck}`, `{icon:Terminal}`, etc. (full map in `website/src/components/InlineText.tsx`).',
          'Use `type: "ordered"` for numbered click-by-click guides and `output: true` on `code` blocks for realistic server output.',
        ],
      },
    ],
  },
  {
    slug: 'community/roadmap',
    section: 'Community & Support',
    title: 'Release Scope & Roadmap',
    description: 'Honest v1.0.0 feature matrix showing live OS execution vs metadata-only modules, plus what is planned next.',
    blocks: [
      { type: 'h2', id: 'v1-matrix', text: 'v1.0.0 reality matrix' },
      {
        type: 'table',
        headers: ['Feature', 'v1.0.0 Execution Level'],
        rows: [
          ['Telemetry, Services, Logs, Updates', '**Full live OS execution** (`systemctl`, `journalctl`, `apt`/`dnf`)'],
          ['Web Domains, Nginx Vhosts, SSL/Certbot, Custom SSL', '**Full live OS execution** (`nginx -t`, `certbot --nginx`)'],
          ['Node.js / Python / Custom Apps', '**Full `systemd` unit** (`kucit-app-*.service`) + Nginx proxy'],
          ['DNS Zones & Records', '**Full Bind9 sync** (`/etc/bind/zones/db.<domain>` + `rndc reload`)'],
          ['Databases (MySQL/MariaDB & PostgreSQL)', '**Full live SQL execution** over SSH `stdin`'],
          ['Linux Users & SSH Keys', '**Full `useradd`/`usermod`/`userdel`** & `authorized_keys`'],
          ['Cron Jobs', '**Full live `crontab` CRUD**'],
          ['Backups & Restore', '**Full selective restore + SQL/crontab dumps + exclusions + download** (`/var/backups/kucitcp/`)'],
          ['Firewall & Fail2ban', '**Full `ufw`/`firewalld`/`iptables`/`fail2ban-client`** (source IP/CIDR, comments, SSH lockout guard)'],
          ['SFTP File Manager & Raw Config Editor', '**Full SFTP** (`50 MB` upload, `2 MB` edit) + auto `.kucitbak`'],
          ['Web Domains & SSL', '**Live Nginx + Certbot + FastCGI + HTTP Auth + vsftpd FTP** (`/var/www/`, `sites-available/`, `htpasswd/`)'],
          ['Mail Domains & Accounts', '**Live Postfix + Dovecot + OpenDKIM** (Maildir under `/var/mail/vhosts/`, SHA-512-CRYPT, `mailq`; metadata fallback if absent)'],
          ['Package Quotas & Usage', '**Live counts & disk usage (`du -sm`)**; enforces Web/DNS/Mail/DB/Cron/Backups limits and applies kernel `setquota` when `usrquota` is mounted'],
          ['API Access Keys', '**Live `scrypt` hashed keys** (`access-keys.json`, verified via `X-Kucit-Access-Key` / `X-Kucit-Secret-Key` or Basic auth + `read-only` enforcement)'],
          ['Backups & Offsite Sync', '**Live `tar.gz` snapshots, SQL/crontab dumps, `--exclude=`, selective restore, download & Rclone/SFTP sync**'],
          ['Firewall & Fail2ban', '**Live `ufw`, `firewalld` rich rules, writable `iptables`, active SSH lockout guard & Fail2ban**'],
        ],
      },
      { type: 'h2', id: 'planned-next', text: 'Planned for future releases' },
      {
        type: 'list',
        items: [
          'Kernel-level per-user **bandwidth** shaping/accounting (requires traffic metering daemon).',
          'Multi-server quick switcher and live WebSocket log tailing.',
          'Automated scheduled backup cron profiles with retention pruning.',
        ],
      },
    ],
  },
];
