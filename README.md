<div align="center">
  <img src="assets/kucitcp-logo-1024.png" alt="KucitCP Logo" width="112" height="112" />
  <h1>KucitCP</h1>
  <p><strong>Local-first SSH server control panel built with Node.js, React, and Tailwind CSS.</strong></p>
  <p>Deploy, configure, and manage remote Linux servers from a modern local web UI — without installing heavy control panels on your VPS or touching the terminal.</p>

  <p>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=nodedotjs&logoColor=white" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000" alt="React 19" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/Platform-Linux%20%7C%20Windows%20%7C%20macOS-f97316" alt="Cross-platform" />
    <img src="https://img.shields.io/badge/License-GPL--3.0-blue" alt="GPL-3.0 License" />
  </p>

  <br />

  <p>
    <a href="https://anugrah-dev.web.id/support" target="_blank" rel="noopener noreferrer">
      <img src="https://anugrah-dev.web.id/f/514e60be" alt="Support Me" width="210" />
    </a>
  </p>
</div>

---

## What is KucitCP?

**KucitCP** is a local-first web control panel that runs directly on **your own computer** (just like an always-on local daemon) and connects to any remote Linux server over **SSH**.

Instead of exposing a web panel port on your production VPS, KucitCP stays bound locally to `http://127.0.0.1:47831` and manages your servers securely over your SSH session — supporting both **password** and **private key** authentication (with optional passphrase and sudo password support).

Named in memory of **Kucit** 🐈 (my cat who went missing and never came back).

---

## Key Features

### SSH Connection & Reliability
- **Dual SSH Authentication** — Log in with **Password** or **OpenSSH/PEM Private Key** (paste or upload key file, optional passphrase).
- **Encrypted Saved Profiles** — Save frequently used servers locally with **AES-256-GCM** encryption (`~/.kucitcp/profiles.enc` with a random machine-local key).
- **Standby Session & Smart Disconnect Guard** — SSH keepalive (every 10s) and background heartbeat (every 30s) keep your session alive while connected, with no forced idle logout. If the SSH connection actually drops, KucitCP immediately redirects you back to the login screen so you never operate on a stale dashboard.
- **Background Saves (No Page Reload)** — Every create, edit, suspend, delete, and restart runs asynchronously with floating toast feedback (`Saving...` → `Success` / `Error`).
- **Safe Config Form Hydration** — Every edit form loads existing server configuration with a skeleton loader before rendering. If fetching fails, **the form is never rendered** so you cannot accidentally overwrite live config with empty fields.

### Full Server Management Suite
- **Telemetry Dashboard** — Live CPU, RAM, Swap, Disk, Load Average, Uptime, kernel info, resource counters, and quick service controls.
- **Web Domains & SSL** — Manage domains, aliases, real Nginx templates (`default` PHP-FPM, `no-php`, `wordpress` with uploads PHP block + cache bypass, `spa`, `proxy`), detected PHP-FPM sockets, custom docroots, redirects, Force HTTPS (`301` keeping `/.well-known/`), HSTS, FastCGI micro-cache (`kucit_fastcgi_<domain>.conf`), SHA-512 `.htpasswd` HTTP Basic Auth, chrooted `vsftpd` FTP accounts (optional, password piped via `stdin`), auto-create DNS/Mail checkboxes, Let's Encrypt & custom SSL certificates, access/error logs, **Node.js / Python / Custom** `systemd` app runtimes, and full orphan cleanup on delete.
- **DNS Zones & Records** — Manage Bind9 zones with all 6 templates (`default`, `default-nomail`, `child-ns` with auto `A` glue records, `gmail`, `office365`, `zoho`), expiration date, SOA/TTL settings, `named-checkzone` validation, `named.conf.local` cleanup on delete, zone/record suspend & unsuspend, and inline editing for `A` / `AAAA` / `CNAME` / `MX` / `TXT` / `NS` / `SRV` / `CAA` / `PTR` records.
- **Mail Server & Accounts** — Live **Postfix + Dovecot + OpenDKIM** virtual Maildir stack (`/var/mail/vhosts/`, SHA-512-CRYPT `/etc/dovecot/users`, 2048-bit OpenDKIM keys, `mailq` viewer, suspend/unsuspend, aliases, forwarding, catch-all, rate limits), with graceful `mail.json` fallback when mail packages are absent.
- **Databases** — Create, update, and delete **MariaDB/MySQL** and **PostgreSQL** databases securely over SSH `stdin`, with automatic exclusive DB user cleanup on delete.
- **Users, Packages & Keys** — Manage real Linux user accounts (`usermod -L/-U`, `userdel -r`), live resource & disk usage (`du -sm`), enforced package quotas (`WEB_DOMAINS`, `DNS_DOMAINS`, `MAIL_DOMAINS`, `DATABASES`, `CRON_JOBS`, `BACKUPS`) + kernel `setquota` when `usrquota` is enabled, SSH `authorized_keys`, `scrypt`-hashed API access keys (`X-Kucit-Access-Key` / `X-Kucit-Secret-Key` or Basic auth, `read-only` enforcement, `LAST_USED`), and audit logs (`/usr/local/kucit/data/logs.json`).
- **Cron Jobs** — Full live `crontab` CRUD with one-click schedule presets (every minute, 5 min, hourly, daily, weekly).
- **Backups & Selective Restore** — Live SQL dumps (`mysqldump`/`mariadb-dump`, `pg_dumpall`), `crontab -l`, real `--exclude=` filtering from `exclusions.json`, selective per-component restore (`web`, `dns`, `mail`, `db`, `cron`, `udir`), direct browser download, **offsite sync via Rclone or SFTP/SCP**, and delete.
- **Firewall & Brute-Force Protection** — Real source IP/CIDR and comment support across `ufw`, `firewalld` (rich rules), and writable `iptables`; active SSH port `DROP` lockout guard; and Fail2ban IP bans/unbans.
- **SFTP File Manager** — Browse directories, create folders, upload/download files, delete items, and edit text/config files directly inline.
- **Server, Services & Config Editor** — Start/stop/restart daemons, manage network IPs, edit global server settings, edit raw configs (Nginx, Apache, PHP-FPM, MySQL/MariaDB, PostgreSQL, Bind9, Dovecot, OpenSSH) with automatic `.kucitbak` backup before writing, inspect system logs, and check package updates.
- **Live SSH Terminal** — Built-in `xterm.js` WebSocket PTY terminal right inside KucitCP.
- **Command Palette (`Ctrl+K` / `⌘K`)** — Instant navigation and remote resource search.
- **Dual-Mode Engine** — Automatically detects whether the remote server has **Kucit Engine** (full hosting stack: Web, DNS, Mail, Multi-User, Packages, Backups, API) or runs as a **Native Linux** server (systemd, Nginx, MySQL/PgSQL, Cron, UFW/firewalld/iptables, SFTP, Config Editor, Logs, Terminal) with an optional engine installer shortcut.
- **Creative Dark & Light UI** — *Warm Obsidian & Solar Copper* aesthetic with a clean ivory light mode toggle.

---

## Compatibility

### Local Machine (where KucitCP runs)
| OS | Installer | Auto-Start Mechanism |
| --- | --- | --- |
| **Linux** (Ubuntu, Debian, Fedora, Arch, openSUSE, Alpine, etc.) | `bash install.sh` | `systemd --user` + `enable-linger` (fallback: `nohup` + `@reboot` cron) |
| **macOS** | `bash install.sh` | Background daemon + `@reboot` cron |
| **Windows 10 / 11** | `install.bat` or `install.ps1` | Hidden VBScript launcher in Startup folder + Desktop & Start Menu shortcuts |

**Requirements:**
- **Node.js `>= 18`** (automatically installed as Node.js 22 LTS by both `install.sh` and `install.ps1` if missing or outdated).
- A modern browser (Chrome, Firefox, Edge, Safari, Brave).

### Remote Target Servers (managed over SSH)
- **Kucit Engine Mode:** Debian 12/13, Ubuntu 22.04 / 24.04 / 26.04 LTS.
- **Native Linux Mode:** Any modern Linux server with SSH access (`Ubuntu`, `Debian`, `Fedora`, `RHEL`, `CentOS`, `Rocky`, `Alma`, `Arch`, `openSUSE`, etc.).
- Works with `root` or non-root SSH users (with `sudo` password or `NOPASSWD` sudo).

---

## Installation

Once installed, KucitCP runs persistently in the background at **`http://127.0.0.1:47831`** — you never need to manually restart the server again.

### 1. Linux / macOS (One-Command Zero-Config)

```bash
git clone https://github.com/bagusanugrah/KucitCP.git
cd KucitCP
bash install.sh
```

Custom port or bind address:

```bash
bash install.sh --port 47831 --host 127.0.0.1
```

What `install.sh` does automatically:
- Installs `curl` & `ca-certificates` if missing
- Installs **Node.js 22 LTS** via `nvm` (user-space, no root needed) or system package manager if missing / `< v18`
- Installs backend & frontend dependencies and builds the React UI
- Adds the `kucitcp` CLI to `~/.local/bin` (and updates `~/.bashrc` / `~/.zshrc` `PATH`)
- Adds a desktop app launcher shortcut with the Kucit icon (on GUI Linux)
- Registers an always-on background service and automatically opens your browser

### 2. Windows (Double-Click or PowerShell)

1. Clone or download this repository.
2. Double-click **`install.bat`**, **or** run in PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```

What `install.ps1` does automatically:
- Installs **Node.js 22 LTS** via `winget` (with automatic official `.msi` fallback) if missing / `< v18`
- Installs dependencies and builds the React UI
- Creates a hidden background launcher (no persistent CMD window)
- Adds auto-start on Windows login (Startup folder — no admin required)
- Creates **Desktop** & **Start Menu** shortcuts with the Kucit icon
- Adds `kucitcp` CLI to your User `PATH` and automatically opens your browser

### 3. CLI Control Commands

| Command | Action |
| --- | --- |
| `kucitcp open` | Open KucitCP in your default browser |
| `kucitcp status` | Check service health & status |
| `kucitcp restart` | Restart the background service |
| `kucitcp stop` | Stop the background service |
| `kucitcp start` | Start the background service |
| `kucitcp logs` | Tail live server logs |
| `kucitcp url` | Print the configured URL |
| `kucitcp uninstall` | Stop service and remove shortcuts/CLI (keeps source & `~/.kucitcp/` safe) |
| `kucitcp uninstall --purge` | Full clean local uninstall including `~/.kucitcp/` (`profiles.enc`, `secret`, logs) |

### 4. Manual Development Setup

```bash
npm run install:all

# Terminal 1 — Backend API + WebSocket server (port 47831)
npm run dev:server

# Terminal 2 — Vite frontend dev server (port 5173, proxies /api & /ws)
npm run dev:client
```

Production build:

```bash
npm run build
npm start
```

### 5. Setting Up Kucit Engine on a Fresh VPS (Optional)

When connecting to a fresh Linux server, KucitCP automatically runs in **Native Linux Mode**. To install the full **Kucit Engine** stack (`/usr/local/kucit`) on that VPS:

1. Click **"Prepare Engine Installer"** on the Overview dashboard.
2. KucitCP uploads `engine/kucit-engine-install.sh` to `/tmp/kucit-engine-install.sh` on your **remote VPS** and opens the built-in SSH Terminal.
3. Run this command **inside the VPS SSH Terminal (NOT on your local computer)**:
   ```bash
   sudo bash /tmp/kucit-engine-install.sh
   ```
4. Once finished, refresh or reconnect — KucitCP switches from **Native Linux** to **Kucit Engine**.

> **Note:** `kucit-engine-install.sh` is idempotent (safe to re-run if interrupted) and pre-allows your active SSH port (from `/etc/ssh/sshd_config` and `/etc/ssh/sshd_config.d/*.conf`), `80/tcp`, `443/tcp`, and mail ports in UFW — without forcing `ufw enable` automatically so you never get locked out. Verify with `sudo ufw show added`, then run `sudo ufw enable` when ready.
>
> **v1.0.0 Scope:** Web/Nginx/SSL/Certbot/FastCGI/HTTP Auth/`vsftpd` FTP, Node/Python/Custom `systemd` apps, Bind9 DNS (6 templates + `named-checkzone`), Postfix/Dovecot/OpenDKIM virtual mail (optional, graceful `mail.json` fallback), MySQL/MariaDB & PostgreSQL, Linux users & SSH keys, live usage counts & enforced package quotas (plus kernel `setquota` when `usrquota` is mounted), `scrypt`-hashed API access keys (with `read-only` enforcement & `LAST_USED` tracking), Cron, selective Backups (SQL/crontab dumps + exclusions + download + Rclone/SFTP offsite sync), Firewall (`ufw`/`firewalld`/`iptables`) & Fail2ban, SFTP File Manager, Raw Config Editor, Logs, Updates, and SSH Terminal execute directly on the VPS OS. Future enhancements include kernel bandwidth shaping, multi-server quick switching, and live WebSocket log tailing.

### 6. Uninstalling Cleanly

**Local machine (your laptop/desktop):**

```bash
# Linux / macOS (standalone script)
bash uninstall.sh          # keeps ~/.kucitcp/ saved SSH profiles
bash uninstall.sh --purge  # deletes ~/.kucitcp/ too

# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File .\uninstall.ps1
powershell -ExecutionPolicy Bypass -File .\uninstall.ps1 -Purge
```

**Remote VPS (surgical — preserves Docker, `/var/www/*`, databases & OS packages):**

Open `/terminal?mode=uninstall-engine` in KucitCP (or copy `engine/kucit-engine-uninstall.sh` onto the VPS) and run:

```bash
sudo bash /tmp/kucit-engine-uninstall.sh
# Optional flags: --yes --purge-backups --purge-mail
```

---

## Security Notes

- KucitCP binds strictly to **`127.0.0.1`** by default so it is only reachable from your own machine.
- Saved SSH profiles are encrypted at rest with **AES-256-GCM** using a randomly generated key stored at `~/.kucitcp/secret` (`chmod 600`). Secrets are never returned to the browser.
- Every remote shell argument is strictly escaped using POSIX single-quote escaping (`shellQuote`).
- In-memory session tokens are randomly generated (32 bytes) and destroyed on logout or SSH disconnect.
- Raw service config edits automatically save a `.kucitbak` backup before overwriting.

---

## Project Structure

```text
kucit-cp/
├── assets/               # Brand SVG & 1024×1024 PNG logos
├── client/               # React 19 + Vite + Tailwind CSS v4 frontend
│   ├── public/           # Favicons & touch icons
│   └── src/
│       ├── components/   # Layout, ConfigLoader, DataTable, Modal, CommandPalette, KucitLogo
│       ├── context/      # AuthContext, ToastContext, ThemeContext
│       ├── lib/          # API client with auto-disconnect redirect
│       └── pages/        # Login, Dashboard, Web, DNS, Mail, DB, Users, Cron, Backups, Firewall, Files, Server, Terminal
├── engine/               # Pure native Linux VPS engine scripts
│   ├── kucit-engine-install.sh
│   └── kucit-engine-uninstall.sh # Surgical VPS uninstaller (preserves Docker & user data)
├── server/               # Node.js + Express 5 + WebSocket + ssh2 backend
│   └── src/
│       ├── adapters/     # Capability detection, JSON store, quota enforcement
│       ├── middleware/   # Session auth & disconnect error mapping
│       ├── routes/       # REST API endpoints for every module
│       ├── ssh/          # SSH2 session pool, keepalive, sudo+stdin handler, shell escaping
│       ├── store/        # AES-256-GCM encrypted local profile store
│       └── ws/           # Interactive SSH PTY WebSocket bridge & script uploaders
├── website/              # Official Next.js 15 docs & landing site (Vercel-ready)
├── install.sh            # Linux / macOS zero-config persistent installer
├── uninstall.sh          # Linux / macOS standalone uninstaller (supports --purge)
├── install.ps1           # Windows zero-config persistent installer
├── install.bat           # Windows double-click wrapper
└── uninstall.ps1         # Windows uninstaller (supports -Purge)
```

---

## Contributing

Contributions, bug reports, and feature ideas are warmly welcome!

### How to Contribute

1. **Fork the repository** on GitHub and clone your fork locally:
   ```bash
   git clone https://github.com/<your-username>/KucitCP.git
   cd KucitCP
   ```

2. **Create a feature or fix branch** from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   # or: git checkout -b fix/your-bug-fix
   ```

3. **Run KucitCP in dev mode** and test your changes:
   ```bash
   npm run install:all
   npm run dev:server   # terminal 1
   npm run dev:client   # terminal 2
   ```

4. **Follow project conventions:**
   - **Never reload the page** on save/update/delete — use `toast.runTask(...)` for asynchronous background feedback.
   - **Wrap every edit/config form in `<ConfigLoader>`** so forms never render empty on load failure and always redirect to `/login` on SSH disconnect.
   - **Always escape remote shell inputs** using `shellQuote(...)` from `server/src/ssh/pool.js`.
   - **Check non-zero exit codes** in Native Linux mode using `mustExec(...)` instead of ignoring failures.
   - **Keep changes scoped & clean** — avoid committing `node_modules/`, `client/dist/`, logs, or personal SSH credentials.

5. **Verify before opening a PR:**
   ```bash
   bash -n install.sh uninstall.sh engine/kucit-engine-install.sh engine/kucit-engine-uninstall.sh
   for f in server/src/*.js server/src/*/*.js; do node --check "$f" || exit 1; done
   npm run build
   npm --prefix website run build
   ```

6. **Commit & push**, then open a **Pull Request** describing:
   - What changed and why
   - How you tested it (e.g., Native Linux vs full engine mode, Linux vs Windows)
   - Screenshots if you updated the UI

### Reporting Issues
When opening an issue, please include:
- Your local OS & Node.js version (`node -v`)
- Target remote server OS
- Steps to reproduce and any relevant error output from `kucitcp logs` *(never paste passwords, SSH keys, or server secrets!)*

---

## License

Licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for full details.
