import { DocPage } from './types';

export const INTRO_PAGES: DocPage[] = [
  {
    slug: 'introduction',
    section: 'Introduction',
    title: 'Welcome to KucitCP',
    description:
      'Local-first SSH server control panel built with Node.js, React 19, Tailwind CSS v4, and native Kucit Engine.',
    blocks: [
      {
        type: 'p',
        text: 'KucitCP runs on your own desktop (Linux, macOS, or Windows) at `http://127.0.0.1:47831` and manages remote Linux servers over encrypted SSH. Instead of installing a heavy web panel that sits on a public VPS port eating RAM around the clock, KucitCP leaves zero web-panel footprint on your server.',
      },
      {
        type: 'callout',
        variant: 'info',
        title: 'Two operating modes, one interface',
        text: 'Connect to any plain Linux VPS and **Native Linux Mode** works right away for telemetry, `systemd` services, Nginx vhosts, databases, cron, firewall, SFTP files, logs, and SSH terminal. Run the bundled `kucit-engine-install.sh` script to activate **Kucit Engine** under `/usr/local/kucit` and unlock full metadata tracking, DNS zone management, app runtime deploys, and custom SSL forms.',
      },
      { type: 'h2', id: 'why-local-first', text: 'Why local-first?' },
      {
        type: 'list',
        items: [
          '**Zero exposed admin port:** KucitCP binds strictly to `127.0.0.1` (loopback). Nobody on the public internet can scan or brute-force your panel login screen.',
          '**Dual SSH authentication:** Log in with a password or an OpenSSH/PEM private key (`id_ed25519`, `.pem`, `.key`) with optional passphrase and non-root `sudo` password.',
          '**Zero page reloads:** Every create, edit, suspend, delete, and restart runs asynchronously in the background with floating toast progress and final success/error feedback.',
          '**Strict `<ConfigLoader>` hydration:** Edit forms display a skeleton loader while reading live config from the server. If loading fails, the form stays hidden with a **Retry** button so you never accidentally overwrite existing config with blank values.',
          '**Standby SSH sessions:** `ssh2` sends keepalive packets every `10` seconds (`countMax: 3`). You stay logged in while idle; redirect to `/login` happens strictly when the server actually drops the SSH connection.',
          '**Pure native Linux tooling:** Talks directly to `nginx`, `certbot`, `mariadb`/`mysql`, `postgresql`, `bind9`, `ufw`/`firewalld`/`iptables`, `fail2ban`, `systemd`, `crontab`, `tar`, `journalctl`, and SFTP.',
        ],
      },
      { type: 'h2', id: 'how-requests-flow', text: 'How KucitCP talks to your server' },
      {
        type: 'code',
        language: 'text',
        title: 'Architecture Flow',
        output: true,
        code: `Browser (React 19 + Vite + Tailwind v4)
   │  http://127.0.0.1:47831  (REST + WebSocket /ws/terminal)
   ▼
Local Node.js Backend (Express + ssh2 + ws)
   │  encrypted SSH / SFTP tunnel (port 22 or custom)
   ▼
Remote Linux VPS
   ├─ Native Linux tools: nginx, certbot, systemctl, mariadb, psql, ufw, crontab, tar
   └─ Optional Kucit Engine: /usr/local/kucit/engine.conf & /usr/local/kucit/data/*.json`,
      },
      {
        type: 'p',
        text: 'Named in memory of **Kucit** — a cat who went missing and never came back. Licensed under GPL-3.0.',
      },
    ],
  },
  {
    slug: 'introduction/getting-started',
    section: 'Introduction',
    title: 'Getting Started',
    description: 'Install KucitCP locally on Linux, macOS, or Windows in one command — even on a fresh OS without Node.js.',
    blocks: [
      { type: 'h2', id: 'requirements', text: 'System requirements' },
      {
        type: 'table',
        headers: ['Side', 'Minimum Requirement', 'Notes'],
        rows: [
          ['Local machine', 'Linux (Ubuntu/Debian/Fedora/Arch), macOS, or Windows 10/11', 'Installer auto-installs Node.js 22 LTS if missing'],
          ['Local port', '`127.0.0.1:47831` free', 'Override anytime with `KUCITCP_PORT`'],
          ['Remote VPS', 'Ubuntu 22.04+, Debian 12+, or RHEL/Rocky/AlmaLinux 9+', 'SSH access (`root` or non-root user with `sudo`)'],
          ['VPS memory', '512 MB RAM minimum (1 GB recommended)', 'Add a 1 GB swap file before running `apt-get` on tiny VPSes'],
        ],
      },
      { type: 'h2', id: 'install-linux-macos', text: 'Install on Linux or macOS' },
      {
        type: 'p',
        text: 'Clone the repository (or extract a release) and run `install.sh`. If `curl`, `ca-certificates`, or Node.js are missing, the installer handles them automatically via `nvm` or your distro package manager.',
      },
      {
        type: 'code',
        language: 'bash',
        code: `git clone https://github.com/bagusanugrah/KucitCP.git
cd KucitCP
bash install.sh`,
      },
      { type: 'p', text: 'What `install.sh` sets up on your machine:' },
      {
        type: 'list',
        items: [
          'Builds the React frontend into `client/dist/` and installs backend dependencies in `server/node_modules/`.',
          'Registers a persistent background service (`~/.config/systemd/user/kucitcp.service` with `loginctl enable-linger`, or a `nohup` + `@reboot` cron fallback if `systemd --user` is unavailable).',
          'Creates the `~/.local/bin/kucitcp` helper CLI and ensures `~/.local/bin` is on your `PATH`.',
          'Installs a desktop application shortcut with the KucitCP icon (on Linux desktops).',
          'Checks `http://127.0.0.1:47831/api/health` and opens your browser automatically.',
        ],
      },
      { type: 'h2', id: 'install-windows', text: 'Install on Windows 10 / 11' },
      {
        type: 'p',
        text: 'Double-click `install.bat`, or run PowerShell inside the cloned `KucitCP` folder:',
      },
      {
        type: 'code',
        language: 'powershell',
        title: 'PowerShell',
        code: `powershell -ExecutionPolicy Bypass -File .\\install.ps1`,
      },
      {
        type: 'callout',
        variant: 'warning',
        title: 'Windows note',
        text: '`install.ps1` uses `winget` to install Node.js LTS if missing and registers a startup background task. It has been syntax-checked, though end-to-end execution on a fresh Windows host has not yet been tested in CI. Report any quirks on GitHub Issues.',
      },
      { type: 'h2', id: 'verify-install', text: 'Verify KucitCP is running' },
      {
        type: 'code',
        language: 'bash',
        code: `kucitcp status
curl -s http://127.0.0.1:47831/api/health`,
      },
      { type: 'p', text: 'A healthy response looks like this:' },
      {
        type: 'code',
        language: 'json',
        output: true,
        code: `{"ok":true,"name":"KucitCP","version":"1.0.0","port":47831,"uptime":12.34}`,
      },
      { type: 'h2', id: 'uninstall', text: 'Uninstalling KucitCP' },
      {
        type: 'p',
        text: 'Stop and remove the local background service, CLI wrapper, and desktop icon (`~/.kucitcp/` saved profiles and the cloned source directory are preserved unless you remove them manually):',
      },
      {
        type: 'code',
        language: 'bash',
        code: `# Linux / macOS — via CLI (keeps ~/.kucitcp/ saved profiles)
kucitcp uninstall

# Linux / macOS — full clean uninstall including ~/.kucitcp/
kucitcp uninstall --purge

# Or using the standalone script directly
bash uninstall.sh --purge

# Windows (PowerShell) — add -Purge to also delete saved profiles
powershell -ExecutionPolicy Bypass -File .\\uninstall.ps1 -Purge`,
      },
      {
        type: 'p',
        text: 'Uninstalling KucitCP on your laptop does **not** touch any remote VPS or delete files under `/usr/local/kucit` on your servers.',
      },
    ],
  },
  {
    slug: 'introduction/best-practices',
    section: 'Introduction',
    title: 'Best Practices',
    description: 'Practical habits for keeping your VPS fast, secure, and recoverable when managing it through KucitCP.',
    blocks: [
      { type: 'h2', id: 'ssh-hygiene', text: 'SSH & access hygiene' },
      {
        type: 'list',
        items: [
          'Prefer **SSH Key** authentication (`ed25519`) with a passphrase over passwords. Upload your key file once on the login screen and optionally check **Save profile locally (AES-256)**.',
          'If you change your VPS SSH port in `/etc/ssh/sshd_config` (for example to `24600`), **open the new port in the firewall first** before reloading `sshd`. Kucit Engine automatically detects and allows your active SSH port in `ufw`.',
          'Never delete or overwrite `/etc/ssh/sshd_config` without confirming `sshd -t` passes in the {icon:Terminal} **SSH Terminal**.',
          'If using a non-root user (`ubuntu`, `debian`, etc.) without `NOPASSWD`, fill in the **Use sudo password** box on the login screen so privileged commands (`systemctl`, `nginx -t`, `ufw`) succeed.',
        ],
      },
      { type: 'h2', id: 'config-safety', text: 'Editing configs safely' },
      {
        type: 'ordered',
        items: [
          'Use the {icon:FileCode2} **Config Editor** tab inside **Server & Config** whenever possible — every save automatically creates a `.kucitbak` copy of the original file before writing changes.',
          'Keep **Reload/Restart after saving** checked only after verifying syntax, or uncheck it first and test in {icon:Terminal} **SSH Terminal** with `nginx -t` / `sshd -t`.',
          'If a service fails to start after an edit, copy the backup back from `/path/to/file.kucitbak` and restart the unit.',
        ],
      },
      { type: 'h2', id: 'backups-before-changes', text: 'Backups & low-RAM VPS tips' },
      {
        type: 'list',
        items: [
          'Click {icon:Plus} **Create Backup** in **Backups** before major Nginx upgrades, manual migrations, or bulk edits. Archives are stored in `/var/backups/kucitcp/`.',
          'On `512 MB–1 GB` RAM VPSes, create a `1 GB` swap file before installing Kucit Engine so `mariadb-server` and `apt-get` do not get killed by the OOM killer.',
        ],
      },
      {
        type: 'code',
        language: 'bash',
        code: `sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab`,
      },
      { type: 'h2', id: 'do-not-restart-during-install', text: 'Avoid restarting local KucitCP mid-task' },
      {
        type: 'callout',
        variant: 'warning',
        title: 'In-memory SSH sessions',
        text: 'Active SSH sessions and auth tokens live strictly in memory inside the local Node.js process (`127.0.0.1:47831`). If you run `kucitcp restart` on your laptop while a browser tab is open, your browser will immediately redirect to `/login` (`SSH_DISCONNECTED`) — even if a long-running script like `kucit-engine-install.sh` is still finishing on the VPS.',
      },
    ],
  },
];
