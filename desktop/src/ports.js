// Is a port free? Listening alone isn't enough: Windows lets two programs share a port when one
// listens on 127.0.0.1 and the other on every address, so also check that nobody answers.
import net from 'node:net';

const answers = (port, host) =>
  new Promise((resolve) => {
    const s = net.connect({ port, host, timeout: 500 });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('timeout', () => { s.destroy(); resolve(false); });
    s.once('error', () => resolve(false));
  });

const canListen = (port) =>
  new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '0.0.0.0', () => s.close(() => resolve(true)));
  });

export async function isFree(port) {
  const [v4, v6] = await Promise.all([answers(port, '127.0.0.1'), answers(port, '::1')]);
  return !v4 && !v6 && canListen(port);
}

export async function nextFree(port) {
  for (let p = port; p < port + 50; p++) if (await isFree(p)) return p;
  throw new Error(`No free port from ${port} to ${port + 49}`);
}
