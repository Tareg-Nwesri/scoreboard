import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { startServer, adminAgent, seedEvent, staffLogin, connect, adminCookie, call } from '../helpers.js';

let srv, agent;
beforeAll(async () => {
  srv = await startServer();
  agent = await adminAgent(srv.app);
});
afterAll(() => srv.close());

const pub = async (slug) => (await request(srv.app).get(`/api/live/${slug}/graphics`).expect(200)).body.graphics;
const show = (id, body) => agent.put(`/api/events/${id}/graphics/show`).send(body);

describe('stream graphics', () => {
  it('shows a lower third only while it is on, and hides it when its item is deleted', async () => {
    const { ev } = await seedEvent(agent, { referees: 0 });
    await agent.put(`/api/events/${ev.id}/graphics/lower`).send({ items: [{ id: 'x1', title: 'Sara', subtitle: 'Host' }, { id: 'x2', title: 'Omar' }] }).expect(200);
    expect((await pub(ev.slug)).lower).toBeNull();
    await show(ev.id, { kind: 'lower', on: true, itemId: 'nope' }).expect(400);
    await show(ev.id, { kind: 'lower', on: true, itemId: 'x1' }).expect(200);
    expect((await pub(ev.slug)).lower).toMatchObject({ title: 'Sara', subtitle: 'Host' });
    await agent.put(`/api/events/${ev.id}/graphics/lower`).send({ items: [{ id: 'x2', title: 'Omar' }] }).expect(200);
    expect((await pub(ev.slug)).lower).toBeNull();
  });

  it('keeps one full-screen graphic at a time and leaves the others alone', async () => {
    const { ev } = await seedEvent(agent, { referees: 0 });
    await agent.put(`/api/events/${ev.id}/graphics/feature`).send({ items: [{ id: 'f', title: 'Welcome' }] }).expect(200);
    await agent.put(`/api/events/${ev.id}/graphics/lower`).send({ items: [{ id: 'l', title: 'Sara' }] }).expect(200);
    await show(ev.id, { kind: 'lower', on: true, itemId: 'l' }).expect(200);
    await show(ev.id, { kind: 'lineup', on: true }).expect(200);
    const g = (await show(ev.id, { kind: 'feature', on: true, itemId: 'f' }).expect(200)).body;
    expect([g.lower.on, g.lineup.on, g.feature.on]).toEqual([true, false, true]);
  });

  it('gives the line-up and the numbers of the match on screen', async () => {
    const s = await seedEvent(agent, { referees: 0 });
    await agent.put(`/api/events/${s.ev.id}/teams/${s.a.id}`).send({ name: s.a.name, shortName: 'IJ', color: '#d7263d', roster: 'سارة، سائقة\nOmar, Builder\nLina' }).expect(200);
    await show(s.ev.id, { kind: 'lineup', on: true }).expect(200);
    expect((await pub(s.ev.slug)).lineup).toBeNull(); // nothing on screen yet
    const sock = await connect(srv.url, { cookie: await adminCookie(srv.url), auth: { as: 'admin' } });
    expect((await call(sock, 'match:show', { matchId: s.match.id })).ok).toBe(true);
    sock.close();
    const { lineup } = await pub(s.ev.slug);
    expect(lineup.teams[0].roster).toEqual([{ name: 'سارة', role: 'سائقة' }, { name: 'Omar', role: 'Builder' }, { name: 'Lina', role: null }]);
    expect(lineup.teams[1].roster).toEqual([]);
    // Saving a team without the roster field keeps it.
    await agent.put(`/api/events/${s.ev.id}/teams/${s.a.id}`).send({ name: s.a.name, shortName: 'IJ', color: '#d7263d' }).expect(200);
    expect((await pub(s.ev.slug)).lineup.teams[0].roster).toHaveLength(3);
    await show(s.ev.id, { kind: 'stats', on: true }).expect(200);
    expect((await pub(s.ev.slug)).stats.teams[0]).toMatchObject({ id: s.a.id, rank: 1, wins: 0, points: 0 });
    await agent.put(`/api/events/${s.ev.id}`).send({ showBoardPoints: false }).expect(200);
    expect((await pub(s.ev.slug)).stats.teams[0].points).toBeNull();
  });

  it('lets the operator switch graphics but not edit them, and tells the screens', async () => {
    const s = await seedEvent(agent, { referees: 1 });
    const png = await sharp({ create: { width: 600, height: 200, channels: 3, background: '#f00' } }).png().toBuffer();
    const img = (await agent.post('/api/uploads/image').attach('file', png, 'a.png').expect(201)).body;
    const content = { seconds: 5, items: [{ id: 's', name: 'Acme', imagePath: img.path }] };
    await agent.put(`/api/events/${s.ev.id}/graphics/sponsor`).send(content).expect(200);
    const op = await staffLogin(srv.url, s.op.link);
    const asStaff = (who) => (path, body) => fetch(`${srv.url}/api/events/${s.ev.id}/graphics/${path}`, {
      method: 'PUT', headers: { 'content-type': 'application/json', cookie: who.cookie, 'X-Staff-Id': String(who.staff.id) }, body: JSON.stringify(body),
    });
    const screen = await connect(srv.url);
    await new Promise((r) => screen.emit('join', { room: `event:${s.ev.id}:public` }, r));
    const told = new Promise((r) => screen.on('graphics:changed', r));
    expect((await asStaff(op)('show', { kind: 'sponsor', on: true })).status).toBe(200);
    expect(await told).toEqual({ eventId: s.ev.id });
    screen.close();
    expect((await asStaff(op)('sponsor', content)).status).toBe(403);
    const ref = await staffLogin(srv.url, s.refs[0].link);
    expect((await asStaff(ref)('show', { kind: 'sponsor', on: false })).status).toBe(403);
    await request(srv.app).put(`/api/events/${s.ev.id}/graphics/show`).send({ kind: 'sponsor', on: false }).expect(401);
    expect((await pub(s.ev.slug)).sponsor.items[0].imageUrl).toBe(img.url);
    await agent.put(`/api/events/${s.ev.id}/graphics/sponsor`).send({ seconds: 5, items: [{ id: 's', imagePath: '../x.png' }] }).expect(400);
  });
});

describe('teams from another event', () => {
  it('copies teams with colours and people, and skips names already there', async () => {
    const from = await seedEvent(agent, { referees: 0 });
    await agent.put(`/api/events/${from.ev.id}/teams/${from.a.id}`).send({ name: from.a.name, shortName: 'IJ', color: '#112233', roster: 'Sara' }).expect(200);
    const to = (await agent.post('/api/events').send({ name: 'Next', slug: `next-${from.ev.id}` }).expect(201)).body;
    await agent.post(`/api/events/${to.id}/teams`).send({ name: from.b.name, shortName: 'ME', color: '#445566' }).expect(201);
    expect((await agent.post(`/api/events/${to.id}/teams/copy`).send({ fromEventId: from.ev.id }).expect(200)).body.added).toBe(1);
    const teams = (await agent.get(`/api/events/${to.id}/teams`).expect(200)).body;
    expect(teams.map((x) => [x.name, x.shortName, x.color, x.roster])).toEqual([[from.b.name, 'ME', '#445566', ''], [from.a.name, 'IJ', '#112233', 'Sara']]);
    await agent.post(`/api/events/${to.id}/teams/copy`).send({ fromEventId: 999999 }).expect(404);
  });
});
