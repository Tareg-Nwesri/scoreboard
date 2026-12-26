// Command-line start: run the server, print the addresses, stop cleanly on Ctrl+C.
import { config } from './config.js';
import { lanAddresses } from './net.js';
import { startScoreboard } from './start.js';

const { armed, admin, stop } = await startScoreboard();
if (admin?.generatedPassword) {
  console.log(`First admin created: ${admin.username} / ${admin.generatedPassword}  (change it in Settings)`);
}

// The addresses to print at startup: this computer, then every address that other devices can open.
function addressLines(host, port) {
  const anyHost = !host || host === '0.0.0.0' || host === '::';
  if (!anyHost) return [`  Address:  http://${host}:${port}`];
  const lines = lanAddresses().map((a) => `  Network:  http://${a.address}:${port}   (${a.name})`);
  return [`  This PC:  http://localhost:${port}`, ...(lines.length ? lines : ['  Network:  no network connection found'])];
}

console.log(`Scoreboard is running (${config.DB_CLIENT}); ${armed} running timer(s) restored`);
for (const line of addressLines(config.HOST, config.PORT)) console.log(line);

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => stop().finally(() => process.exit(0)));
}
