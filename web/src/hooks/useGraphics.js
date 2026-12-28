import { useCallback, useEffect, useState } from 'react';
import { get } from '../lib/api.js';
import { createSocket } from '../lib/socket.js';

// Stream graphics for OBS and the venue screen: only what is showing now. Refetched when a graphic is
// switched, another match goes on screen, or the day's numbers change.
export function useGraphics(slug) {
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    const res = await fetch(`/api/live/${encodeURIComponent(slug)}/graphics`, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    setData(d);
    return d;
  }, [slug]);
  useEffect(() => {
    let alive = true;
    let socket = null;
    const refresh = () => alive && load().catch(() => {});
    const start = () => load()
      .then((d) => {
        if (!alive || socket) return;
        socket = createSocket({});
        socket.joinRoom(`event:${d.event.id}:public`, {}, refresh);
        for (const ev of ['graphics:changed', 'screen:changed', 'leaderboard:changed', 'event:state']) socket.on(ev, refresh);
      })
      .catch(() => {});
    start();
    // Covers a missed notice, and a source opened before the server was up.
    const poll = setInterval(() => (socket ? refresh() : start()), 30_000);
    return () => {
      alive = false;
      clearInterval(poll);
      socket?.close();
    };
  }, [load]);
  return data;
}

// The admin's and operator's view: all saved content and what is on.
export function useGraphicsControl(eventId, socket) {
  const [graphics, setGraphics] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => get(`/events/${eventId}/graphics`).then((g) => alive && setGraphics(g)).catch(() => {});
    load();
    const onChange = (p) => p.eventId === eventId && load();
    socket?.on('graphics:changed', onChange);
    socket?.on('connect', load);
    return () => {
      alive = false;
      socket?.off('graphics:changed', onChange);
      socket?.off('connect', load);
    };
  }, [eventId, socket]);
  return [graphics, setGraphics];
}
