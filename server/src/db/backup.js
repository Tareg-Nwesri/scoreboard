// SQLite backup / restore that is safe while the server runs (uses SQLite's online backup).
//   node src/db/backup.js                 -> <data>/backups/scoreboard-<time>.db (+ uploads copy), keeps the newest 48
//   node src/db/backup.js restore <dir>   -> loads <dir>/scoreboard.db (+ -wal) and <dir>/uploads into this install
// In Docker:  docker compose exec scoreboard node src/db/backup.js
import { backup, restore } from './backupFiles.js';

const [cmd, arg] = process.argv.slice(2);
(cmd === 'restore' ? restore(arg ?? '/import') : backup().then((file) => console.log(`backup ok: ${file}`))).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
