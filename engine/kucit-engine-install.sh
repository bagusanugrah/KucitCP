#!/usr/bin/env bash
set -Eeuo pipefail
trap 'echo "❌ Kucit Engine installer failed at line $LINENO: $BASH_COMMAND" >&2' ERR

# ==========================================================
# Kucit Engine — Pure Native Linux Server Stack Installer
# Target: Ubuntu 22.04+ / Debian 12+ (runs as root or sudo)
# Sets up /usr/local/kucit with Nginx, Certbot, MariaDB,
# PHP-FPM, Bind9 DNS, UFW, Fail2ban, and native JSON state.
# ==========================================================

KUCIT_DIR="/usr/local/kucit"
KUCIT_DATA="$KUCIT_DIR/data"
KUCIT_LOG="/var/log/kucit"
KUCIT_VERSION="1.0.0"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "❌ Please run this script as root or with sudo."
  exit 1
fi

echo ""
echo "  ╔════════════════════════════════════════════════╗"
echo "  ║       Kucit Engine v${KUCIT_VERSION} — Server Setup        ║"
echo "  ╚════════════════════════════════════════════════╝"
echo ""

# Detect OS
OS_ID="unknown"
if [[ -r /etc/os-release ]]; then
  OS_ID="$(grep -m1 '^ID=' /etc/os-release | cut -d= -f2 | tr -d "\"'" | tr '[:upper:]' '[:lower:]' || true)"
  OS_ID="${OS_ID:-unknown}"
fi

export DEBIAN_FRONTEND=noninteractive

if command -v apt-get >/dev/null 2>&1; then
  echo "→ Updating package index..."
  apt-get update -y

  echo "→ Installing core stack (Nginx, Certbot, MariaDB, Bind9, UFW, Fail2ban, Cron)..."
  apt-get install -y \
    nginx \
    certbot python3-certbot-nginx \
    mariadb-server mariadb-client \
    bind9 bind9utils \
    ufw fail2ban \
    cron curl jq tar gzip ca-certificates \
    php-fpm php-mysql php-curl php-mbstring php-xml php-zip php-gd 2>/dev/null || \
  apt-get install -y \
    nginx \
    certbot python3-certbot-nginx \
    mariadb-server mariadb-client \
    bind9 bind9utils \
    ufw fail2ban \
    cron curl jq tar gzip ca-certificates
elif command -v dnf >/dev/null 2>&1; then
  echo "→ Installing core stack via dnf..."
  dnf install -y nginx certbot python3-certbot-nginx mariadb-server bind fail2ban cronie curl jq tar gzip ca-certificates php-fpm php-mysqlnd
else
  echo "⚠️  Unsupported package manager. Creating Kucit Engine directories only."
fi

# Create Kucit Engine directories
echo "→ Initializing $KUCIT_DIR ..."
mkdir -p \
  "$KUCIT_DIR/bin" \
  "$KUCIT_DATA/backups" \
  "$KUCIT_DATA/ssl" \
  "$KUCIT_DATA/htpasswd" \
  "$KUCIT_LOG" \
  /var/backups/kucitcp \
  /var/cache/nginx/micro \
  /etc/bind/zones

chmod 700 "$KUCIT_DATA"
touch "$KUCIT_LOG/system.log" "$KUCIT_LOG/error.log"
chmod 640 "$KUCIT_LOG"/*.log

# Write engine.conf (idempotent)
HOSTNAME_NOW="$(hostname 2>/dev/null || echo localhost)"
TZ_NOW="$(timedatectl show -p Timezone --value 2>/dev/null || cat /etc/timezone 2>/dev/null || echo UTC)"

if [[ ! -f "$KUCIT_DIR/engine.conf" ]]; then
  cat > "$KUCIT_DIR/engine.conf" <<EOF
VERSION=$KUCIT_VERSION
APP_NAME=KucitCP
HOSTNAME=$HOSTNAME_NOW
TIMEZONE=$TZ_NOW
LANGUAGE=en
API_SYSTEM=0
FROM_EMAIL=admin@$HOSTNAME_NOW
BACKUP_GZIP=4
EOF
fi

# Initialize JSON state stores if missing
init_json() {
  local file="$1"
  local content="$2"
  if [[ ! -f "$file" ]]; then
    printf '%s\n' "$content" > "$file"
    chmod 600 "$file"
  fi
}

TODAY="$(date +%Y-%m-%d)"
NOW="$(date +%H:%M:%S)"

init_json "$KUCIT_DATA/packages.json" '{
  "default": {
    "WEB_TEMPLATE": "default",
    "PROXY_TEMPLATE": "default",
    "BACKEND_TEMPLATE": "default",
    "DNS_TEMPLATE": "default",
    "WEB_DOMAINS": "unlimited",
    "WEB_ALIASES": "unlimited",
    "DNS_DOMAINS": "unlimited",
    "DNS_RECORDS": "unlimited",
    "MAIL_DOMAINS": "unlimited",
    "MAIL_ACCOUNTS": "unlimited",
    "DATABASES": "unlimited",
    "CRON_JOBS": "unlimited",
    "DISK_QUOTA": "unlimited",
    "BANDWIDTH": "unlimited",
    "BACKUPS": "5",
    "SHELL": "nologin",
    "NS": "ns1.example.com,ns2.example.com",
    "RATE_LIMIT": "200"
  }
}'

init_json "$KUCIT_DATA/users.json" "{
  \"admin\": {
    \"NAME\": \"Administrator\",
    \"CONTACT\": \"admin@$HOSTNAME_NOW\",
    \"PACKAGE\": \"default\",
    \"ROLE\": \"admin\",
    \"SHELL\": \"/bin/bash\",
    \"NS\": \"ns1.example.com,ns2.example.com\",
    \"SUSPENDED\": \"no\",
    \"DATE\": \"$TODAY\",
    \"TIME\": \"$NOW\"
  }
}"

init_json "$KUCIT_DATA/web.json" '{}'
init_json "$KUCIT_DATA/dns.json" '{}'
init_json "$KUCIT_DATA/mail.json" '{}'
init_json "$KUCIT_DATA/db.json" '{}'
init_json "$KUCIT_DATA/firewall.json" '{"rules":{},"bans":{}}'
init_json "$KUCIT_DATA/ips.json" '{}'
init_json "$KUCIT_DATA/apps.json" '{}'
init_json "$KUCIT_DATA/access-keys.json" '{}'
init_json "$KUCIT_DATA/exclusions.json" '{}'
init_json "$KUCIT_DATA/notifications.json" '{}'
init_json "$KUCIT_DATA/logs.json" "[]"

# Ensure Nginx default config dir exists
mkdir -p /etc/nginx/sites-available /etc/nginx/sites-enabled 2>/dev/null || true

# Enable core services cleanly (non-fatal if one service isn't present)
for svc in nginx mariadb mysql bind9 named fail2ban cron crond; do
  if command -v systemctl >/dev/null 2>&1; then
    if systemctl list-unit-files "${svc}.service" >/dev/null 2>&1; then
      systemctl enable --now "$svc" >/dev/null 2>&1 || true
    fi
  fi
done

# Configure safe default UFW rules (always allow SSH first!)
if command -v ufw >/dev/null 2>&1; then
  SSH_PORT="$( (grep -hE '^[[:space:]]*Port[[:space:]]+[0-9]+' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf 2>/dev/null || true) | awk '{print $2}' | tail -n1 )"
  SSH_PORT="${SSH_PORT:-22}"
  ufw allow "${SSH_PORT}/tcp" >/dev/null 2>&1 || true
  ufw allow 80/tcp >/dev/null 2>&1 || true
  ufw allow 443/tcp >/dev/null 2>&1 || true
fi

# Create kucit-engine helper binary for version check
cat > "$KUCIT_DIR/bin/kucit-version" <<EOF
#!/usr/bin/env bash
echo "$KUCIT_VERSION"
EOF
chmod +x "$KUCIT_DIR/bin/kucit-version"

echo "[$TODAY $NOW] Kucit Engine v${KUCIT_VERSION} installed on ${HOSTNAME_NOW} (${OS_ID})" >> "$KUCIT_LOG/system.log"

echo ""
echo "  ✅ Kucit Engine v${KUCIT_VERSION} installed successfully!"
echo "  ────────────────────────────────────────────────"
echo "  Directory : $KUCIT_DIR"
echo "  Logs      : $KUCIT_LOG/system.log"
echo "  Refresh your KucitCP dashboard to switch to Kucit Engine mode."
echo ""
