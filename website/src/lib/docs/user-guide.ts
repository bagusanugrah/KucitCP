import { DocPage } from './types';

export const USER_GUIDE_PAGES: DocPage[] = [
  {
    slug: 'user-guide/ssh-login',
    section: 'User Guide',
    title: 'SSH Login & Saved Profiles',
    description: 'Connect to any remote Linux server using password or private key authentication and manage AES-256 encrypted local profiles.',
    blocks: [
      {
        type: 'p',
        text: 'Every session starts at `http://127.0.0.1:47831/login`. KucitCP opens a direct SSH tunnel from your computer to your server using `ssh2` — your credentials are never sent to any third-party cloud.',
      },
      { type: 'h2', id: 'connecting-password', text: 'Connecting with a password' },
      {
        type: 'ordered',
        items: [
          'Enter your server IP or hostname in the **Server Host / IP** field (e.g. `103.xx.xx.xx` or `vps.example.com`).',
          'Set **SSH Port** if your server uses a custom port (default is `22`).',
          'Enter your **SSH Username** (e.g. `root`, `ubuntu`, or `debian`).',
          'Make sure **Password** is selected under **Authentication Method**.',
          'Enter your **SSH Password**. Click the {icon:Eye} icon inside the input if you want to double-check what you typed.',
          'Optional: check **Save profile locally (AES-256)** and give it a readable label (e.g. `Production VPS`).',
          'Click **Connect to Server** {icon:ArrowRight}.',
        ],
      },
      { type: 'h2', id: 'connecting-key', text: 'Connecting with an SSH private key' },
      {
        type: 'ordered',
        items: [
          'Fill in **Server Host / IP**, **SSH Port**, and **SSH Username**.',
          'Switch **Authentication Method** to {icon:KeyRound} **SSH Key**.',
          {
            text: 'Provide your OpenSSH or PEM private key in one of two ways:',
            subitems: [
              'Click {icon:Upload} **Choose Key File** and pick your `.pem`, `.key`, or `id_ed25519` file.',
              'Or paste the full key block directly into the textarea (starting with `-----BEGIN OPENSSH PRIVATE KEY-----`).',
            ],
          },
          'If your key is encrypted, fill in **Key Passphrase (Optional)**. Leave it blank otherwise.',
          'Click **Connect to Server** {icon:ArrowRight}.',
        ],
      },
      { type: 'h2', id: 'non-root-sudo', text: 'Using a non-root user with sudo' },
      {
        type: 'p',
        text: 'As soon as you type any username other than `root`, KucitCP reveals the **Use sudo password** checkbox automatically.',
      },
      {
        type: 'list',
        items: [
          'If your user has passwordless sudo (`NOPASSWD: ALL`), leave the checkbox unchecked.',
          'If sudo asks for a password and it matches your SSH password, leave the sudo password field blank.',
          'If sudo uses a separate password, check the box and enter it. KucitCP passes it securely via `sudo -S` and uploads stdin payloads via a private `umask 077` temp file so secrets never leak to `ps` arguments.',
        ],
      },
      { type: 'h2', id: 'saved-profiles', text: 'Managing saved servers' },
      {
        type: 'p',
        text: 'Saved profiles appear under {icon:Bookmark} **Saved Servers (Encrypted Locally)** on the left side of the login screen.',
      },
      {
        type: 'list',
        items: [
          '**One-click connect:** Click any profile card to reconnect instantly without re-typing host, port, username, or key.',
          '**Delete profile:** Click the {icon:Trash2} icon on the right side of a saved profile card.',
          '**Storage location:** Encrypted with `AES-256-GCM` in `~/.kucitcp/profiles.enc` using a local key stored in `~/.kucitcp/secret` (`chmod 600`).',
        ],
      },
      { type: 'h2', id: 'troubleshooting-login', text: 'I am unable to connect over SSH' },
      {
        type: 'list',
        items: [
          '**Connection timed out:** Confirm your VPS is running, the **SSH Port** is correct (not blocked by your cloud provider security group or `ufw`), and you can reach it with `ssh -p <port> user@host`.',
          '**All configured authentication methods failed:** Either the username/password is wrong, or your server has `PasswordAuthentication no` in `/etc/ssh/sshd_config`. Switch to {icon:KeyRound} **SSH Key**.',
          '**Cannot parse privateKey:** Make sure you copied the **entire** private key (not the `.pub` file) and entered the right passphrase.',
        ],
      },
    ],
  },
  {
    slug: 'user-guide/dashboard',
    section: 'User Guide',
    title: 'Overview Dashboard',
    description: 'Monitor live CPU, RAM, disk, swap, resource counters, system services, and notifications from the Command Deck.',
    blocks: [
      {
        type: 'p',
        text: 'To open the dashboard at any time, click {icon:LayoutDashboard} **Overview** in the sidebar. The top header shows your server hostname, OS name, IP address, kernel version, and uptime.',
      },
      { type: 'h2', id: 'native-banner', text: 'Installing Kucit Engine from the banner' },
      {
        type: 'p',
        text: 'When you connect to a server that does not have `/usr/local/kucit/engine.conf` yet, a **Native Linux Mode Active** banner appears across the top of the Overview page. Click {icon:Download} **Prepare Engine Installer** to upload the bundled script to `/tmp/kucit-engine-install.sh` and jump straight into the embedded {icon:Terminal} **SSH Terminal** ready to run it.',
      },
      { type: 'h2', id: 'telemetry-gauges', text: 'Telemetry gauges & counters' },
      {
        type: 'list',
        items: [
          '**CPU Usage:** Shows percentage utilization, vCPU count, and 1/5/15-minute load averages. Turns red automatically above `85%`.',
          '**Memory (RAM):** Used MB vs total MB parsed directly from the server.',
          '**Disk (`/`):** Used GB vs total GB on the root mount.',
          '**Engine Status:** Displays `Kucit Engine 1.0.0` or `Linux SSH`, architecture (`x86_64` / `aarch64`), and Swap usage.',
          '**Resource Counters:** Eight clickable tiles (`Web Domains`, `DNS Zones`, `Mail Domains`, `Databases`, `Users`, `Cron Jobs`, `Backups`, `Firewall Rules`) that jump straight to each module.',
        ],
      },
      { type: 'h2', id: 'controlling-services', text: 'Controlling system services from Overview' },
      {
        type: 'p',
        text: 'The **System Services** card shows up to 12 detected daemons (such as `nginx`, `mariadb`, `php-fpm`, `bind9`, `ufw`, `fail2ban`, `cron`, `sshd`).',
      },
      {
        type: 'ordered',
        items: [
          'Click {icon:Square} to **stop** a running service.',
          'Click {icon:Play} to **start** a stopped service.',
          'Click {icon:RotateCw} to **restart** a service.',
          'Click **Manage All →** to open the full service list under {icon:Server} **Server & Config**.',
        ],
      },
      { type: 'h2', id: 'refresh-and-palette', text: 'Quick shortcuts' },
      {
        type: 'list',
        items: [
          'Click {icon:RefreshCw} **Refresh Data** to re-poll metrics, counters, services, and notifications without reloading the browser.',
          'Press `Ctrl+K` (or `⌘K` on macOS) from any page to open the {icon:Search} **Command Palette** and jump to any route, domain, database, or user.',
          'Click {icon:Sun} / {icon:Moon} in the top-right bar to switch between dark and light mode, or {icon:PanelLeftClose} to collapse the sidebar.',
          'Click {icon:LogOut} **Disconnect SSH** at the bottom of the sidebar to close the SSH tunnel cleanly and return to `/login`.',
        ],
      },
    ],
  },
  {
    slug: 'user-guide/web-domains',
    section: 'User Guide',
    title: 'Web Domains & SSL',
    description: 'Create Nginx virtual hosts, issue Let\'s Encrypt or custom SSL certificates, deploy Node.js/Python apps, and inspect domain logs.',
    blocks: [
      {
        type: 'p',
        text: 'To manage your websites and SSL certificates, navigate to {icon:Globe} **Web & SSL** in the sidebar. In **Native Linux Mode**, KucitCP scans `/etc/nginx/sites-enabled/*`, `/etc/nginx/conf.d/*.conf`, `/etc/apache2/sites-enabled/*.conf`, and `/etc/httpd/conf.d/*.conf`. With **Kucit Engine**, metadata is also tracked in `/usr/local/kucit/data/web.json`.',
      },
      { type: 'h2', id: 'adding-web-domain', text: 'Adding a web domain' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Plus} **Add Domain** button in the top right.',
          'Enter the bare domain name in **Domain Name** (e.g. `example.com`).',
          'Optionally select or type an **IP Address** (leave blank for automatic).',
          'Optionally add comma-separated **Aliases** (e.g. `www.example.com`).',
          {
            text: 'Toggle the automation checkboxes as needed (all unchecked by default):',
            subitems: [
              '**Auto-create DNS zone** — creates a real Bind9 zone using the `default` template in `dns.json` and `/etc/bind/zones/db.<domain>`. Skip if DNS is managed externally (e.g. Cloudflare).',
              '**Auto-create mail domain** — creates a mail domain metadata entry in `mail.json`.',
              "**Enable Let's Encrypt SSL** — runs `certbot --nginx -d <domain> --non-interactive --agree-tos --register-unsafely-without-email` immediately after creating the vhost (`120s` timeout). If Certbot fails (for example behind NAT or before DNS propagates), the domain remains saved and KucitCP shows an amber **warning toast** instead of an error.",
            ],
          },
          'Click **Save Domain**. KucitCP writes `/etc/nginx/sites-available/<domain>`, symlinks it into `sites-enabled/`, tests with `nginx -t`, and reloads Nginx.',
        ],
      },
      { type: 'h2', id: 'editing-web-domain', text: 'Editing a web domain' },
      {
        type: 'p',
        text: 'Editing requires **Kucit Engine**. When the modal opens, `<ConfigLoader>` fetches live settings before rendering the form; if fetching fails, the form stays hidden.',
      },
      {
        type: 'ordered',
        items: [
          'Locate the domain row in the table.',
          'Click the {icon:Edit3} icon on the right side of the row.',
          'Wait for the skeleton loader to finish populating the current configuration.',
          'Update any field below and click **Save Changes**.',
        ],
      },
      { type: 'h3', id: 'web-config-fields', text: 'Web domain configuration fields' },
      {
        type: 'table',
        headers: ['Field', 'What it does'],
        rows: [
          ['**IP Address**', 'Server IP stored with the domain metadata.'],
          ['**Aliases**', 'Extra `server_name` hostnames separated by commas (e.g. `www.example.com,app.example.com`).'],
          ['**Web Template**', 'Generates real Nginx directives: `default` (PHP-FPM + static cache), `no-php` (static only, blocks PHP execution), `wordpress` (pretty permalinks + blocks PHP inside `uploads/`/`files/`), `spa` (`try_files ... /index.html`), and `proxy`.'],
          ['**PHP Backend Template**', 'Auto-discovers installed `/etc/php/*` versions (e.g. `PHP-8.3`) and wires `fastcgi_pass unix:/run/php/php<ver>-fpm.sock;`.'],
          ['**Proxy Template**', 'Sets proxy mode (`default`, `caching`, `websocket`) for managed app runtimes.'],
          ['**Custom Document Root**', 'Defaults to `/var/www/<domain>`. Relative values starting with `/` (like `/public`) resolve to `/var/www/<domain>/public`.'],
          ['**Redirect URL / Code**', 'Injects `return 301 <url>;` or `return 302 <url>;` into the Nginx `server` block.'],
          ['**Force HTTPS / HSTS / HTTP/3**', '`SSL_FORCE` writes `return 301 https://$host$request_uri;` on port `80` while keeping `/.well-known/` reachable for Certbot. `SSL_HSTS` adds `Strict-Transport-Security: max-age=31536000; includeSubDomains`. `SSL_HTTP3` adds `http2` to `listen 443 ssl`.'],
          ['**FastCGI Cache / Duration**', 'Writes `/etc/nginx/conf.d/kucit_fastcgi_<domain>.conf` (`fastcgi_cache_path` under `/var/cache/nginx/micro/<domain>`) and adds `fastcgi_cache_valid 200 <duration>` (supports e.g. `30s`, `5m`, `1d`). Includes automatic WordPress admin/cookie bypass rules when using the `wordpress` template.'],
          ['**HTTP Basic Auth**', 'Generates a SHA-512 `.htpasswd` file via `openssl passwd -6` at `/usr/local/kucit/data/htpasswd/<domain>` and injects `auth_basic` into Nginx. Clear the username field to disable it.'],
        ],
      },
      { type: 'h2', id: 'deploying-app-runtime', text: 'Deploying a Node.js, Python, or custom app' },
      {
        type: 'p',
        text: 'KucitCP can register your app as a real `systemd` unit (`kucit-app-<domain>.service`) bound to an auto-assigned local port starting at `3100` and configure Nginx to reverse-proxy traffic with WebSocket upgrade headers.',
      },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Rocket} icon on the domain row (requires Kucit Engine).',
          'Pick a runtime card: **Node.js App**, **Python App**, or **Custom Command**.',
          'Set **App Folder (relative)** (defaults to `app`, meaning `/var/www/<domain>/app`).',
          {
            text: 'Enter **Start Command**:',
            subitems: [
              'For Node.js: optional (defaults to `npm start`). Your app must listen on `process.env.PORT`.',
              'For Python: required (e.g. `gunicorn -b 127.0.0.1:$PORT app:app`).',
              'For Custom: required (any binary or script listening on `$PORT`).',
            ],
          },
          'Optionally enter **Install / Build Command** (e.g. `npm install --production`). Timeout is `180` seconds.',
          'Click **Deploy `<runtime>`**.',
        ],
      },
      { type: 'h2', id: 'ssl-actions', text: 'Issuing SSL certificates' },
      {
        type: 'list',
        items: [
          "**Let's Encrypt (one click):** Click the {icon:ShieldCheck} icon on the domain row to run `certbot --nginx` automatically.",
          '**Custom SSL certificate:** Click the {icon:Lock} icon (Kucit Engine), paste your `.crt` certificate, `.key` private key, and optional CA bundle, then click **Install SSL**. Files are saved to `/usr/local/kucit/data/ssl/<domain>/` with `chmod 600` on `privkey.pem`.',
        ],
      },
      { type: 'h2', id: 'logs-suspend-delete', text: 'Viewing logs, suspending & deleting' },
      {
        type: 'list',
        items: [
          '**Logs:** Click the {icon:FileText} icon to view the last `120` lines of `/var/log/nginx/<domain>.access.log` or `.error.log`. Switch tabs between `ACCESS LOG` and `ERROR LOG`.',
          '**Suspend / Unsuspend:** Click {icon:PauseCircle} to unlink the domain from `/etc/nginx/sites-enabled/` and reload Nginx without deleting files. Click {icon:PlayCircle} to re-enable it.',
          '**Delete:** Click {icon:Trash2} and confirm **Delete Domain**. This removes `sites-enabled`/`sites-available` configs, `/etc/nginx/conf.d/kucit_fastcgi_<domain>.conf`, `/var/cache/nginx/micro/<domain>`, reloads Nginx, stops and removes any `kucit-app-<domain>.service` unit & `apps.json` entry, deletes `/usr/local/kucit/data/ssl/<domain>` and `htpasswd/<domain>`, and removes `web.json` metadata (`/var/www/<domain>` files are preserved for safety).',
        ],
      },
      { type: 'h2', id: 'unable-issue-ssl', text: "I am unable to issue Let's Encrypt SSL" },
      {
        type: 'p',
        text: 'Certbot verifies domain ownership over HTTP port `80`. Check these three items in order:',
      },
      {
        type: 'ordered',
        items: [
          'Verify your DNS `A` record points to your VPS public IP (`dig +short example.com`).',
          'Ensure ports `80` and `443` are allowed in {icon:Shield} **Firewall** and your cloud provider security group.',
          'If you use Cloudflare Proxy (orange cloud), temporarily switch to **DNS only** (gray cloud) or use a Custom SSL certificate instead.',
        ],
      },
    ],
  },
  {
    slug: 'user-guide/dns',
    section: 'User Guide',
    title: 'DNS Zones & Records',
    description: 'Create Bind9 DNS zones, manage A, AAAA, CNAME, MX, TXT, NS, SRV, CAA, and PTR records, and configure SOA, TTL, and DNSSEC.',
    blocks: [
      {
        type: 'p',
        text: 'To manage your DNS zones and records, navigate to {icon:Network} **DNS Zones** in the sidebar. Full zone CRUD requires **Kucit Engine** (`bind9` installed). KucitCP writes real zone files to `/etc/bind/zones/db.<domain>`, registers them in `/etc/bind/named.conf.local`, and runs `rndc reload` automatically.',
      },
      { type: 'h2', id: 'adding-dns-zone', text: 'Adding a DNS zone' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Plus} **Add Zone** button in the top right.',
          'Enter the domain name in the **Domain** field (e.g. `example.com`).',
          'Enter the target server IPv4 address in the **IP Address** field.',
          'Select a **Template** from the dropdown (`default`, `default-nomail`, `child-ns`, `gmail`, `office365`, or `zoho`). Each template seeds its full Bind9 record set automatically.',
          'Optionally enter comma-separated **Nameservers** (defaults to `ns1.<domain>,ns2.<domain>`).',
          'Click **Save Zone**. KucitCP automatically seeds `@` (`A`), `www` (`A`), and `NS` records with TTL `14400`.',
        ],
      },
      { type: 'h2', id: 'managing-dns-records', text: 'Adding and deleting DNS records' },
      {
        type: 'ordered',
        items: [
          'Locate the zone row and click the {icon:List} icon (**Manage Records**).',
          {
            text: 'Fill in the top inline form:',
            subitems: [
              '**Record:** `@` for the apex domain, or subdomain like `www`, `mail`, `api`, `_dmarc`.',
              '**Type:** `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `NS`, `SRV`, `CAA`, or `PTR`.',
              '**Value:** Target IP, hostname, or TXT string (e.g. `v=spf1 a mx ~all`).',
              '**Prio:** Priority (used for `MX` and `SRV` records, defaults to `10`).',
            ],
          },
          'Click {icon:Plus} **Add** to write the record and reload Bind9 (validated via `named-checkzone`; `CNAME` on `@` is rejected, trailing dots are added for `NS`/`CNAME`/`MX`/`PTR`/`SRV`, and `TXT` values are quoted automatically).',
          'Use {icon:Edit3} to edit a record inline, {icon:PauseCircle} / {icon:PlayCircle} to suspend/unsuspend a record (or an entire zone), or {icon:Trash2} to delete a record.',
        ],
      },
      { type: 'h2', id: 'editing-dns-zone', text: 'Editing a DNS zone' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Edit3} icon on the right side of the zone row.',
          'Wait for `<ConfigLoader>` to hydrate the current zone settings.',
          'Make your changes to **IP Address**, **Template**, **SOA**, **TTL**, or toggle **Enable DNSSEC**.',
          'Click **Save Changes**.',
        ],
      },
      { type: 'h3', id: 'dns-fields', text: 'DNS zone configuration fields' },
      {
        type: 'table',
        headers: ['Field', 'Description'],
        rows: [
          ['**IP Address**', 'Primary IPv4 stored on the zone record.'],
          ['**Template**', 'Dropdown (`GET /api/dns/templates`): `default` (standard web + mail + SRV), `default-nomail` (web only), `child-ns` (custom `ns1`/`ns2` glue `A` records + mail/SPF/DMARC), `gmail` (Google Workspace MX/SPF), `office365` (Microsoft 365 CNAME/SRV/SPF/DMARC), `zoho` (Zoho Mail MX/SPF). Switching to `child-ns` auto-creates missing `A` glue records without deleting existing records.'],
          ['**Expiration Date**', 'Zone expiration date (`YYYY-MM-DD`, defaults to `+1 year`).'],
          ['**SOA**', 'Primary nameserver placed in the `SOA` record line (defaults to `ns1.<domain>`).'],
          ['**TTL**', 'Default `$TTL` in seconds written at the top of `/etc/bind/zones/db.<domain>` (default `14400`).'],
          ['**DNSSEC**', 'Toggle stored in `dns.json` metadata. Bind9 key signing (`dnssec-signzone`) is configured manually on the server if required.'],
        ],
      },
      { type: 'h2', id: 'deleting-dns-zone', text: 'Deleting a DNS zone' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Trash2} icon on the right side of the zone row.',
          'Confirm by clicking **Delete Zone** in the warning dialog. KucitCP removes the zone from `dns.json`, deletes `/etc/bind/zones/db.<domain>`, removes the matching `zone "<domain>" { ... };` line from `/etc/bind/named.conf.local`, and reloads Bind9 (`rndc reload`).',
        ],
      },
      { type: 'h2', id: 'verifying-bind9', text: 'Verifying your zone file on the server' },
      {
        type: 'p',
        text: 'If DNS changes do not resolve externally, test the generated zone file in {icon:Terminal} **SSH Terminal**:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo named-checkzone example.com /etc/bind/zones/db.example.com
dig @127.0.0.1 example.com A +short`,
      },
      {
        type: 'code',
        output: true,
        code: `zone example.com/IN: loaded serial 2026123015
OK
103.xx.xx.xx`,
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Using external DNS (Cloudflare, Route53, etc.)?',
        text: 'You only need Bind9 zones if this VPS acts as your authoritative nameserver (glue records set at your registrar). If your domain uses Cloudflare DNS, manage records in Cloudflare directly and skip Bind9.',
      },
    ],
  },
  {
    slug: 'user-guide/mail-domains',
    section: 'User Guide',
    title: 'Mail Domains & Accounts',
    description: 'Track mail domain records, mailbox metadata, forwarding, and DKIM settings — and understand v1.0.0 scope clearly.',
    blocks: [
      {
        type: 'callout',
        variant: 'info',
        title: 'Postfix + Dovecot + OpenDKIM provisioning',
        text: 'When `postfix`, `dovecot-imapd`, `dovecot-pop3d`, `dovecot-lmtpd`, and `opendkim` are installed (included as an optional step in `kucit-engine-install.sh`), KucitCP provisions real virtual domains (`/etc/postfix/virtual_domains`), Maildir mailboxes (`/var/mail/vhosts/<domain>/<account>` owned by `vmail:5000`), aliases/forwarding (`/etc/postfix/virtual_aliases`), SHA-512-CRYPT Dovecot auth (`/etc/dovecot/users` — plaintext passwords are never stored), and 2048-bit OpenDKIM keys (`/etc/opendkim/keys/<domain>/`). If Postfix/Dovecot are not installed, KucitCP falls back cleanly to storing metadata in `/usr/local/kucit/data/mail.json`.',
      },
      {
        type: 'p',
        text: 'Open {icon:Mail} **Mail Server** from the sidebar (requires **Kucit Engine** to add domains).',
      },
      { type: 'h2', id: 'adding-mail-domain', text: 'Adding a mail domain' },
      {
        type: 'ordered',
        items: [
          'Click {icon:Plus} **Add Mail Domain**.',
          'Enter the domain name (e.g. `example.com`).',
          'Toggle **AntiSpam**, **AntiVirus**, and **DKIM** metadata flags as desired.',
          'Click **Save**.',
        ],
      },
      { type: 'h2', id: 'managing-mailboxes', text: 'Managing mailboxes' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Users} icon on the mail domain row to open **Accounts Email**.',
          'Enter the local part (e.g. `info` or `admin`), **Password**, **Quota** (`unlimited` or MB), and optional **Forward to** address.',
          'Click {icon:Plus} **Create Accounts**.',
          'To delete a mailbox entry, click the {icon:Trash2} icon on that row.',
        ],
      },
      { type: 'h2', id: 'dkim-and-editing', text: 'Viewing DKIM info & editing mail domain' },
      {
        type: 'list',
        items: [
          'Click the {icon:KeyRound} icon (**View DKIM DNS**) to inspect the real 2048-bit OpenDKIM TXT record from `/etc/opendkim/keys/<domain>/mail.txt` (shows a **Live OpenDKIM Key** badge when generated, or a SPF/DMARC template fallback if `opendkim-tools` is absent).',
          'Click the {icon:Edit3} icon (**Edit Domain**) to adjust **AntiSpam**, **AntiVirus**, **DKIM**, **Reject Spam**, **Catch-all Email**, or **Rate Limit (/hour)**.',
          'Click {icon:PauseCircle} / {icon:PlayCircle} to suspend or re-enable a mail domain in Postfix, or click {icon:List} **Queue** in the top bar to inspect `mailq`.',
          'Click the {icon:Trash2} icon and confirm **Delete Mail Domain** to remove the entry, Maildir folders (`/var/mail/vhosts/<domain>`), and OpenDKIM keys.',
        ],
      },
      { type: 'h2', id: 'check-port-25', text: 'Checking if your VPS allows outbound port 25' },
      {
        type: 'p',
        text: 'Many cloud providers block outbound SMTP port `25` by default to prevent spam. Before deploying Postfix or a mail relay on your VPS, test connectivity in {icon:Terminal} **SSH Terminal**:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `nc -zv -w 5 ASPMX.L.GOOGLE.COM 25`,
      },
      {
        type: 'code',
        output: true,
        code: `Connection to ASPMX.L.GOOGLE.COM (142.250.10.27) 25 port [tcp/smtp] succeeded!`,
      },
      {
        type: 'p',
        text: 'If the connection times out, either ask your VPS provider to unblock port `25` or send transactional email via an external SMTP relay over ports `587` (`STARTTLS`) or `465` (`SMTPS`) such as Amazon SES, Resend, Postmark, or SMTP2GO.',
      },
    ],
  },
  {
    slug: 'user-guide/databases',
    section: 'User Guide',
    title: 'Databases (MariaDB / MySQL & PostgreSQL)',
    description: 'Create, inspect, rotate passwords for, and delete real MariaDB/MySQL and PostgreSQL databases securely over SSH stdin.',
    blocks: [
      {
        type: 'p',
        text: 'Navigate to {icon:Database} **Databases** in the sidebar. KucitCP executes SQL statements directly over SSH `stdin` (never passing passwords on the shell command line where `ps aux` could reveal them).',
      },
      { type: 'h2', id: 'creating-database', text: 'Creating a database' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Plus} **Create Database** button in the top right.',
          'Enter **Database Name** (e.g. `myapp`) and **Database User** (e.g. `myapp_user`).',
          'Set a strong **Password**.',
          'Pick **Type** (`mysql` for MySQL/MariaDB or `pgsql` for PostgreSQL) and **Host** (`localhost`).',
          'Click **Create Database**. KucitCP creates both the database (`utf8mb4` for MariaDB/MySQL) and the user, then grants full privileges on that database.',
        ],
      },
      { type: 'h2', id: 'editing-database', text: 'Updating a database user or password' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Edit3} icon on the database row (requires **Kucit Engine**).',
          'Wait for `<ConfigLoader>` to fetch current metadata.',
          'Update **DB User**, enter a **New Password (optional)** (leave blank to keep the existing one), or update **Owner**.',
          'Click **Save**.',
        ],
      },
      { type: 'h2', id: 'deleting-database', text: 'Deleting a database' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Trash2} icon on the database row.',
          'Confirm by clicking **Delete Permanently**.',
        ],
      },
      {
        type: 'callout',
        variant: 'danger',
        title: 'Permanent action',
        text: 'Deleting a database runs `DROP DATABASE` immediately and removes all tables and data. If the associated DB user/role is not shared by another database in `db.json` (and is not `root`/`postgres`), it is also dropped automatically. Export a dump first with `mysqldump` or `pg_dump` in the **SSH Terminal** if you need a rollback copy.',
      },
      { type: 'h2', id: 'cli-export-import', text: 'Quick CLI export & import examples' },
      {
        type: 'code',
        language: 'bash',
        code: `# Export MariaDB / MySQL database
sudo mysqldump myapp > /tmp/myapp.sql

# Import dump back into MariaDB / MySQL
sudo mysql myapp < /tmp/myapp.sql

# Export PostgreSQL database
sudo -u postgres pg_dump myapp > /tmp/myapp.sql`,
      },
      { type: 'h2', id: 'troubleshooting-db', text: 'I cannot connect remotely to my database' },
      {
        type: 'p',
        text: 'By default, MariaDB and PostgreSQL bind strictly to `127.0.0.1` for security. Use an **SSH tunnel** from your laptop instead of exposing port `3306` or `5432` to the public internet:',
      },
      {
        type: 'code',
        language: 'bash',
        code: `ssh -N -L 3307:127.0.0.1:3306 root@your-vps-ip -p 22`,
      },
      {
        type: 'p',
        text: 'Then point TablePlus, DBeaver, or DataGrip at `127.0.0.1:3307`.',
      },
    ],
  },
  {
    slug: 'user-guide/users-packages',
    section: 'User Guide',
    title: 'Users, Packages & SSH Keys',
    description: 'Manage real Linux system accounts, authorized SSH keys, resource packages, API access keys, and audit logs.',
    blocks: [
      {
        type: 'p',
        text: 'Navigate to {icon:Users} **Users & Packages** in the sidebar. User accounts and SSH `authorized_keys` map directly to real Linux users via `useradd`, `usermod`, `userdel`, and `chpasswd`.',
      },
      { type: 'h2', id: 'adding-user', text: 'Adding a Linux user' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:Plus} **Add User** button in the top right.',
          'Fill in **Username** and **Password**.',
          'Optionally enter **Email** and **Full Name**.',
          'Choose a **Package** (default: `default`) and an **SSH Shell** (`nologin` for SFTP/locked users, or `bash` for shell access).',
          'Click **Create User**.',
        ],
      },
      { type: 'h2', id: 'managing-user-actions', text: 'Row actions explained' },
      {
        type: 'table',
        headers: ['Button', 'Action'],
        rows: [
          ['**Username text**', 'Sets that user as the active **Scope** dropdown value in the top header bar (used as owner metadata, quota target, and audit log scope; KucitCP authenticates via your local SSH admin connection).'],
          ['{icon:Edit3}', 'Opens **Edit User** (`<ConfigLoader>`) to change password, name, email, package, role (`user`/`admin`), or SSH shell.'],
          ['{icon:KeyRound}', 'Opens **SSH Keys** to append or delete public keys in `~/.ssh/authorized_keys`.'],
          ['{icon:Shield}', 'Opens **API Access Keys** (Kucit Engine — secrets are hashed with `scrypt` in `access-keys.json` and verified via `X-Kucit-Access-Key` / `X-Kucit-Secret-Key` or Basic auth alongside an active `X-Kucit-Token`, with `read-only` permission enforcement and `LAST_USED` tracking).'],
          ['{icon:FileText}', 'Opens **Audit Log** showing up to `300` entries from `/usr/local/kucit/data/logs.json` (mirrored to `/var/log/kucit/system.log`).'],
          ['{icon:PauseCircle} / {icon:PlayCircle}', 'Locks or unlocks the Linux account (`usermod -L` / `usermod -U`) and updates `SUSPENDED` in `users.json` (Kucit Engine).'],
          ['{icon:Trash2}', 'Runs `userdel -r <username>` (removes home directory & mail spool!) and cleans up that user\'s entries in `users.json` and `access-keys.json`. Deleting `root` is blocked.'],
        ],
      },
      { type: 'h2', id: 'managing-ssh-keys', text: 'Adding a user SSH public key' },
      {
        type: 'ordered',
        items: [
          'Click the {icon:KeyRound} icon on the user row.',
          'Paste a single-line public key starting with `ssh-ed25519` or `ssh-rsa` into the input box.',
          'Click **Add**. KucitCP creates `~/.ssh` (`chmod 700`) and appends the key to `authorized_keys` (`chmod 600`).',
          'To revoke access, click the {icon:Trash2} icon next to that key.',
        ],
      },
      { type: 'h2', id: 'packages-scope', text: 'Resource packages, live usage & API keys' },
      {
        type: 'callout',
        variant: 'info',
        title: 'Packages & quota enforcement',
        text: 'Switch to the {icon:Package} **Package** tab to define reusable resource limits (`WEB_DOMAINS`, `DNS_DOMAINS`, `MAIL_DOMAINS`, `DATABASES`, `CRON_JOBS`, `BACKUPS`, `DISK_QUOTA`, `BANDWIDTH`). Numeric limits for `WEB_DOMAINS`, `DNS_DOMAINS`, `MAIL_DOMAINS`, `DATABASES`, `CRON_JOBS`, and `BACKUPS` are enforced automatically on creation (`unlimited` disables the cap). The **Users** table shows live owned resource counts and disk usage (`du -sm`), and KucitCP automatically applies kernel `setquota` for `DISK_QUOTA` when `setquota` and `usrquota` are enabled on `/` (falling back safely on container filesystems without `usrquota`).',
      },
    ],
  },
  {
    slug: 'user-guide/cron-files',
    section: 'User Guide',
    title: 'Cron Jobs & SFTP File Manager',
    description: 'Schedule real crontab jobs with quick presets and browse, edit, upload, or download server files safely via SFTP.',
    blocks: [
      { type: 'h2', id: 'cron-jobs', text: 'Cron Jobs' },
      {
        type: 'p',
        text: 'Navigate to {icon:Clock} **Cron Jobs** to manage live `crontab` entries for the **logged-in SSH user** (`crontab -l` / `crontab -`) without manually running `crontab -e`.',
      },
      { type: 'h3', id: 'adding-cron', text: 'Adding a cron job' },
      {
        type: 'ordered',
        items: [
          'Click {icon:Plus} **Add Cron**.',
          'Optional: click a quick preset button (**Every Minute**, **Every 5 Minutes**, **Hourly**, **Daily (00:00)**, or **Weekly**) to auto-fill the 5 schedule fields.',
          'Or enter **Min**, **Hour**, **Day**, **Mon**, and **Dow** manually.',
          'Enter the full **Command** (always use absolute paths — e.g. `/usr/bin/php /var/www/example.com/artisan schedule:run`).',
          'Click **Save Cron**.',
        ],
      },
      {
        type: 'p',
        text: 'Use {icon:Edit3} to modify an existing schedule/command (`<ConfigLoader>` hydrated) or {icon:Trash2} to delete it from `crontab`.',
      },
      { type: 'h2', id: 'sftp-file-manager', text: 'SFTP File Manager' },
      {
        type: 'p',
        text: 'Navigate to {icon:FolderOpen} **File Manager** to browse your remote filesystem directly over the active SSH/SFTP channel. No FTP daemon (`vsftpd` / `proftpd`) is required.',
      },
      { type: 'h3', id: 'file-manager-toolbar', text: 'Toolbar & navigation icons' },
      {
        type: 'table',
        headers: ['Control', 'What it does'],
        rows: [
          ['{icon:Home}', 'Jumps back to the SSH user home directory (e.g. `/root` or `/home/ubuntu`).'],
          ['{icon:ArrowUp}', 'Moves up one parent directory.'],
          ['**Path bar + Open**', 'Type any absolute path (e.g. `/etc/nginx/sites-available`) and press Enter or click **Open**.'],
          ['{icon:FolderPlus} **New Folder**', 'Creates a subdirectory inside the current working path.'],
          ['{icon:Upload} **Upload**', 'Uploads a file directly to the current directory (limit: **`50 MB`** per upload).'],
          ['{icon:Edit3}', 'Opens text files in the inline editor (hydrated by `<ConfigLoader>`, limit: **`2 MB`**). Click {icon:Save} **Save File** to write back via SFTP.'],
          ['{icon:Download}', 'Streams the file directly to your browser as a download.'],
          ['{icon:Trash2}', 'Deletes a file or folder after confirmation.'],
        ],
      },
      { type: 'h2', id: 'file-manager-errors', text: 'Common File Manager errors' },
      {
        type: 'h3',
        id: 'binary-file-error',
        text: '“Binary files cannot be edited as text”',
      },
      {
        type: 'p',
        text: 'KucitCP checks for null bytes (`\\x00`) before opening a file in the inline editor. Archives (`.tar.gz`, `.zip`), images, PDFs, and compiled binaries must be downloaded with {icon:Download} instead of edited.',
      },
      {
        type: 'h3',
        id: 'sftp-subsystem-error',
        text: 'File Manager fails to open directories (missing SFTP subsystem)',
      },
      {
        type: 'p',
        text: 'If your `/etc/ssh/sshd_config` removed or broke the SFTP subsystem line, add `Subsystem sftp internal-sftp` to `/etc/ssh/sshd_config` and reload SSH:',
      },
      {
        type: 'code',
        language: 'ssh',
        code: `# Verify /etc/ssh/sshd_config contains:
Subsystem sftp internal-sftp`,
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo sshd -t && sudo systemctl reload ssh`,
      },
      {
        type: 'h3',
        id: 'file-too-large',
        text: '“File is too large for the inline editor (max 2MB)”',
      },
      {
        type: 'p',
        text: 'Large log files or SQL dumps cannot be edited in the browser textarea to protect browser memory. Download them with {icon:Download} or inspect the tail via {icon:Terminal} **SSH Terminal** (`tail -n 200 /path/to/file`).',
      },
    ],
  },
];
