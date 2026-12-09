// Admin frame: top bar with the event name and sections, the chosen event, one admin socket.
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { get, post } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { useSocket } from '../../hooks/useSocket.js';
import ConnectionBadge from '../../components/ConnectionBadge.jsx';

export default function Layout() {
  const { t, lang, setLang } = useI18n();
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventId, setEventIdState] = useState(() => Number(localStorage.getItem('sb.eventId')) || null);
  const [event, setEvent] = useState(null);
  const { socket, status } = useSocket({ as: 'admin' }, ready);

  useEffect(() => {
    get('/auth/me')
      .then((me) => {
        if (me.role !== 'admin') throw new Error();
        setReady(true);
        return get('/events');
      })
      .then((list) => {
        setEvents(list);
        const active = list.filter((e) => !e.archivedAt);
        if (!active.length) nav('/admin/events', { replace: true });
        else if (!list.some((e) => e.id === eventId)) setEventIdState(active[0].id);
      })
      .catch(() => nav('/admin/login', { replace: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reloadEvent = useCallback(async () => {
    if (!eventId) return;
    try {
      setEvent(await get(`/events/${eventId}`));
    } catch {
      setEvent(null);
    }
  }, [eventId]);
  useEffect(() => {
    reloadEvent();
  }, [reloadEvent]);

  useEffect(() => {
    if (!socket || !eventId) return undefined;
    const room = `event:${eventId}:staff`;
    socket.joinRoom(room);
    const onEvent = (p) => p.event.id === eventId && setEvent((cur) => (cur ? { ...cur, ...p.event, teams: cur.teams.map((tm) => ({ ...tm, ...p.teams.find((x) => x.id === tm.id) })) } : cur));
    const onScreen = ({ matchId }) => setEvent((cur) => (cur ? { ...cur, onScreenMatchId: matchId } : cur));
    socket.on('event:state', onEvent);
    socket.on('screen:changed', onScreen);
    return () => {
      socket.leaveRoom(room);
      socket.off('event:state', onEvent);
      socket.off('screen:changed', onScreen);
    };
  }, [socket, eventId]);

  const setEventId = (id) => {
    localStorage.setItem('sb.eventId', String(id));
    setEventIdState(id);
    nav('/admin');
  };
  const reloadEvents = async () => setEvents(await get('/events'));
  const logout = async () => {
    await post('/auth/logout');
    nav('/admin/login');
  };

  if (!ready) return null;
  const links = [
    ['/admin', 'nav.live', true], ['/admin/matches', 'nav.matches'], ['/admin/teams', 'nav.teams'], ['/admin/criteria', 'nav.criteria'],
    ['/admin/referees', 'nav.referees'], ['/admin/board', 'nav.board'], ['/admin/history', 'nav.history'], ['/admin/settings', 'nav.settings'], ['/admin/events', 'nav.events'],
  ];
  return (
    <div style={{ minBlockSize: '100vh', background: 'var(--bg)' }}>
      <div style={{ background: 'var(--ink)', color: '#fff', padding: '0 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20, minBlockSize: 56 }}>
        <span className="h" style={{ fontSize: 19 }}><bdi>{event?.name ?? t('app.title')}</bdi></span>
        <nav aria-label={t('app.title')} style={{ display: 'flex', flexWrap: 'wrap', gap: 2, flex: 1 }}>
          {links.map(([to, key, end]) => (
            <NavLink key={to} to={to} end={end} style={({ isActive }) => ({ color: isActive ? '#fff' : 'var(--muted-2)', textDecoration: 'none', padding: '16px 10px', display: 'block', fontWeight: isActive ? 600 : 400, borderBlockEnd: isActive ? '3px solid var(--red)' : '3px solid transparent' })}>{t(key)}</NavLink>
          ))}
        </nav>
        <ConnectionBadge status={status} />
        <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} lang={lang === 'ar' ? 'en' : 'ar'} style={{ background: 'transparent', color: 'var(--muted-2)', border: '1px solid #3a3f47', minBlockSize: 34, fontSize: 14, fontWeight: 400 }}>{t('app.switchLang')}</button>
        <button type="button" onClick={logout} style={{ background: 'transparent', color: 'var(--muted-2)', border: 0, minBlockSize: 34, fontSize: 14, fontWeight: 400 }}>{t('nav.logout')}</button>
      </div>
      <div style={{ maxInlineSize: 1240, marginInline: 'auto', padding: 20 }}>
        <Outlet context={{ event, eventId, events, setEventId, reloadEvent, reloadEvents, socket, status, role: 'admin' }} />
      </div>
    </div>
  );
}
