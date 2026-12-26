import net from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isFree, nextFree } from '../src/ports.js';

test('a port used only on this computer counts as taken, and the next one is offered', async () => {
  const other = net.createServer();
  await new Promise((r) => other.listen(0, '127.0.0.1', r));
  const { port } = other.address();
  assert.equal(await isFree(port), false);
  assert.ok((await nextFree(port)) > port);
  await new Promise((r) => other.close(r));
  assert.equal(await isFree(port), true);
});
