import { sshExec } from '../ssh/pool.js';

function parseKvLines(raw) {
  const out = {};
  for (const line of String(raw || '').split('\n')) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return out;
}

export async function detectCapabilities(session, force = false) {
  if (session.capabilities && !force) return session.capabilities;

  const probe = `
    HAS_ENGINE=0
    ENGINE_VER=""
    if [ -f /usr/local/kucit/engine.conf ]; then
      HAS_ENGINE=1
      ENGINE_VER=$(grep -m1 '^VERSION=' /usr/local/kucit/engine.conf 2>/dev/null | cut -d= -f2 | tr -d "'\\" ")
    fi
    IS_ROOT=$([ "$(id -u)" = "0" ] && echo 1 || echo 0)
    CAN_SUDO=0
    if [ "$IS_ROOT" = "1" ] || command -v sudo >/dev/null 2>&1; then CAN_SUDO=1; fi
    HAS_SYSTEMD=$(command -v systemctl >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_NGINX=$(command -v nginx >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_APACHE=$( (command -v apache2 >/dev/null 2>&1 || command -v httpd >/dev/null 2>&1) && echo 1 || echo 0)
    HAS_MYSQL=$( (command -v mysql >/dev/null 2>&1 || command -v mariadb >/dev/null 2>&1) && echo 1 || echo 0)
    HAS_PGSQL=$(command -v psql >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_BIND=$( (command -v named >/dev/null 2>&1 || command -v rndc >/dev/null 2>&1) && echo 1 || echo 0)
    HAS_POSTFIX=$(command -v postfix >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_DOVECOT=$(command -v dovecot >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_UFW=$(command -v ufw >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_FIREWALLD=$(command -v firewall-cmd >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_IPTABLES=$(command -v iptables >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_FAIL2BAN=$(command -v fail2ban-client >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_CERTBOT=$(command -v certbot >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_PHP=$(command -v php >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_NODE=$(command -v node >/dev/null 2>&1 && echo 1 || echo 0)
    HAS_DOCKER=$(command -v docker >/dev/null 2>&1 && echo 1 || echo 0)
    OS_ID=$(grep -m1 '^ID=' /etc/os-release 2>/dev/null | cut -d= -f2 | tr -d "'\\"")
    OS_NAME=$(grep -m1 '^PRETTY_NAME=' /etc/os-release 2>/dev/null | cut -d= -f2 | tr -d "'\\"")
    HOSTNAME=$(hostname 2>/dev/null || echo unknown)
    ARCH=$(uname -m 2>/dev/null || echo unknown)
    KERNEL=$(uname -r 2>/dev/null || echo unknown)
    WHO=$(id -un)
    HOME_DIR=$(echo "$HOME")
    printf 'hasEngine=%s\\n' "$HAS_ENGINE"
    printf 'engineVersion=%s\\n' "$ENGINE_VER"
    printf 'isRoot=%s\\n' "$IS_ROOT"
    printf 'canSudo=%s\\n' "$CAN_SUDO"
    printf 'hasSystemd=%s\\n' "$HAS_SYSTEMD"
    printf 'hasNginx=%s\\n' "$HAS_NGINX"
    printf 'hasApache=%s\\n' "$HAS_APACHE"
    printf 'hasMysql=%s\\n' "$HAS_MYSQL"
    printf 'hasPgsql=%s\\n' "$HAS_PGSQL"
    printf 'hasBind=%s\\n' "$HAS_BIND"
    printf 'hasPostfix=%s\\n' "$HAS_POSTFIX"
    printf 'hasDovecot=%s\\n' "$HAS_DOVECOT"
    printf 'hasUfw=%s\\n' "$HAS_UFW"
    printf 'hasFirewalld=%s\\n' "$HAS_FIREWALLD"
    printf 'hasIptables=%s\\n' "$HAS_IPTABLES"
    printf 'hasFail2ban=%s\\n' "$HAS_FAIL2BAN"
    printf 'hasCertbot=%s\\n' "$HAS_CERTBOT"
    printf 'hasPhp=%s\\n' "$HAS_PHP"
    printf 'hasNode=%s\\n' "$HAS_NODE"
    printf 'hasDocker=%s\\n' "$HAS_DOCKER"
    printf 'osId=%s\\n' "$OS_ID"
    printf 'osName=%s\\n' "$OS_NAME"
    printf 'hostname=%s\\n' "$HOSTNAME"
    printf 'arch=%s\\n' "$ARCH"
    printf 'kernel=%s\\n' "$KERNEL"
    printf 'user=%s\\n' "$WHO"
    printf 'homeDir=%s\\n' "$HOME_DIR"
  `;

  const res = await sshExec(session, probe, { timeoutMs: 12_000 });
  const parsed = parseKvLines(res.stdout);
  const osId = parsed.osId || 'linux';
  const caps = {
    mode: parsed.hasEngine === '1' ? 'kucit' : 'linux',
    hasEngine: parsed.hasEngine === '1',
    engineVersion: parsed.engineVersion || null,
    isRoot: parsed.isRoot === '1',
    canSudo: parsed.canSudo === '1',
    hasSystemd: parsed.hasSystemd === '1',
    hasNginx: parsed.hasNginx === '1',
    hasApache: parsed.hasApache === '1',
    hasMysql: parsed.hasMysql === '1',
    hasPgsql: parsed.hasPgsql === '1',
    hasBind: parsed.hasBind === '1',
    hasPostfix: parsed.hasPostfix === '1',
    hasDovecot: parsed.hasDovecot === '1',
    hasUfw: parsed.hasUfw === '1',
    hasFirewalld: parsed.hasFirewalld === '1',
    hasIptables: parsed.hasIptables === '1',
    hasFail2ban: parsed.hasFail2ban === '1',
    hasCertbot: parsed.hasCertbot === '1',
    hasPhp: parsed.hasPhp === '1',
    hasNode: parsed.hasNode === '1',
    hasDocker: parsed.hasDocker === '1',
    osId,
    osName: parsed.osName || 'Linux',
    hostname: parsed.hostname || session.host,
    arch: parsed.arch || '',
    kernel: parsed.kernel || '',
    user: parsed.user || session.username,
    homeDir: parsed.homeDir || (parsed.isRoot === '1' ? '/root' : `/home/${session.username}`),
    engineSupportedOs: ['ubuntu', 'debian', 'fedora', 'rocky', 'almalinux', 'centos'].includes(osId.toLowerCase()),
  };
  session.capabilities = caps;
  return caps;
}
