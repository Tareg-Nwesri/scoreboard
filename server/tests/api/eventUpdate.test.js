import { it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, adminAgent } from '../helpers.js';

let srv, agent;
beforeAll(async () => {
  srv = await startServer();
  agent = await adminAgent(srv.app);
});
afterAll(() => srv.close());

it('an event update changes only the fields that were sent', async () => {
  const set = { language: 'en', digits: 'arabic', pointsMode: 'counter', scorerMode: 'separate', combineMethod: 'average', showLiveScores: false, timerDefaultMs: 90_000 };
  const ev = (await agent.post('/api/events').send({ name: 'Cup', slug: 'keep-me', ...set }).expect(201)).body;
  const after = (await agent.put(`/api/events/${ev.id}`).send({ name: 'Cup 2' }).expect(200)).body;
  expect(after).toMatchObject({ ...set, name: 'Cup 2' });
  // New events still get the defaults.
  expect((await agent.post('/api/events').send({ name: 'Plain', slug: 'plain-one' }).expect(201)).body).toMatchObject({ language: 'ar', scorerMode: 'single' });
});
