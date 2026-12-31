import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { getSession, mustExec } from '../ssh/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_SCRIPT = path.resolve(__dirname, '../../../engine/kucit-engine-install.sh');
const ENGINE_UNINSTALL_SCRIPT = path.resolve(__dirname, '../../../engine/kucit-engine-uninstall.sh');

export function attachTerminalWs(server) {
  const wss = new WebSocketServer({ server, path: '/ws/terminal' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token') || '';
    const mode = url.searchParams.get('mode') || 'shell';
    const session = getSession(token);

    if (!session) {
      ws.send(JSON.stringify({ type: 'error', data: 'SSH_DISCONNECTED' }));
      ws.close(4001, 'Unauthorized');
      return;
    }

    let sshStream = null;

    const sendRaw = (type, data) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ type, data }));
      }
    };

    const startShell = async () => {
      if (mode === 'install-engine') {
        try {
          if (fs.existsSync(ENGINE_SCRIPT)) {
            const scriptBody = fs.readFileSync(ENGINE_SCRIPT, 'utf8');
            await mustExec(
              session,
              'tee /tmp/kucit-engine-install.sh > /dev/null && chmod +x /tmp/kucit-engine-install.sh',
              { useSudo: false, stdinData: scriptBody },
              'Failed to upload Kucit Engine installer'
            );
          }
        } catch (err) {
          sendRaw('error', err.message);
        }
      }

      if (mode === 'uninstall-engine') {
        try {
          if (fs.existsSync(ENGINE_UNINSTALL_SCRIPT)) {
            const scriptBody = fs.readFileSync(ENGINE_UNINSTALL_SCRIPT, 'utf8');
            await mustExec(
              session,
              'tee /tmp/kucit-engine-uninstall.sh > /dev/null && chmod +x /tmp/kucit-engine-uninstall.sh',
              { useSudo: false, stdinData: scriptBody },
              'Failed to upload Kucit Engine uninstaller'
            );
          }
        } catch (err) {
          sendRaw('error', err.message);
        }
      }

      session.client.shell(
        { term: 'xterm-256color', cols: 120, rows: 32 },
        (err, stream) => {
          if (err) {
            sendRaw('error', `Failed to open SSH terminal: ${err.message}`);
            ws.close();
            return;
          }
          sshStream = stream;
          sendRaw('ready', { host: session.host, user: session.username });

          stream.on('data', (chunk) => sendRaw('output', chunk.toString('utf8')));
          stream.stderr.on('data', (chunk) => sendRaw('output', chunk.toString('utf8')));
          stream.on('close', () => {
            sendRaw('exit', 'Terminal session ended.');
            ws.close();
          });

          if (mode === 'install-engine') {
            stream.write(
              'clear\necho "=== KucitCP: Pure Kucit Engine Installer Ready ==="\necho "File: /tmp/kucit-engine-install.sh"\necho "Run : sudo bash /tmp/kucit-engine-install.sh"\necho ""\n'
            );
          } else if (mode === 'uninstall-engine') {
            stream.write(
              'clear\necho "=== KucitCP: Surgical Kucit Engine Uninstaller Ready ==="\necho "File: /tmp/kucit-engine-uninstall.sh"\necho "Run : sudo bash /tmp/kucit-engine-uninstall.sh"\necho ""\n'
            );
          }
        }
      );
    };

    startShell();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8'));
        if (msg.type === 'input' && sshStream) {
          sshStream.write(msg.data);
        } else if (msg.type === 'resize' && sshStream) {
          sshStream.setWindow(Number(msg.rows) || 32, Number(msg.cols) || 120, 0, 0);
        }
      } catch {
        if (sshStream) sshStream.write(raw.toString('utf8'));
      }
    });

    ws.on('close', () => {
      if (sshStream) {
        try { sshStream.end(); } catch {}
      }
    });
  });

  return wss;
}
