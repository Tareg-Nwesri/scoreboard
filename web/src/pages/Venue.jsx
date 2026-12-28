// Venue screen (/venue/:slug) for a TV, projector or LED wall in the hall: fills the whole screen, not
// transparent. The match with a big clock and score; the winner for 15 s; then the leaderboard and the
// next match. Drawn at 1280 x 720 and scaled to fit. It ignores the OBS switches.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { usePublic } from '../hooks/usePublic.js';
import { useGraphics } from '../hooks/useGraphics.js';
import { useLeaderboard } from '../hooks/useLeaderboard.js';
import { useFollowOnAir } from '../hooks/useFollowOnAir.js';
import { useI18n } from '../i18n.js';
import { buzz } from '../lib/buzzer.js';
import { formatNumber } from '../lib/format.js';
import { themeOf } from '../lib/theme.js';
import Clock from '../components/Clock.jsx';
import Logo from '../components/Logo.jsx';
import { totalText } from '../components/FaceOffBoard.jsx';
import { LeaderboardPanel } from './Board.jsx';
import { SponsorImage, useRotation } from './GraphicScreen.jsx';

const WINNER_MS = 15_000;

export default function Venue() {
  const { slug } = useParams();
  useFollowOnAir(slug);
  const [params] = useSearchParams();
  const { live, match } = usePublic(slug);
  const gfx = useGraphics(slug);
  const { data: board } = useLeaderboard(slug);
  const { t, lang, setLang } = useI18n();
  const wantLang = params.get('lang') ?? live?.event.language;
  useEffect(() => {
    if (wantLang) setLang(wantLang, { remember: false });
  }, [wantLang, setLang]);

  const fit = () => Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const [scale, setScale] = useState(fit);
  useEffect(() => {
    const onResize = () => setScale(fit());
    window.addEventListener('resize', onResize);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = '';
    };
  }, []);

  const finishedKey = match?.status === 'finished' ? `${match.matchId}:${match.winnerTeamId}` : null;
  const [doneKey, setDoneKey] = useState(null);
  useEffect(() => {
    if (!finishedKey) return undefined;
    const id = setTimeout(() => setDoneKey(finishedKey), WINNER_MS);
    return () => clearTimeout(id);
  }, [finishedKey]);
  const onZero = useCallback(() => buzz(), []);

  if (!live) return <div style={{ position: 'fixed', inset: 0, background: 'var(--ink)' }} />;
  const th = themeOf(live.event);
  const showMatch = match && !(finishedKey && doneKey === finishedKey);
  const sponsor = gfx?.graphics.sponsor;
  const next = live.upcoming[0];
  return (
    <div style={{ position: 'fixed', inset: 0, background: th.c, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ inlineSize: 1280, blockSize: 720, flex: 'none', transform: `scale(${scale})`, display: 'flex', flexDirection: 'column' }}>
        {showMatch ? <VenueMatch match={match} event={live.event} th={th} onZero={onZero} /> : (
          <div style={{ flex: 1, minBlockSize: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {board && <div style={{ flex: 'none', transform: `scale(${sponsor || next ? 0.84 : 0.98})` }}><LeaderboardPanel data={board} t={t} lang={lang} /></div>}
          </div>
        )}
        {sponsor ? <SponsorStrip sponsor={sponsor} /> : !showMatch && next && <NextMatch next={next} t={t} />}
      </div>
      <FullScreenButton t={t} />
    </div>
  );
}

function VenueMatch({ match, event, th, onZero }) {
  const { t } = useI18n();
  const d = event.digits;
  const finished = match.status === 'finished';
  const note = match.koPending ? t('public.koReview') : match.status === 'judging' ? t('public.refereeCheck')
    : finished ? (match.winnerTeamId ? t(`win.${match.winMethod ?? 'points'}`) : t('win.draw')) : match.round;
  const urgent = match.koPending || match.status === 'judging';
  const team = (tm, color) => {
    const won = finished && match.winnerTeamId === tm.id;
    const lost = finished && match.winnerTeamId && !won;
    return (
      <div style={{ background: color, opacity: lost ? 0.35 : 1, transition: 'opacity .4s', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '16px 20px', minInlineSize: 0, textAlign: 'center' }}>
        <Logo url={tm.logoUrl} text={tm.shortName} size={132} color={color} />
        <div className="h" style={{ fontSize: 40, lineHeight: 1.2, minBlockSize: 96, display: 'grid', placeItems: 'center' }}>
          <bdi style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{tm.name}</bdi>
        </div>
        <div className="num" style={{ fontSize: 210, lineHeight: 1 }}>{totalText(tm, d)}</div>
        <div className="h" style={{ fontSize: 28, lineHeight: 1, padding: '10px 28px 14px', background: '#fff', color, visibility: won ? 'visible' : 'hidden' }}>{t('win.winner')}</div>
      </div>
    );
  };
  return (
    <div style={{ flex: 1, minBlockSize: 0, color: '#fff', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px minmax(0,1fr)' }}>
      {team(match.teamA, th.a)}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly', padding: '24px 16px', textAlign: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          {event.logoUrl && <Logo url={event.logoUrl} size={110} style={{ background: 'transparent' }} />}
          <bdi className="h" style={{ fontSize: 26, lineHeight: 1.3 }}>{event.name}</bdi>
        </div>
        <Clock timer={match.timer} offset={match._offset} digits={d} style={{ fontSize: 112, lineHeight: 1 }} onZero={onZero} />
        <div>
          {note && <div className="h" style={{ fontSize: 28, lineHeight: 1.3, padding: '6px 18px 8px', background: urgent ? 'var(--red)' : 'transparent' }}><bdi>{note}</bdi></div>}
          <div style={{ fontSize: 20, color: 'var(--muted-2)', fontWeight: 600 }}>{t('gfx.match', { n: formatNumber(match.orderNo, d) })}</div>
        </div>
      </div>
      {team(match.teamB, th.b)}
    </div>
  );
}

const strip = { flex: 'none', blockSize: 104, background: '#fff', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' };

// Up to five sponsors fit side by side; with more, they take turns.
function SponsorStrip({ sponsor }) {
  const first = useRotation(sponsor.items, sponsor.seconds);
  const at = sponsor.items.indexOf(first);
  const list = sponsor.items.length <= 5 ? sponsor.items : [0, 1, 2, 3, 4].map((i) => sponsor.items[(at + i) % sponsor.items.length]);
  return (
    <div style={{ ...strip, gap: 44, padding: '14px 40px' }}>
      {list.map((x) => <div key={x.id} style={{ flex: '0 1 200px', blockSize: '100%', minInlineSize: 0 }}><SponsorImage item={x} /></div>)}
    </div>
  );
}

function NextMatch({ next, t }) {
  const name = (tm) => <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Logo url={tm.logoUrl} text={tm.shortName} size={56} color="#fff" style={{ background: tm.logoUrl ? '#fff' : tm.color }} /><bdi className="h" style={{ fontSize: 28 }}>{tm.name}</bdi></span>;
  return (
    <div style={{ ...strip, gap: 26 }}>
      <span style={{ fontSize: 22, fontWeight: 600, color: 'var(--muted)' }}>{t('gfx.next')}</span>
      {name(next.teamA)}
      <span style={{ fontSize: 20, fontWeight: 600 }}>{t('app.vs')}</span>
      {name(next.teamB)}
    </div>
  );
}

// Shows when the mouse moves; pressing it also lets the browser play the end-of-time buzzer.
function FullScreenButton({ t }) {
  const [show, setShow] = useState(true);
  const timer = useRef(null);
  useEffect(() => {
    const wake = () => {
      setShow(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShow(false), 3000);
    };
    wake();
    window.addEventListener('pointermove', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);
  useEffect(() => {
    document.body.style.cursor = show ? '' : 'none';
    return () => {
      document.body.style.cursor = '';
    };
  }, [show]);
  // Keep the screen awake (browsers allow it only on https or localhost).
  useEffect(() => {
    let lock = null;
    const ask = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, []);
  const toggle = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
  return (
    <button type="button" onClick={toggle} style={{ position: 'fixed', insetBlockStart: 16, insetInlineEnd: 16, opacity: show ? 1 : 0, transition: 'opacity .3s' }}>{t('gfx.fullScreen')}</button>
  );
}
