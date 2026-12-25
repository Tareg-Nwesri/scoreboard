import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { startServer, adminAgent, seedEvent } from '../helpers.js';

let srv, agent;
beforeAll(async () => {
  srv = await startServer();
  agent = await adminAgent(srv.app);
});
afterAll(() => srv.close());

describe('team on screen', () => {
  it('shows a picked team on the live feed and clears it', async () => {
    const s = await seedEvent(agent, { referees: 0 });
    await agent.put(`/api/events/${s.ev.id}/spotlight`).send({ teamId: s.b.id }).expect(204);
    let live = (await request(srv.app).get(`/api/live/${s.ev.slug}`).expect(200)).body;
    expect(live.event.spotlightTeamId).toBe(s.b.id);
    expect(live.spotlight.name).toBe(s.b.name);
    await agent.put(`/api/events/${s.ev.id}/spotlight`).send({ teamId: 999999 }).expect(400);
    await request(srv.app).put(`/api/events/${s.ev.id}/spotlight`).send({ teamId: s.a.id }).expect(401);
    await agent.put(`/api/events/${s.ev.id}/spotlight`).send({ teamId: null }).expect(204);
    live = (await request(srv.app).get(`/api/live/${s.ev.slug}`).expect(200)).body;
    expect(live.spotlight).toBeNull();
  });
});
