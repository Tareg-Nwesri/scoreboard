// Start-up: migrate, make sure an admin exists, start Express + Socket.IO, re-arm timers.
import http from 'node:http';
import os from 'node:os';
import { config } from './config.js';
import { getKnex } from './db/knex.js';
import { ensureAdmin } from './db/seed.js';
import { createApp } from './app.js';
import { createRealtime } from './realtime/index.js';
import { restoreTimers } from './services/timer.js';
import { startMirror, stopMirror } from './services/mirror.js';
import { startPublicMirror } from './services/publicMirror.js';

const knex = getKnex();
await knex.migrate.latest();
const admin = await ensureAdmin(knex, { username: config.ADMIN_USERNAME, password: config.ADMIN_PASSWORD });
if (admin?.generatedPassword) {
  console.log(`First admin created: ${admin.username} / ${admin.generatedPassword}  (change it in Settings)`);
}

// The addresses to print at startup: this computer, then every network
// card's IPv4 address that other devices on the network can open.
function addressLines(host, port) {
  const anyHost = !host || host === '0.0.0.0' || host === '::';
  if (!anyHost) return [`  Address:  http://${host}:${port}`];
  const lines = [`  This PC:  http://localhost:${port}`];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family === 'IPv4' && !a.internal) lines.push(`  Network:  http://${a.address}:${port}   (${name})`);
    }
  }
  if (lines.length === 1) lines.push('  Network:  no network connection found');
  return lines;
}

const { app, sessionMiddleware } = createApp();
const server = http.createServer(app);
createRealtime(server, sessionMiddleware);
const armed = await restoreTimers();
startMirror();
startPublicMirror();

server.listen(config.PORT, config.HOST, () => {
  console.log(`Scoreboard is running (${config.DB_CLIENT}); ${armed} running timer(s) restored`);
  for (const line of addressLines(config.HOST, config.PORT)) console.log(line);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close();
    stopMirror().catch(() => {});
    knex.destroy().finally(() => process.exit(0));
  });
}
