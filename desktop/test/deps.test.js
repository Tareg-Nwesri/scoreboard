// The app packs server/src with its own copy of the libraries, so the two lists must not drift apart.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const deps = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8')).dependencies;

test('the desktop app has every library the server needs', () => {
  const desktop = deps('../package.json');
  const server = deps('../../server/package.json');
  // better-sqlite3 13 has one ready-made build for Node and Electron alike; 12 would need compiling.
  delete desktop['better-sqlite3'];
  delete server['better-sqlite3'];
  assert.deepEqual(desktop, server);
});
