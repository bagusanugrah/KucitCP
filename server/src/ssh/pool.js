import crypto from 'node:crypto';
import { Client } from 'ssh2';

export class SshDisconnectError extends Error {
  constructor(message = 'SSH connection to the server was lost') {
    super(message);
    this.name = 'SshDisconnectError';
    this.code = 'SSH_DISCONNECTED';
    this.status = 503;
  }
}

const sessions = new Map();

const SESSION_IDLE_TIMEOUT_MS = 1000 * 60 * 60 * 6; // 6 hours

function createSessionCleanup() {
  setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions.entries()) {
      if (now - session.lastActive > SESSION_IDLE_TIMEOUT_MS || !session.connected) {
        destroySession(id);
      }
    }
  }, 60_000).unref();
}

createSessionCleanup();

export async function createSession({
  host,
  port = 22,
  username,
  authType = 'password',
  password = '',
  privateKey = '',
  passphrase = '',
  sudoPassword = '',
  profileId = null,
}) {
  const cleanHost = String(host || '').trim();
  const cleanUser = String(username || '').trim();
  const cleanPort = Number(port) || 22;

  if (!cleanHost) throw new Error('Server host is required');
  if (!cleanUser) throw new Error('SSH username is required');
  if (authType === 'key' && !privateKey?.trim()) {
    throw new Error('SSH private key is required for key authentication');
  }
  if (authType === 'password' && !password) {
    throw new Error('SSH password is required for password authentication');
  }

  const client = new Client();

  await new Promise((resolve, reject) => {
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      if (err) {
        try { client.end(); } catch {}
        reject(err);
      } else {
        resolve();
      }
    };

    client.on('ready', () => done());
    client.on('error', (err) => {
      const msg = err?.message || 'Failed to connect to SSH server';
      if (/All configured authentication methods failed/i.test(msg)) {
        done(new Error('SSH authentication failed: invalid username, password, or SSH key'));
      } else if (/Cannot parse privateKey/i.test(msg)) {
        done(new Error('Invalid SSH private key format or wrong passphrase'));
      } else if (/ECONNREFUSED/i.test(msg)) {
        done(new Error(`Connection refused by ${cleanHost}:${cleanPort}`));
      } else if (/ETIMEDOUT|Timed out/i.test(msg)) {
        done(new Error(`Connection timed out to ${cleanHost}:${cleanPort}`));
      } else if (/ENOTFOUND|EAI_AGAIN/i.test(msg)) {
        done(new Error(`Host ${cleanHost} not found`));
      } else {
        done(new Error(`SSH Error: ${msg}`));
      }
    });
    client.on('close', () => {
      if (!settled) done(new Error('SSH connection closed by server'));
    });

    const connectConfig = {
      host: cleanHost,
      port: cleanPort,
      username: cleanUser,
      readyTimeout: 15_000,
      keepaliveInterval: 10_000,
      keepaliveCountMax: 3,
      algorithms: {
        serverHostKey: [
          'ssh-ed25519',
          'ecdsa-sha2-nistp256',
          'ecdsa-sha2-nistp384',
          'ecdsa-sha2-nistp521',
          'rsa-sha2-512',
          'rsa-sha2-256',
          'ssh-rsa',
        ],
      },
    };

    if (authType === 'key') {
      connectConfig.privateKey = privateKey.trim() + '\n';
      if (passphrase) connectConfig.passphrase = passphrase;
    } else {
      connectConfig.password = password;
    }

    try {
      client.connect(connectConfig);
    } catch (err) {
      done(err);
    }
  });

  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    token,
    client,
    host: cleanHost,
    port: cleanPort,
    username: cleanUser,
    authType,
    sudoPassword: sudoPassword || (authType === 'password' ? password : ''),
    isRoot: cleanUser === 'root',
    profileId,
    connected: true,
    connectedAt: new Date().toISOString(),
    lastActive: Date.now(),
    pingFailures: 0,
    capabilities: null,
  };

  client.on('end', () => {
    session.connected = false;
  });
  client.on('close', () => {
    session.connected = false;
    sessions.delete(token);
  });
  client.on('error', () => {
    session.connected = false;
  });

  sessions.set(token, session);
  return session;
}

export function getSession(token) {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (!session.connected) {
    sessions.delete(token);
    return null;
  }
  session.lastActive = Date.now();
  return session;
}

export function destroySession(token) {
  const session = sessions.get(token);
  if (!session) return;
  session.connected = false;
  sessions.delete(token);
  try {
    session.client.end();
  } catch {}
}

export function getSftp(session) {
  if (!session?.connected) {
    return Promise.reject(new SshDisconnectError());
  }
  return new Promise((resolve, reject) => {
    try {
      session.client.sftp((err, sftp) => {
        if (err) {
          if (/Not connected|Channel open failure|closed/i.test(err.message || '')) {
            session.connected = false;
            return reject(new SshDisconnectError(err.message));
          }
          return reject(err);
        }
        resolve(sftp);
      });
    } catch (err) {
      session.connected = false;
      reject(new SshDisconnectError(err.message));
    }
  });
}

export function shellQuote(val) {
  if (val === undefined || val === null) return "''";
  const str = String(val);
  return "'" + str.replace(/'/g, "'\\''") + "'";
}

export async function sshExec(session, command, { useSudo = false, timeoutMs = 45_000, stdinData = null } = {}) {
  if (!session?.connected) {
    throw new SshDisconnectError();
  }

  let finalCmd = command;
  let effectiveStdin = stdinData;
  let tempStdinFile = null;

  if (useSudo && !session.isRoot) {
    if (session.sudoPassword) {
      if (stdinData !== null && stdinData !== undefined) {
        // Upload stdinData to a temp file WITHOUT sudo first so sudo -S can read the password cleanly on stdin
        tempStdinFile = `/tmp/.kucit_in_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
        const writeTmp = await sshExec(
          session,
          `umask 077 && cat > ${shellQuote(tempStdinFile)}`,
          { useSudo: false, timeoutMs, stdinData }
        );
        if (writeTmp.code !== 0) {
          throw new Error(writeTmp.stderr || 'Failed to prepare temporary payload on server');
        }
        finalCmd = `sudo -S -p '' bash -c ${shellQuote(`${command} < ${shellQuote(tempStdinFile)}`)}`;
        effectiveStdin = `${session.sudoPassword}\n`;
      } else {
        finalCmd = `sudo -S -p '' bash -c ${shellQuote(command)}`;
        effectiveStdin = `${session.sudoPassword}\n`;
      }
    } else {
      finalCmd = `sudo -n bash -c ${shellQuote(command)}`;
    }
  }

  const cleanupTemp = () => {
    if (!tempStdinFile || !session?.connected) return;
    const pathToRemove = tempStdinFile;
    tempStdinFile = null;
    try {
      session.client.exec(`rm -f ${shellQuote(pathToRemove)}`, (err, stream) => {
        if (err || !stream) return;
        stream.on('data', () => {});
        stream.stderr.on('data', () => {});
        stream.resume();
      });
    } catch {}
  };

  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;
    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      cleanupTemp();
      fn(arg);
    };

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        finish(reject, new Error(`Server command timed out after ${Math.round(timeoutMs / 1000)} seconds`));
      }, timeoutMs);
    }

    try {
      session.client.exec(finalCmd, (err, stream) => {
        if (err) {
          const msg = err.message || '';
          if (/Not connected|closed|Connection lost|ECONNRESET/i.test(msg)) {
            session.connected = false;
            return finish(reject, new SshDisconnectError('SSH connection to the server was lost'));
          }
          if (/Channel open failure/i.test(msg)) {
            return finish(reject, new Error('Server SSH channel limit reached briefly — please retry in a moment.'));
          }
          return finish(reject, err);
        }

        let stdout = '';
        let stderr = '';

        stream.on('data', (chunk) => {
          stdout += chunk.toString('utf8');
        });
        stream.stderr.on('data', (chunk) => {
          stderr += chunk.toString('utf8');
        });
        stream.on('error', (streamErr) => {
          if (/Not connected|closed|ECONNRESET/i.test(streamErr.message || '')) {
            session.connected = false;
            return finish(reject, new SshDisconnectError());
          }
          finish(reject, streamErr);
        });
        stream.on('close', (code) => {
          if (!session.connected && code === undefined) {
            return finish(reject, new SshDisconnectError());
          }
          session.pingFailures = 0;
          finish(resolve, {
            code: code ?? 0,
            stdout,
            stderr: stderr.replace(/^\[sudo\] password for [^:]+:\s*/i, ''),
          });
        });

        if (effectiveStdin !== null && effectiveStdin !== undefined) {
          stream.write(effectiveStdin);
          stream.end();
        }
      });
    } catch (err) {
      session.connected = false;
      finish(reject, new SshDisconnectError(err.message));
    }
  });
}

export async function mustExec(session, command, opts = {}, errorFallback = 'Server command failed') {
  const res = await sshExec(session, command, opts);
  if (res.code !== 0) {
    const msg = (res.stderr || res.stdout || `${errorFallback} (exit ${res.code})`).trim();
    const err = new Error(msg);
    err.code = res.code;
    throw err;
  }
  return res;
}

export async function sshPing(session) {
  if (!session?.connected) return false;
  try {
    const res = await sshExec(session, 'echo KUCIT_OK', { timeoutMs: 15_000 });
    if (res.code === 0 && res.stdout.includes('KUCIT_OK')) {
      session.pingFailures = 0;
      return true;
    }
    session.pingFailures = (session.pingFailures || 0) + 1;
    if (session.pingFailures >= 2) {
      session.connected = false;
      return false;
    }
    return true;
  } catch (err) {
    if (err instanceof SshDisconnectError) {
      session.connected = false;
      return false;
    }
    session.pingFailures = (session.pingFailures || 0) + 1;
    if (session.pingFailures >= 2) {
      session.connected = false;
      return false;
    }
    return true;
  }
}

export function safeJsonParse(raw, fallback = {}) {
  const txt = String(raw || '').trim();
  if (!txt) return fallback;
  try {
    return JSON.parse(txt);
  } catch {
    return fallback;
  }
}
