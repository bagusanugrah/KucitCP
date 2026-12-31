#!/usr/bin/env bash
set -euo pipefail

# ==========================================================
# KucitCP One-Shot Persistent Installer (OpenClaw-style)
# Installs deps, builds frontend, registers always-on service
# on a unique local port so you never need to restart manually.
# ==========================================================

APP_NAME="kucitcp"
PORT="${KUCITCP_PORT:-47831}"
HOST="${KUCITCP_HOST:-127.0.0.1}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port)
      PORT="$2"
      shift 2
      ;;
    --host)
      HOST="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: bash install.sh [--port 47831] [--host 127.0.0.1]"
      exit 0
      ;;
    *)
      shift
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DATA_DIR="$HOME/.kucitcp"
BIN_DIR="$HOME/.local/bin"
SYSTEMD_DIR="$HOME/.config/systemd/user"
SERVICE_FILE="$SYSTEMD_DIR/${APP_NAME}.service"
CTL_FILE="$BIN_DIR/${APP_NAME}"
LOG_FILE="$DATA_DIR/kucitcp.log"
PID_FILE="$DATA_DIR/kucitcp.pid"

echo ""
echo "  ╔════════════════════════════════════════════════╗"
echo "  ║         KucitCP — One-Shot Installer           ║"
echo "  ╚════════════════════════════════════════════════╝"
echo ""

# 1. Verify / Auto-install basic tools (curl, ca-certificates) & Node.js (>= 18)
detect_sudo() {
  if [[ "$(id -u)" -ne 0 ]] && command -v sudo >/dev/null 2>&1; then
    echo "sudo"
  else
    echo ""
  fi
}

ensure_curl() {
  if command -v curl >/dev/null 2>&1; then
    return 0
  fi
  echo "→ Installing curl & ca-certificates..."
  local sudo_cmd
  sudo_cmd="$(detect_sudo)"
  if command -v apt-get >/dev/null 2>&1; then
    $sudo_cmd apt-get update -y && $sudo_cmd apt-get install -y curl ca-certificates
  elif command -v dnf >/dev/null 2>&1; then
    $sudo_cmd dnf install -y curl ca-certificates
  elif command -v yum >/dev/null 2>&1; then
    $sudo_cmd yum install -y curl ca-certificates
  elif command -v pacman >/dev/null 2>&1; then
    $sudo_cmd pacman -Sy --noconfirm curl ca-certificates
  elif command -v zypper >/dev/null 2>&1; then
    $sudo_cmd zypper install -y curl ca-certificates
  elif command -v apk >/dev/null 2>&1; then
    $sudo_cmd apk add --no-cache curl ca-certificates
  fi
}

install_node_if_needed() {
  local need_install=0

  # Load nvm if already present (disable -u because nvm.sh references unset vars)
  if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
    set +u
    # shellcheck source=/dev/null
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh" >/dev/null 2>&1 || true
    set -u
  fi

  if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    need_install=1
  else
    local major
    major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
    if [[ "$major" -lt 18 ]]; then
      echo "⚠️  Your Node.js version ($(node -v)) is too old (< v18). Upgrading to Node.js 22 LTS..."
      need_install=1
    fi
  fi

  if [[ "$need_install" -eq 0 ]]; then
    return 0
  fi

  echo "→ Node.js >= 18 not found. Installing Node.js 22 LTS automatically..."
  ensure_curl

  # Strategy A: Use nvm if already installed
  if command -v nvm >/dev/null 2>&1; then
    echo "→ Installing Node.js 22 LTS via nvm..."
    set +u
    nvm install 22
    nvm alias default 22 >/dev/null 2>&1 || true
    nvm use 22 >/dev/null 2>&1 || true
    set -u
    return 0
  fi

  # Strategy B: Install via nvm in user-space (no root needed, safe & works across distros)
  if command -v curl >/dev/null 2>&1; then
    echo "→ Installing Node.js 22 LTS via nvm (user-space, no root required)..."
    export NVM_DIR="$HOME/.nvm"
    curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    set +u
    # shellcheck source=/dev/null
    source "$NVM_DIR/nvm.sh"
    nvm install 22
    nvm alias default 22 >/dev/null 2>&1 || true
    nvm use 22 >/dev/null 2>&1 || true
    set -u
    return 0
  fi

  # Strategy C: Fallback to system package manager
  local sudo_cmd
  sudo_cmd="$(detect_sudo)"

  if command -v apt-get >/dev/null 2>&1; then
    $sudo_cmd apt-get update -y
    $sudo_cmd apt-get install -y curl ca-certificates
    curl -fsSL https://deb.nodesource.com/setup_22.x | $sudo_cmd -E bash -
    $sudo_cmd apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    $sudo_cmd dnf install -y nodejs npm
  elif command -v yum >/dev/null 2>&1; then
    $sudo_cmd yum install -y curl ca-certificates
    curl -fsSL https://rpm.nodesource.com/setup_22.x | $sudo_cmd bash -
    $sudo_cmd yum install -y nodejs
  elif command -v pacman >/dev/null 2>&1; then
    $sudo_cmd pacman -Sy --noconfirm nodejs npm
  elif command -v zypper >/dev/null 2>&1; then
    $sudo_cmd zypper install -y nodejs22 npm22 || $sudo_cmd zypper install -y nodejs npm
  elif command -v apk >/dev/null 2>&1; then
    $sudo_cmd apk add --no-cache nodejs npm
  elif command -v brew >/dev/null 2>&1; then
    brew install node@22
  else
    echo "❌ Unable to install Node.js automatically (curl and package manager not found)."
    exit 1
  fi
}

install_node_if_needed

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "❌ Node.js installation failed. Please install Node.js >= 18 manually."
  exit 1
fi

NODE_BIN="$(command -v node)"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  echo "❌ Node.js version ($($NODE_BIN -v)) is still < 18. Please upgrade to Node.js >= 18."
  exit 1
fi
echo "✓ Node.js $($NODE_BIN -v) & npm $(npm -v) ready ($NODE_BIN)"

# 2. Prepare data directory
mkdir -p "$DATA_DIR" "$BIN_DIR"
chmod 700 "$DATA_DIR"

# Save config
cat > "$DATA_DIR/config.env" <<EOF
KUCITCP_PORT="$PORT"
KUCITCP_HOST="$HOST"
KUCITCP_DATA_DIR="$DATA_DIR"
KUCITCP_ROOT="$SCRIPT_DIR"
NODE_BIN="$NODE_BIN"
EOF
chmod 600 "$DATA_DIR/config.env"

# 3. Install dependencies
echo "→ Installing backend dependencies (server)..."
npm --prefix "$SCRIPT_DIR/server" install --no-audit --no-fund
echo "→ Installing frontend dependencies (client)..."
npm --prefix "$SCRIPT_DIR/client" install --no-audit --no-fund

# 4. Build React + Tailwind frontend
echo "→ Building React + Tailwind CSS frontend..."
npm --prefix "$SCRIPT_DIR/client" run build

# 5. Install CLI control wrapper: kucitcp
cat > "$CTL_FILE" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
DATA_DIR="$HOME/.kucitcp"
source "$DATA_DIR/config.env"
SERVICE="kucitcp.service"
URL="http://${KUCITCP_HOST}:${KUCITCP_PORT}"

has_systemd_user() {
  command -v systemctl >/dev/null 2>&1 && systemctl --user status >/dev/null 2>&1
}

cmd="${1:-open}"
case "$cmd" in
  start)
    if has_systemd_user && [[ -f "$HOME/.config/systemd/user/$SERVICE" ]]; then
      systemctl --user start "$SERVICE"
    else
      nohup env KUCITCP_PORT="$KUCITCP_PORT" KUCITCP_HOST="$KUCITCP_HOST" KUCITCP_DATA_DIR="$KUCITCP_DATA_DIR" "$NODE_BIN" "$KUCITCP_ROOT/server/src/index.js" >> "$DATA_DIR/kucitcp.log" 2>&1 &
      echo $! > "$DATA_DIR/kucitcp.pid"
    fi
    echo "✓ KucitCP is running at $URL"
    ;;
  stop)
    if has_systemd_user && [[ -f "$HOME/.config/systemd/user/$SERVICE" ]]; then
      systemctl --user stop "$SERVICE"
    elif [[ -f "$DATA_DIR/kucitcp.pid" ]]; then
      kill "$(cat "$DATA_DIR/kucitcp.pid")" 2>/dev/null || true
      rm -f "$DATA_DIR/kucitcp.pid"
    fi
    echo "✓ KucitCP stopped"
    ;;
  restart)
    "$0" stop
    sleep 1
    "$0" start
    ;;
  status)
    if has_systemd_user && [[ -f "$HOME/.config/systemd/user/$SERVICE" ]]; then
      systemctl --user status "$SERVICE" --no-pager
    else
      curl -fsS "$URL/api/health" && echo "" || echo "KucitCP is not running"
    fi
    ;;
  logs)
    if has_systemd_user && [[ -f "$HOME/.config/systemd/user/$SERVICE" ]]; then
      journalctl --user -u "$SERVICE" -n 80 -f
    else
      tail -n 80 -f "$DATA_DIR/kucitcp.log"
    fi
    ;;
  url)
    echo "$URL"
    ;;
  open)
    echo "Opening KucitCP at $URL ..."
    if command -v xdg-open >/dev/null 2>&1; then
      xdg-open "$URL" >/dev/null 2>&1 &
    elif command -v open >/dev/null 2>&1; then
      open "$URL" >/dev/null 2>&1 &
    else
      echo "Open this URL in your browser: $URL"
    fi
    ;;
  uninstall)
    "$0" stop || true
    if has_systemd_user && [[ -f "$HOME/.config/systemd/user/$SERVICE" ]]; then
      systemctl --user disable "$SERVICE" 2>/dev/null || true
      rm -f "$HOME/.config/systemd/user/$SERVICE"
      systemctl --user daemon-reload || true
    fi
    if command -v crontab >/dev/null 2>&1; then
      if crontab -l 2>/dev/null | grep -q 'kucitcp'; then
        (crontab -l 2>/dev/null | grep -v 'kucitcp' || true) | crontab - 2>/dev/null || true
      fi
    fi
    rm -f "$HOME/.local/bin/kucitcp"
    rm -f "$HOME/.local/share/applications/kucitcp.desktop"
    rm -f "$HOME/.local/share/icons/hicolor/512x512/apps/kucitcp.png"
    if [[ "${2:-}" == "--purge" || "${2:-}" == "-p" ]]; then
      rm -rf "$DATA_DIR"
      echo "✓ KucitCP service, shortcuts, and ~/.kucitcp removed (source files remain safe)."
    else
      echo "✓ KucitCP service & shortcuts removed (source files & ~/.kucitcp remain safe; use 'kucitcp uninstall --purge' to wipe data)."
    fi
    ;;
  *)
    echo "Usage: kucitcp {open|start|stop|restart|status|logs|url|uninstall}"
    exit 1
    ;;
esac
EOF
chmod +x "$CTL_FILE"

# 5b. Ensure ~/.local/bin is in PATH for fresh shells
for rc in "$HOME/.bashrc" "$HOME/.zshrc"; do
  if [[ -f "$rc" ]] && ! grep -q '\.local/bin' "$rc"; then
    printf '\n# KucitCP CLI\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$rc"
    echo "→ Added ~/.local/bin to PATH in $rc"
  fi
done

# 5c. Install Desktop App Launcher shortcut with Kucit cat icon (for GUI OS)
ICON_SRC="$SCRIPT_DIR/assets/kucitcp-logo-1024.png"
if [[ -f "$ICON_SRC" ]]; then
  ICON_DIR="$HOME/.local/share/icons/hicolor/512x512/apps"
  DESKTOP_DIR="$HOME/.local/share/applications"
  mkdir -p "$ICON_DIR" "$DESKTOP_DIR"
  cp -f "$ICON_SRC" "$ICON_DIR/kucitcp.png"
  cat > "$DESKTOP_DIR/kucitcp.desktop" <<DESK
[Desktop Entry]
Name=KucitCP
Comment=Local SSH Server Control Panel
Exec="$CTL_FILE" open
Icon=$ICON_DIR/kucitcp.png
Terminal=false
Type=Application
Categories=Development;System;Network;
StartupNotify=false
DESK
  echo "✓ KucitCP app shortcut added to applications menu!"
fi

# 6. Setup persistent always-on background service
URL="http://${HOST}:${PORT}"
if command -v systemctl >/dev/null 2>&1 && systemctl --user status >/dev/null 2>&1; then
  echo "→ Registering persistent systemd user service..."
  mkdir -p "$SYSTEMD_DIR"
  cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=KucitCP Local SSH Server Control Panel
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$SCRIPT_DIR/server
Environment="KUCITCP_PORT=$PORT"
Environment="KUCITCP_HOST=$HOST"
Environment="KUCITCP_DATA_DIR=$DATA_DIR"
ExecStart="$NODE_BIN" "$SCRIPT_DIR/server/src/index.js"
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable "${APP_NAME}.service"
  systemctl --user restart "${APP_NAME}.service"

  # Enable linger so service runs even after logout/reboot without GUI login
  if command -v loginctl >/dev/null 2>&1; then
    loginctl enable-linger "$USER" 2>/dev/null || true
  fi
  echo "✓ systemd user service active & auto-start enabled!"
else
  echo "→ systemd user unavailable, starting nohup daemon + @reboot crontab..."
  if [[ -f "$PID_FILE" ]]; then
    kill "$(cat "$PID_FILE")" 2>/dev/null || true
  fi
  nohup env KUCITCP_PORT="$PORT" KUCITCP_HOST="$HOST" KUCITCP_DATA_DIR="$DATA_DIR" \
    "$NODE_BIN" "$SCRIPT_DIR/server/src/index.js" >> "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"

  if command -v crontab >/dev/null 2>&1; then
    CRON_LINE="@reboot env KUCITCP_PORT='$PORT' KUCITCP_HOST='$HOST' KUCITCP_DATA_DIR='$DATA_DIR' '$NODE_BIN' '$SCRIPT_DIR/server/src/index.js' >> '$LOG_FILE' 2>&1 &"
    (crontab -l 2>/dev/null | grep -v "kucit-cp/server/src/index.js" | grep -v "$SCRIPT_DIR/server/src/index.js" || true; echo "$CRON_LINE") | crontab -
  fi
  echo "✓ KucitCP daemon running in background!"
fi

# 7. Wait for health check (works with or without curl)
check_health() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsS "$URL/api/health" >/dev/null 2>&1
  else
    "$NODE_BIN" -e "fetch('$URL/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1
  fi
}

echo "→ Verifying server at $URL ..."
for i in $(seq 1 20); do
  if check_health; then
    echo ""
    echo "  ✅ KucitCP INSTALLED & ACTIVE!"
    echo "  ──────────────────────────────────────────────"
    echo "  🌐 Browser URL : $URL"
    echo "  🛠  CLI Command : kucitcp {open|status|restart|stop|logs|uninstall}"
    echo "  📁 Local Data  : $DATA_DIR"
    echo "  ──────────────────────────────────────────────"
    echo "  KucitCP now runs automatically in the background."
    echo "  No need to start the server manually again."
    echo ""
    # Auto-open browser on GUI desktop so user can just sit back and relax
    if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
      if command -v xdg-open >/dev/null 2>&1; then
        xdg-open "$URL" >/dev/null 2>&1 &
      elif command -v open >/dev/null 2>&1; then
        open "$URL" >/dev/null 2>&1 &
      fi
    fi
    exit 0
  fi
  sleep 1
done

echo "⚠️  KucitCP installed, but health check did not respond yet. Check logs: kucitcp logs"
exit 1
