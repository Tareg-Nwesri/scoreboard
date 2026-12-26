// Start-up: migrate, make sure an admin exists, start Express + Socket.IO, re-arm timers.
// Used by index.js (command line) and by the desktop app.
import http from 'node:http';
import { config } from './config.js';
import { getKnex } from './db/knex.js';
import { ensureAdmin } from './db/seed.js';
import { createApp } from './app.js';
import { createRealtime } from './realtime/index.js';
import { restoreTimers } from './services/timer.js';
import { startMirror, stopMirror } from './services/mirror.js';
import { startPublicMirror } from './services/publicMirror.js';

export async function startScoreboard() {
  const knex = getKnex();
  await knex.migrate.latest();
  const admin = await ensureAdmin(knex, { username: config.ADMIN_USERNAME, password: config.ADMIN_PASSWORD });

  const { app, sessionMiddleware } = createApp();
  const server = http.createServer(app);
  const io = createRealtime(server, sessionMiddleware);
  const armed = await restoreTimers();
  startMirror();
  startPublicMirror();

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, config.HOST, resolve);
  });

  const stop = async () => {
    server.close();
    stopMirror().catch(() => {});
    await knex.destroy();
  };
  return { io, armed, admin, stop };
}
