#!/usr/bin/env bash
set -euo pipefail

# ==========================================================
# KucitCP — Clean Local Uninstaller (Linux / macOS)
# Usage:
#   bash uninstall.sh          # Remove service, CLI & shortcuts (keeps ~/.kucitcp/)
#   bash uninstall.sh --purge  # Also delete ~/.kucitcp/ (saved profiles & secret)
# ==========================================================

PURGE=0
for arg in "$@"; do
  case "$arg" in
    --purge|-p) PURGE=1 ;;
    --help|-h)
      echo "Usage: bash uninstall.sh [--purge]"
      echo "  --purge, -p   Also remove ~/.kucitcp/ (saved encrypted profiles, secret, logs)"
      exit 0
      ;;
  esac
done

DATA_DIR="$HOME/.kucitcp"
SERVICE_FILE="$HOME/.config/systemd/user/kucitcp.service"
CTL_FILE="$HOME/.local/bin/kucitcp"
DESKTOP_FILE="$HOME/.local/share/applications/kucitcp.desktop"
ICON_FILE="$HOME/.local/share/icons/hicolor/512x512/apps/kucitcp.png"

echo ""
echo "  ╔════════════════════════════════════════════════╗"
echo "  ║           KucitCP — Local Uninstaller          ║"
echo "  ╚════════════════════════════════════════════════╝"
echo ""

# 1. Stop & remove systemd user service
if command -v systemctl >/dev/null 2>&1; then
  systemctl --user stop kucitcp.service 2>/dev/null || true
  systemctl --user disable kucitcp.service 2>/dev/null || true
  if [[ -f "$SERVICE_FILE" ]]; then
    rm -f "$SERVICE_FILE"
    systemctl --user daemon-reload 2>/dev/null || true
    echo "✓ Removed systemd user service"
  fi
fi

# 2. Stop fallback nohup PID if present
if [[ -f "$DATA_DIR/kucitcp.pid" ]]; then
  PID="$(cat "$DATA_DIR/kucitcp.pid" 2>/dev/null || true)"
  if [[ -n "$PID" ]]; then
    kill "$PID" 2>/dev/null || true
  fi
  rm -f "$DATA_DIR/kucitcp.pid"
  echo "✓ Stopped fallback background process"
fi

# 3. Clean @reboot crontab fallback entry
if command -v crontab >/dev/null 2>&1; then
  if crontab -l 2>/dev/null | grep -q 'kucitcp'; then
    (crontab -l 2>/dev/null | grep -v 'kucitcp' || true) | crontab - 2>/dev/null || true
    echo "✓ Removed crontab autostart entry"
  fi
fi

# 4. Remove CLI wrapper, desktop entry & icon
rm -f "$CTL_FILE" "$DESKTOP_FILE" "$ICON_FILE"
echo "✓ Removed CLI wrapper, desktop shortcut, and icon"

# 5. Optionally purge ~/.kucitcp/
if [[ "$PURGE" -eq 1 ]]; then
  rm -rf "$DATA_DIR"
  echo "✓ Purged $DATA_DIR (saved profiles, encryption key, logs)"
else
  echo "• Kept $DATA_DIR (run with --purge to delete saved profiles & secret)"
fi

echo ""
echo "  ✅ KucitCP uninstalled cleanly from this computer."
echo "  Note: Your cloned repository and remote VPS servers were NOT touched."
echo ""
