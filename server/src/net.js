// The addresses that phones on the same network can open.
import os from 'node:os';
import { config } from './config.js';

// Network cards made by virtual machines, containers and VPNs: phones can't reach these.
const VIRTUAL = /vethernet|vmware|virtualbox|vbox|hyper-v|wsl|docker|^br-|^veth|tailscale|zerotier|hamachi|loopback|^tun|^tap|vpn/i;
const isPrivate = (ip) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

// Best guess first: real cards before virtual ones, home and office ranges before the rest.
export function lanAddresses(interfaces = os.networkInterfaces()) {
  const list = [];
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const a of addresses ?? []) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      list.push({ name, address: a.address, score: (VIRTUAL.test(name) ? 0 : 2) + (isPrivate(a.address) ? 1 : 0) });
    }
  }
  return list.sort((x, y) => y.score - x.score).map(({ name, address }) => ({ name, address }));
}

// The address used in referee and operator links. PUBLIC_URL=auto follows the network this computer
// is on now, so changing Wi-Fi doesn't need a restart. LAN_ADDRESS picks one card when there are several.
export function publicUrl() {
  if (config.PUBLIC_URL !== 'auto') return config.PUBLIC_URL.replace(/\/$/, '');
  const all = lanAddresses().map((a) => a.address);
  const host = all.includes(config.LAN_ADDRESS) ? config.LAN_ADDRESS : (all[0] ?? 'localhost');
  return `http://${host}:${config.PORT}`;
}
