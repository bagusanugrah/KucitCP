import { DocPage } from './types';

export const SERVER_ADMIN_PAGES: DocPage[] = [
  {
    slug: 'server-administration/kucit-engine',
    section: 'Server Administration',
    title: 'Kucit Engine Setup',
    description: 'Install the pure native Linux server stack (Nginx, Certbot, MariaDB, PHP-FPM, Bind9, UFW, Fail2ban) under /usr/local/kucit.',
    blocks: [
      {
        type: 'p',
        text: 'Kucit Engine is **not** a web panel daemon — it installs standard Linux server packages and initializes lightweight JSON state under `/usr/local/kucit/` so KucitCP can manage domains, DNS zones, apps, custom SSL, and audit logs cleanly.',
      },
      { type: 'h2', id: 'what-gets-installed', text: 'What Kucit Engine installs' },
      {
        type: 'table',
        headers: ['Component', 'Packages Installed', 'Purpose'],
        rows: [
          ['Web Server', '`nginx`', 'Virtual hosts, reverse proxy, HTTP/HTTPS routing'],
          ['SSL Automation', '`certbot`, `python3-certbot-nginx`', "One-click Let's Encrypt issuance & renewal"],
          ['Database', '`mariadb-server`, `mariadb-client`', 'MySQL-compatible relational database server'],
          ['PHP Runtime', '`php-fpm`, `php-mysql`, `php-curl`, `php-mbstring`, `php-xml`, `php-zip`, `php-gd`', 'Optional PHP execution (fallback skips if unavailable)'],
          ['DNS Server', '`bind9`, `bind9utils`', 'Authoritative DNS zones written to `/etc/bind/zones/`'],
          ['Security', '`ufw`, `fail2ban`', 'Firewall rules (auto-allows active SSH port) + IP bans'],
          ['Utilities', '`cron`, `curl`, `jq`, `tar`, `gzip`, `ca-certificates`', 'Scheduled tasks, backups, JSON inspection'],
        ],
      },
      { type: 'h2', id: 'installing-from-ui', text: 'Installing Kucit Engine from KucitCP' },
      {
        type: 'ordered',
        items: [
          'Connect to your VPS over SSH and stay on the {icon:LayoutDashboard} **Overview** page.',
          'In the **Native Linux Mode Active** banner, click {icon:Download} **Prepare Engine Installer**. KucitCP uploads the bundled script to `/tmp/kucit-engine-install.sh` on the **remote VPS** and opens the {icon:Terminal} **SSH Terminal**.',
          'Inside that embedded terminal (on the VPS — **not** your laptop!), run:',
        ],
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo bash /tmp/kucit-engine-install.sh`,
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Run on the VPS, not your laptop',
        text: 'Never run `/tmp/kucit-engine-install.sh` inside your local laptop terminal. Run it inside KucitCP\'s embedded **SSH Terminal** (or an SSH session connected to your VPS). The script is idempotent — running it twice will not wipe existing `/usr/local/kucit/data/*.json` files.',
      },
      { type: 'h2', id: 'verifying-engine', text: 'Verifying the installation' },
      {
        type: 'p',
        text: 'When setup completes, check the config file and running services on the VPS:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `cat /usr/local/kucit/engine.conf
sudo systemctl is-active nginx mariadb bind9 fail2ban`,
      },
      {
        type: 'code',
        output: true,
        code: `VERSION=1.0.0
APP_NAME=KucitCP
HOSTNAME=prod-vps-01
TIMEZONE=UTC
LANGUAGE=en
API_SYSTEM=0
FROM_EMAIL=admin@prod-vps-01
BACKUP_GZIP=4
active
active
active
active`,
      },
      {
        type: 'p',
        text: 'Return to {icon:LayoutDashboard} **Overview** and click {icon:RefreshCw} **Refresh Data** — the badge in the top header switches from `Native Linux` to `Kucit Engine`.',
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Why is `ufw` still stopped after installation?',
        text: 'Kucit Engine pre-allows your SSH port (from `/etc/ssh/sshd_config` and `/etc/ssh/sshd_config.d/*.conf`), `80/tcp`, and `443/tcp`, but intentionally leaves `ufw` disabled so you never get locked out of SSH. See [Enabling UFW safely](/docs/server-administration/firewall#enabling-ufw-safely) before turning it on.',
      },
      { type: 'h2', id: 'uninstalling-engine', text: 'Removing Kucit Engine cleanly (without wiping your VPS)' },
      {
        type: 'p',
        text: 'If you already run Docker, custom databases, or other apps on the VPS, do **not** reinstall the OS just to remove Kucit Engine. Use the bundled surgical uninstaller — either by visiting `/terminal?mode=uninstall-engine` in KucitCP or downloading `engine/kucit-engine-uninstall.sh` onto the VPS over SSH:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `# Safe interactive removal (keeps Docker, /var/www/*, databases, backups & OS packages)
sudo bash /tmp/kucit-engine-uninstall.sh

# Optional flags:
sudo bash /tmp/kucit-engine-uninstall.sh --yes --purge-backups --purge-mail`,
      },
      {
        type: 'list',
        items: [
          '**Removed:** `/usr/local/kucit`, `/var/log/kucit`, `kucit-app-*.service` units, Nginx vhosts bearing the `# KucitCP managed vhost for` header, `kucit_fastcgi_*.conf`, Bind9 zones listed in `dns.json`, and `/etc/dovecot/conf.d/99-kucit-vmail.conf`.',
          '**Preserved:** Docker containers/volumes, `/var/www/*`, MariaDB/PostgreSQL databases, unrelated Nginx/Bind9 configs, OS packages, and `/var/backups/kucitcp/` (unless `--purge-backups` is passed).',
        ],
      },
    ],
  },
  {
    slug: 'server-administration/ssl-certificates',
    section: 'Server Administration',
    title: 'SSL Certificates',
    description: "Issue free Let's Encrypt certificates with Certbot, install custom PEM/CRT bundles, and troubleshoot challenge failures.",
    blocks: [
      { type: 'h2', id: 'letsencrypt-cli-and-ui', text: "How Let's Encrypt issuance works" },
      {
        type: 'p',
        text: "When you click {icon:ShieldCheck} on a domain row in **Web & SSL**, KucitCP runs `certbot --nginx` over SSH for that domain and reloads Nginx on success.",
      },
      { type: 'h2', id: 'custom-ssl-setup', text: 'Installing a custom SSL certificate (Cloudflare Origin CA, ZeroSSL, commercial)' },
      {
        type: 'ordered',
        items: [
          'Open {icon:Globe} **Web & SSL** and click the {icon:Lock} icon on the target domain row (requires **Kucit Engine**).',
          'Paste the full PEM certificate into **SSL Certificate (`.crt`)**.',
          'Paste the matching private key into **SSL Private Key (`.key`)**.',
          'Optional: paste intermediate certificates into **CA Bundle** — KucitCP appends them into `fullchain.pem`.',
          'Click **Install SSL**. Files are stored under `/usr/local/kucit/data/ssl/<domain>/` with `chmod 700` on the directory and `chmod 600` on `privkey.pem`, then Nginx is tested (`nginx -t`) and reloaded.',
        ],
      },
      { type: 'h2', id: 'auto-renewal', text: 'Checking certificate auto-renewal' },
      {
        type: 'code',
        language: 'bash',
        code: `sudo certbot certificates
sudo certbot renew --dry-run`,
      },
      { type: 'h2', id: 'ssl-troubleshooting', text: 'I am unable to issue SSL for my domain' },
      {
        type: 'list',
        items: [
          '**`DNS problem: NXDOMAIN`:** The domain has no `A` record pointing at your VPS yet. Create it and wait for propagation.',
          '**`Timeout during connect (likely firewall problem)`:** Open TCP ports `80` and `443` in {icon:Shield} **Firewall** and your cloud provider security panel.',
          '**`Invalid response ... /.well-known/acme-challenge/`:** If using Cloudflare orange-cloud proxy, switch temporarily to gray-cloud (**DNS only**) or install a **Cloudflare Origin CA** certificate via {icon:Lock}.',
          '**`nginx -t` failed:** Open {icon:Server} **Server & Config** → {icon:FileText} **System Logs** → `NGINX` to see the exact syntax line.',
        ],
      },
    ],
  },
  {
    slug: 'server-administration/firewall',
    section: 'Server Administration',
    title: 'Firewall & Fail2ban',
    description: 'Manage UFW / firewalld rules, view iptables chains, and ban or unban attacking IPs via Fail2ban.',
    blocks: [
      {
        type: 'p',
        text: 'Open {icon:Shield} **Firewall** in the sidebar. KucitCP auto-detects the active firewall engine in priority order: `ufw` → `firewalld` → `iptables`.',
      },
      {
        type: 'table',
        headers: ['Detected Engine', 'Read Rules', 'Add / Delete Rules via UI'],
        rows: [
          ['`ufw` (Ubuntu / Debian default)', 'Yes (`ufw status numbered`)', 'Yes (`ufw allow/deny`, `ufw delete`)'],
          ['`firewalld` (RHEL / Rocky / Alma)', 'Yes (`firewall-cmd --list-all`)', 'Yes (`--permanent --add-port` + `--reload`)'],
          ['`iptables` (fallback)', 'Yes (`iptables -L INPUT -n`)', 'Yes (`iptables -I/-D INPUT` with source IP & comment)'],
        ],
      },
      { type: 'h2', id: 'enabling-ufw-safely', text: 'Enabling UFW safely on a fresh VPS' },
      {
        type: 'p',
        text: 'On fresh Ubuntu/Debian servers, `ufw` is disabled (`stopped`) by default, and **Firewall Rules** shows `0` until it is enabled. Kucit Engine adds safe default rules (`<SSH_PORT>/tcp`, `80/tcp`, `443/tcp`) during setup but **intentionally does not run `ufw enable`** automatically so a non-standard SSH configuration (such as `systemd` `ssh.socket` overrides) can never lock you out.',
      },
      {
        type: 'callout',
        variant: 'warning',
        title: 'Do not rely on the Play button to enable UFW',
        text: 'Clicking {icon:Play} next to `ufw` in **System Services** only invokes `systemctl start ufw`, which does not change `ENABLED=no` in `/etc/ufw/ufw.conf`. Always verify your rules and run `sudo ufw enable` inside the **SSH Terminal** instead.',
      },
      { type: 'h3', id: 'ufw-step-1', text: '1. Verify your queued rules first' },
      {
        type: 'p',
        text: 'Open {icon:Terminal} **SSH Terminal** and check every queued rule before turning the firewall on:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo ufw show added`,
      },
      {
        type: 'code',
        output: true,
        code: `Added user rules (see 'ufw status' for running firewall):
ufw allow 24600/tcp
ufw allow 80/tcp
ufw allow 443/tcp`,
      },
      {
        type: 'p',
        text: 'If your active SSH port is **missing**, add it immediately with `sudo ufw allow <PORT>/tcp` before continuing.',
      },
      { type: 'h3', id: 'ufw-step-2', text: '2. Enable UFW and confirm' },
      {
        type: 'code',
        language: 'bash',
        code: `sudo ufw enable
sudo ufw status numbered`,
      },
      {
        type: 'p',
        text: 'Once enabled, **Firewall Rules** on {icon:LayoutDashboard} **Overview** and the {icon:Shield} **Firewall** table will display all active IPv4/IPv6 rules.',
      },
      { type: 'h2', id: 'adding-rule', text: 'Adding a firewall rule' },
      {
        type: 'ordered',
        items: [
          'Click {icon:Plus} **Add Rule** in the top right.',
          'Select **Action** (`ACCEPT` or `DROP`) and **Protocol** (`TCP`, `UDP`, or `ICMP`).',
          'Enter **Port** (single port like `8080`, or range syntax supported by your engine).',
          'Click **Save Rule**. KucitCP passes `action`, `port`, `protocol`, source **IP Address / CIDR**, and **Comment** straight to `ufw` (`from <ip> to any port <port> proto <proto> comment ...`), `firewalld` (rich rules for source IP/DROP), or `iptables`. Dropping your active SSH port is blocked automatically to prevent lockout.',
        ],
      },
      {
        type: 'callout',
        variant: 'danger',
        title: 'Do not lock yourself out of SSH',
        text: 'Never add a `DROP` rule for your active SSH port (default `22`, or your custom port such as `24600`). Always verify `ufw status` shows your SSH port as `ALLOW` before enabling `ufw`.',
      },
      { type: 'h2', id: 'fail2ban-bans', text: 'Banning and unbanning IPs with Fail2ban' },
      {
        type: 'p',
        text: 'Switch to the **Fail2ban** tab (available with **Kucit Engine**). Supported jail chains in the dropdown are `sshd` (SSH), `nginx-http-auth` (WEB), `postfix` (MAIL), `kucit` (PANEL), and `recidive`.',
      },
      {
        type: 'ordered',
        items: [
          'Click {icon:Ban} **Ban IP**.',
          'Enter the offending **IP Address** (e.g. `203.0.113.45`) and pick the **Chain**.',
          'Click **Ban IP**. KucitCP runs `fail2ban-client set <chain> banip <ip>` (falling back to `ufw deny from <ip>` or `iptables -I INPUT -s <ip> -j DROP` if Fail2ban is not installed) and records it in `/usr/local/kucit/data/firewall.json`.',
          'To release an IP later, click **Unban** on its row (removes the ban across `fail2ban-client`, `ufw`, and `iptables`, plus `firewall.json`).',
        ],
      },
      { type: 'h2', id: 'changed-ssh-port', text: 'I changed my SSH port and cannot reconnect' },
      {
        type: 'p',
        text: 'Use your VPS provider web console (VNC/serial console) to allow the new port and reload `ufw` + `sshd`:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo ufw allow 24600/tcp
sudo ufw reload
sudo sshd -t && sudo systemctl restart ssh`,
      },
    ],
  },
  {
    slug: 'server-administration/backups',
    section: 'Server Administration',
    title: 'Backups & Restore',
    description: 'Create compressed .tar.gz server snapshots under /var/backups/kucitcp/, restore archives, and store exclusion lists.',
    blocks: [
      {
        type: 'p',
        text: 'Navigate to {icon:Archive} **Backups** in the sidebar. KucitCP lists every `.tar`, `.tar.gz`, or `.tar.zst` archive stored in `/var/backups/kucitcp/`.',
      },
      { type: 'h2', id: 'creating-backup', text: 'Creating a backup archive' },
      {
        type: 'ordered',
        items: [
          'Click {icon:Plus} **Create Backup**.',
          'Wait for the floating toast to complete (timeout: `240` seconds). KucitCP applies any saved patterns from **Exclusions** (`--exclude=...`), dumps live MariaDB/MySQL (`mysqldump --all-databases`), PostgreSQL (`pg_dumpall`), and `crontab -l` into `/tmp/kucit_backup_stage/`, then archives `/etc/nginx`, `/etc/apache2`, `/etc/bind`, `/etc/postfix`, `/etc/dovecot`, `/var/www`, `/usr/local/kucit/data`, and the staged dumps into `/var/backups/kucitcp/kucitcp-backup-<timestamp>.tar.gz`.',
          'The table refreshes automatically showing the archive filename, size, and timestamp.',
        ],
      },
      { type: 'h2', id: 'restoring-backup', text: 'Restoring a backup' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:RotateCcw} icon on the archive row (requires **Kucit Engine**).',
          'Review the restore modal checkboxes and click **Start Restore**.',
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Selective component restore & exclusions',
        text: 'Checkboxes extract **only** the selected paths from the archive (`web`, `dns`, `mail`, `db`, `cron`, `udir`), restore SQL dumps / `crontab` when checked, and reload Nginx / Bind9 accordingly. Patterns saved in {icon:Settings2} **Exclusions** (`/usr/local/kucit/data/exclusions.json`) are applied as `--exclude=` flags on every new backup. Click {icon:Download} on any row to download the `.tar.gz` archive straight from your browser.',
      },
      { type: 'h2', id: 'downloading-offsite', text: 'Copying a backup off your VPS' },
      {
        type: 'p',
        text: 'Backups stored on the same VPS do not protect against provider failure. Pull a copy down to your laptop anytime using `scp`:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `scp -P 22 root@your-vps-ip:/var/backups/kucitcp/kucitcp-backup-*.tar.gz ~/Backups/`,
      },
      {
        type: 'p',
        text: 'To delete an old archive and free disk space, click {icon:Trash2} and confirm **Delete**.',
      },
    ],
  },
  {
    slug: 'server-administration/configuration',
    section: 'Server Administration',
    title: 'Server Settings & Raw Config Editor',
    description: 'Manage system services, hostname, timezone, network IPs, and safely edit raw daemon configuration files with automatic .kucitbak backups.',
    blocks: [
      {
        type: 'p',
        text: 'Open {icon:Server} **Server & Config** in the sidebar. All six tabs (`Services`, `Server Settings`, `Config Editor`, `Network IPs`, `System Logs`, `Updates`) run asynchronously without reloading the browser.',
      },
      { type: 'h2', id: 'services-tab', text: 'Managing system services' },
      {
        type: 'p',
        text: 'The **Services** tab polls `systemctl` for `nginx`, `apache2`, `httpd`, `php-fpm`, `mariadb`, `mysql`, `postgresql`, `named`, `bind9`, `postfix`, `dovecot`, `fail2ban`, `ufw`, `firewalld`, `cron`, `crond`, `ssh`, `sshd`, `docker`, and `redis-server`. Use {icon:Play} **Start**, {icon:Square} **Stop**, or {icon:RotateCw} **Restart** on any row.',
      },
      { type: 'h2', id: 'server-settings-tab', text: 'Updating hostname, timezone & engine config' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Settings} **Server Settings** tab and wait for `<ConfigLoader>` to hydrate live values.',
          'Edit **Hostname** (runs `hostnamectl set-hostname`) or **Timezone** (runs `timedatectl set-timezone`, e.g. `Asia/Jakarta` or `UTC`).',
          'With **Kucit Engine**, you can also edit **App Name**, **From Email**, **Backup Gzip Level (1-9)**, and **Panel API** (`engine.conf`).',
          'Click {icon:Save} **Save Settings**.',
        ],
      },
      { type: 'h2', id: 'config-editor-tab', text: 'Using the Raw Config Editor (.kucitbak)' },
      {
        type: 'p',
        text: 'The {icon:FileCode2} **Config Editor** tab lets you inspect and edit core daemon configs straight in the browser. Before writing your changes, KucitCP automatically backs up the previous file to `<path>.kucitbak`.',
      },
      {
        type: 'table',
        headers: ['Target Button', 'Candidate Paths Checked (First Match Wins)'],
        rows: [
          ['**Nginx**', '`/etc/nginx/nginx.conf`'],
          ['**Apache2**', '`/etc/apache2/apache2.conf`, `/etc/httpd/conf/httpd.conf`'],
          ['**PHP-FPM**', '`/etc/php/*/fpm/php.ini`, `/etc/php.ini`'],
          ['**MySQL/MariaDB**', '`/etc/mysql/mariadb.conf.d/50-server.cnf`, `/etc/mysql/my.cnf`, `/etc/my.cnf`'],
          ['**PostgreSQL**', '`/etc/postgresql/*/main/postgresql.conf`, `/var/lib/pgsql/data/postgresql.conf`'],
          ['**Bind9 DNS**', '`/etc/bind/named.conf.options`, `/etc/named.conf`'],
          ['**Dovecot Mail**', '`/etc/dovecot/dovecot.conf`'],
          ['**OpenSSH**', '`/etc/ssh/sshd_config`'],
        ],
      },
      {
        type: 'ordered',
        items: [
          'Click the service pill button (e.g. **Nginx** or **OpenSSH**).',
          'Wait for `<ConfigLoader>` to read the live file from the server.',
          'Make your edits carefully. Leave **Reload/Restart after saving** checked only if you are confident in your syntax.',
          'Click {icon:Save} **Save Config (Auto Backup)**.',
        ],
      },
      { type: 'h2', id: 'rollback-config', text: 'Rolling back a broken config edit' },
      {
        type: 'code',
        language: 'bash',
        code: `sudo cp /etc/nginx/nginx.conf.kucitbak /etc/nginx/nginx.conf
sudo nginx -t && sudo systemctl reload nginx`,
      },
    ],
  },
  {
    slug: 'server-administration/logs-updates',
    section: 'Server Administration',
    title: 'System Logs & OS Updates',
    description: 'Inspect live journalctl, Nginx, SSH auth, MariaDB, Mail, and Kucit Engine logs, and check upgradable OS packages.',
    blocks: [
      { type: 'h2', id: 'system-logs', text: 'Viewing system logs' },
      {
        type: 'p',
        text: 'Inside {icon:Server} **Server & Config**, click the {icon:FileText} **System Logs** tab to tail the last `150` lines (API supports `20`–`500`) from six sources:',
      },
      {
        type: 'table',
        headers: ['Tab Button', 'Server Log Source'],
        rows: [
          ['**SYSLOG**', '`journalctl -n 150 --no-pager` (fallback `/var/log/syslog`, `/var/log/messages`)'],
          ['**NGINX**', '`/var/log/nginx/error.log` (fallback `journalctl -u nginx`)'],
          ['**AUTH**', '`/var/log/auth.log` / `/var/log/secure` (fallback `journalctl -u ssh -u sshd`)'],
          ['**MAIL**', '`/var/log/mail.log`'],
          ['**MYSQL**', '`/var/log/mysql/error.log` / `/var/log/mariadb/mariadb.log`'],
          ['**PANEL**', '`/var/log/kucit/system.log` and `/var/log/kucit/error.log`'],
        ],
      },
      { type: 'h2', id: 'os-updates', text: 'Checking OS package updates' },
      {
        type: 'p',
        text: 'Click the {icon:Download} **Updates** tab to run `apt list --upgradable` (Debian/Ubuntu) or `dnf check-update -q` (RHEL family). Up to `60` pending package updates are displayed.',
      },
      {
        type: 'p',
        text: 'To apply updates safely, open {icon:Terminal} **SSH Terminal** and run:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo apt-get update && sudo apt-get upgrade -y`,
      },
      {
        type: 'callout',
        variant: 'tip',
        title: 'Low-RAM tip during apt upgrade',
        text: 'Running `apt-get upgrade` in the **SSH Terminal** lets you watch prompts interactively (e.g. modified `/etc/ssh/sshd_config` keep-local-version dialogs) instead of risking a blind restart.',
      },
    ],
  },
  {
    slug: 'server-administration/ssh-terminal',
    section: 'Server Administration',
    title: 'Embedded SSH Terminal',
    description: 'Use the built-in xterm.js PTY shell over WebSocket, understand engine-installer mode, and reconnect cleanly.',
    blocks: [
      {
        type: 'p',
        text: 'Click {icon:Terminal} **SSH Terminal** in the sidebar to open a real interactive `xterm-256color` PTY shell inside your browser. It connects through `ws://127.0.0.1:47831/ws/terminal` using your existing `ssh2` session — no second login required.',
      },
      { type: 'h2', id: 'terminal-modes', text: 'Normal shell vs engine-installer mode' },
      {
        type: 'list',
        items: [
          '**`/terminal` (default `mode=shell`):** Opens a standard login shell inside the remote server.',
          '**`/terminal?mode=install-engine`:** Uploads the bundled `engine/kucit-engine-install.sh` to `/tmp/kucit-engine-install.sh`, runs `chmod +x`, and prints the exact command (`sudo bash /tmp/kucit-engine-install.sh`) inside the terminal.',
        ],
      },
      { type: 'h2', id: 'status-and-reconnect', text: 'Connection status & reconnecting' },
      {
        type: 'list',
        items: [
          'The status badge next to the button displays `connecting`, `connected`, `closed`, or `error`.',
          'If you exit the shell (`exit` or `Ctrl+D`) without losing SSH, click {icon:RotateCw} **Reconnect** to spawn a fresh PTY.',
          'If the underlying SSH tunnel itself dropped, KucitCP emits `SSH_DISCONNECTED`, shows a toast notification, and redirects immediately to `/login`.',
        ],
      },
    ],
  },
];
