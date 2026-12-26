// The desktop app's own window: password-free sign-in, and automatic addresses for phone links.
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import request from 'supertest';
import { startServer, adminAgent } from '../helpers.js';
import { config } from '../../src/config.js';
import { lanAddresses, publicUrl } from '../../src/net.js';

let s;
beforeAll(async () => { s = await startServer(); });
afterAll(() => s.close());
afterEach(() => Object.assign(config, { DESKTOP_TOKEN: '', PUBLIC_URL: 'http://localhost:5173', LAN_ADDRESS: '' }));

test('the desktop sign-in does not exist unless the desktop app started the server', async () => {
  await request(s.app).post('/api/auth/desktop').expect(404);
  await request(s.app).post('/api/auth/desktop').set('x-desktop-token', '').expect(404);
});

test('only the right token signs in, and only that session can set a password without the old one', async () => {
  config.DESKTOP_TOKEN = 'the-token';
  await request(s.app).post('/api/auth/desktop').set('x-desktop-token', 'wrong').expect(404);

  const browser = await adminAgent(s.app);
  expect((await browser.get('/api/auth/me')).body.desktop).toBe(false);
  await browser.post('/api/auth/password').send({ current: '', next: 'new-pass-123' }).expect(401);

  const win = request.agent(s.app);
  await win.post('/api/auth/desktop').set('x-desktop-token', 'the-token').expect(204);
  expect((await win.get('/api/auth/me')).body).toMatchObject({ role: 'admin', desktop: true });
  await win.post('/api/auth/password').send({ current: '', next: 'new-pass-123' }).expect(204);
  await request(s.app).post('/api/auth/login').send({ username: 'admin', password: 'new-pass-123' }).expect(204);
});

const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }];

test('real network cards come before virtual ones; unusable addresses are left out', () => {
  const list = lanAddresses({
    'vEthernet (WSL)': v4('172.20.0.1'), 'VirtualBox Host-Only': v4('192.168.56.1'), Loopback: v4('127.0.0.1', true),
    'Ethernet 2': v4('169.254.3.4'), 'Wi-Fi': v4('192.168.1.20'),
  });
  expect(list.map((a) => a.address)).toEqual(['192.168.1.20', '172.20.0.1', '192.168.56.1']);
});

test('PUBLIC_URL=auto uses this computer\'s address, or the chosen card while it is connected', () => {
  config.PUBLIC_URL = 'auto';
  const [first] = lanAddresses();
  expect(publicUrl()).toBe(`http://${first?.address ?? 'localhost'}:${config.PORT}`);
  config.LAN_ADDRESS = '10.99.99.99';
  expect(publicUrl()).toBe(`http://${first?.address ?? 'localhost'}:${config.PORT}`);
});
