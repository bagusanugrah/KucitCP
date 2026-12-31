#!/usr/bin/env bash
set -Eeuo pipefail

# ==========================================================
# Kucit Engine — Surgical Remote VPS Uninstaller
# Removes KucitCP / Kucit Engine artifacts ONLY.
# NEVER touches Docker, unrelated Nginx sites, databases,
# /var/www project files, or installed OS packages.
#
# Usage (run on the remote VPS as root or with sudo):
#   sudo bash kucit-engine-uninstall.sh                 # Interactive safe uninstall
#   sudo bash kucit-engine-uninstall.sh --yes           # Skip confirmation prompt
#   sudo bash kucit-engine-uninstall.sh --purge-backups # Also delete /var/backups/kucitcp
#   sudo bash kucit-engine-uninstall.sh --purge-mail    # Also delete Kucit vhosts maildir & DKIM keys
# ==========================================================

KUCIT_DIR="/usr/local/kucit"
KUCIT_DATA="$KUCIT_DIR/data"
KUCIT_LOG="/var/log/kucit"

YES=0
PURGE_BACKUPS=0
PURGE_MAIL=0

for arg in "$@"; do
  case "$arg" in
    --yes|-y) YES=1 ;;
    --purge-backups) PURGE_BACKUPS=1 ;;
    --purge-mail) PURGE_MAIL=1 ;;
    --help|-h)
      echo "Usage: sudo bash kucit-engine-uninstall.sh [--yes] [--purge-backups] [--purge-mail]"
      echo "  --yes, -y         Skip confirmation prompt"
      echo "  --purge-backups   Also delete /var/backups/kucitcp"
      echo "  --purge-mail      Also delete Kucit-managed /var/mail/vhosts/<domain> & /etc/opendkim/keys/<domain>"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --help)" >&2
      exit 1
      ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "❌ Please run this script as root or with sudo."
  exit 1
fi

echo ""
echo "  ╔════════════════════════════════════════════════╗"
echo "  ║     Kucit Engine — Surgical VPS Uninstaller    ║"
echo "  ╚════════════════════════════════════════════════╝"
echo ""
echo "  This will remove Kucit Engine artifacts ONLY:"
echo "    • $KUCIT_DIR (engine.conf, data/, ssl/, htpasswd/)"
echo "    • $KUCIT_LOG"
echo "    • kucit-app-*.service systemd units"
echo "    • KucitCP-managed Nginx vhosts & FastCGI cache pools"
echo "    • KucitCP-managed Bind9 zones (from dns.json)"
echo "    • /etc/dovecot/conf.d/99-kucit-vmail.conf"
echo "    • /tmp/kucit-engine-*.sh & /tmp/kucit_backup_stage"
echo ""
echo "  Preserved safely (NOT touched):"
echo "    ✓ Docker, containers, volumes, and unrelated services"
echo "    ✓ /var/www/* project files"
echo "    ✓ MariaDB / MySQL / PostgreSQL databases"
echo "    ✓ Unrelated Nginx / Bind9 configs & system users"
echo "    ✓ Installed OS packages (nginx, mariadb, bind9, ufw, fail2ban, php, etc.)"
if [[ "$PURGE_BACKUPS" -eq 0 ]]; then
  echo "    ✓ /var/backups/kucitcp/ (use --purge-backups to delete)"
fi
echo ""

if [[ "$YES" -ne 1 ]]; then
  read -r -p "Proceed with removing Kucit Engine from this VPS? [y/N]: " ans
  case "${ans:-N}" in
    y|Y|yes|YES) ;;
    *)
      echo "Aborted. Nothing was changed."
      exit 0
      ;;
  esac
fi

# 1. Read DNS, Mail, and FTP metadata BEFORE deleting /usr/local/kucit/data/
DNS_DOMAINS=""
MAIL_DOMAINS=""
FTP_ENTRIES=""
if command -v jq >/dev/null 2>&1; then
  if [[ -f "$KUCIT_DATA/dns.json" ]]; then
    DNS_DOMAINS="$(jq -r 'keys[]?' "$KUCIT_DATA/dns.json" 2>/dev/null || true)"
  fi
  if [[ -f "$KUCIT_DATA/mail.json" ]]; then
    MAIL_DOMAINS="$(jq -r 'keys[]?' "$KUCIT_DATA/mail.json" 2>/dev/null || true)"
  fi
  if [[ -f "$KUCIT_DATA/web.json" ]]; then
    FTP_ENTRIES="$(jq -r 'to_entries[] | select(.value.FTP_USER != null and .value.FTP_USER != "") | "\(.value.FTP_USER)|\(.value.DOCUMENT_ROOT // ("/var/www/" + .key))"' "$KUCIT_DATA/web.json" 2>/dev/null || true)"
  fi
fi

# 2. Stop, disable, and remove Kucit-managed app systemd units (kucit-app-*.service)
APP_COUNT=0
for unit_path in /etc/systemd/system/kucit-app-*.service; do
  [[ -e "$unit_path" ]] || continue
  unit_name="$(basename "$unit_path")"
  systemctl disable --now "$unit_name" >/dev/null 2>&1 || true
  rm -f "$unit_path"
  APP_COUNT=$((APP_COUNT + 1))
done
if [[ "$APP_COUNT" -gt 0 ]] && command -v systemctl >/dev/null 2>&1; then
  systemctl daemon-reload >/dev/null 2>&1 || true
fi
echo "✓ Removed $APP_COUNT managed app service(s)"

# 3. Remove ONLY KucitCP-managed Nginx vhosts & FastCGI cache configs
NGINX_CHANGED=0
for conf in /etc/nginx/sites-available/*; do
  [[ -f "$conf" ]] || continue
  if grep -q '^# KucitCP managed vhost for ' "$conf" 2>/dev/null; then
    dom="$(basename "$conf")"
    rm -f "/etc/nginx/sites-enabled/$dom" "$conf"
    NGINX_CHANGED=1
  fi
done
for pool in /etc/nginx/conf.d/kucit_fastcgi_*.conf; do
  [[ -f "$pool" ]] || continue
  rm -f "$pool"
  NGINX_CHANGED=1
done
rm -rf /var/cache/nginx/micro 2>/dev/null || true
if [[ "$NGINX_CHANGED" -eq 1 ]] && command -v nginx >/dev/null 2>&1; then
  (nginx -t && systemctl reload nginx) >/dev/null 2>&1 || true
fi
echo "✓ Cleaned KucitCP-managed Nginx vhosts & FastCGI pools"

# 4. Remove ONLY KucitCP-managed Bind9 zones listed in dns.json
BIND_CHANGED=0
for dom in $DNS_DOMAINS; do
  [[ -n "$dom" ]] || continue
  rm -f "/etc/bind/zones/db.${dom}"
  if [[ -f /etc/bind/named.conf.local ]]; then
    esc="${dom//./\\.}"
    sed -i "/^zone \"${esc}\" {/d" /etc/bind/named.conf.local || true
  fi
  BIND_CHANGED=1
done
if [[ "$BIND_CHANGED" -eq 1 ]]; then
  (rndc reload >/dev/null 2>&1 || systemctl reload bind9 >/dev/null 2>&1 || systemctl reload named >/dev/null 2>&1 || true)
fi
echo "✓ Cleaned KucitCP-managed Bind9 zones"

# 5. Remove Kucit Dovecot virtual drop-in (and optionally maildir/DKIM keys)
if [[ -f /etc/dovecot/conf.d/99-kucit-vmail.conf ]]; then
  rm -f /etc/dovecot/conf.d/99-kucit-vmail.conf
  systemctl reload dovecot >/dev/null 2>&1 || true
fi
if [[ "$PURGE_MAIL" -eq 1 ]]; then
  for dom in $MAIL_DOMAINS; do
    [[ -n "$dom" ]] || continue
    rm -rf "/var/mail/vhosts/${dom}" "/etc/opendkim/keys/${dom}"
  done
  systemctl reload opendkim >/dev/null 2>&1 || true
  echo "✓ Purged Kucit-managed maildirs & OpenDKIM keys"
else
  echo "• Preserved /var/mail/vhosts/ & /etc/opendkim/keys/ (use --purge-mail to delete)"
fi

# 5b. Clean KucitCP-managed vsftpd accounts ONLY (never deletes /var/www/* files)
if [[ -n "$FTP_ENTRIES" ]]; then
  while IFS='|' read -r ftp_user ftp_root; do
    [[ -n "$ftp_user" ]] || continue
    case "$ftp_user" in root|www-data|vmail|nobody|daemon|nginx|apache|mysql|postgres) continue ;; esac
    if [[ -f /etc/vsftpd.userlist ]]; then
      sed -i "/^${ftp_user}$/d" /etc/vsftpd.userlist || true
    fi
    if id "$ftp_user" >/dev/null 2>&1; then
      entry="$(getent passwd "$ftp_user" || true)"
      sh_now="$(printf '%s' "$entry" | cut -d: -f7)"
      hm_now="$(printf '%s' "$entry" | cut -d: -f6)"
      if [[ "$sh_now" == "/usr/sbin/nologin" && "$hm_now" == "$ftp_root"* ]]; then
        userdel "$ftp_user" >/dev/null 2>&1 || true
      fi
    fi
  done <<< "$FTP_ENTRIES"
  echo "✓ Cleaned KucitCP-managed vsftpd accounts"
fi

# 6. Remove /usr/local/kucit, /var/log/kucit, and temp scripts
rm -rf "$KUCIT_DIR" "$KUCIT_LOG" /tmp/kucit_backup_stage /tmp/kucit-engine-install.sh
echo "✓ Removed $KUCIT_DIR and $KUCIT_LOG"

# 7. Optionally purge /var/backups/kucitcp
if [[ "$PURGE_BACKUPS" -eq 1 ]]; then
  rm -rf /var/backups/kucitcp
  echo "✓ Purged /var/backups/kucitcp"
fi

echo ""
echo "  ✅ Kucit Engine has been cleanly removed from this VPS."
echo "  Docker, databases, /var/www/*, and unrelated services were left untouched."
echo "  Remove /tmp/kucit-engine-uninstall.sh if desired: rm -f /tmp/kucit-engine-uninstall.sh"
echo ""
