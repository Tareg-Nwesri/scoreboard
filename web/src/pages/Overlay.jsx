// OBS browser source, 1920 x 1080, transparent. ?layout=full|bar fixes the layout; without it the
// operator's switch (full / bar / hidden) decides. ?lang=en overrides the event language.
// Motion (styles/motion.css): the graphic animates in on load, on a new match, when the operator's
// switch shows it, and when OBS puts the source on air (after ?enterDelay= ms, default 450 = the
// stingers' transition point). It animates out before the operator's switch hides or changes it.
// ?anim=off turns all motion off.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { usePublic } from '../hooks/usePublic.js';
import { useI18n } from '../i18n.js';
import FaceOffBoard, { BOARD_WIDTH } from '../components/FaceOffBoard.jsx';
import Scorebug from '../components/Scorebug.jsx';
import WinnerCard from '../components/WinnerCard.jsx';
import { buzz } from '../lib/buzzer.js';
import { themeOf } from '../lib/theme.js';
import '../styles/motion.css';

const OUT_MS = 450;

// Keeps the old layout on screen while its exit plays, then shows the new one (which enters).
function usePresence(target, animate) {
  const [shown, setShown] = useState(target);
  const [phase, setPhase] = useState('in');
  useEffect(() => {
    if (target === shown) {
      setPhase('in');
      return undefined;
    }
    if (!animate || shown === 'hidden') {
      setShown(target);
      setPhase('in');
      return undefined;
    }
    setPhase('out');
    const id = setTimeout(() => {
      setShown(target);
      setPhase('in');
    }, OUT_MS);
    return () => clearTimeout(id);
  }, [target, shown, animate]);
  return [shown, phase];
}

// OBS tells a Browser source when it goes on or off air. Off air: hide at once. On air: stay hidden
// for delayMs (the stinger still covers the screen), then play the entrance.
function useObsEntrance(delayMs) {
  const [onAir, setOnAir] = useState(true);
  const [entry, setEntry] = useState(0);
  useEffect(() => {
    let timer;
    const on = (e) => {
      const shown = e.detail?.visible ?? e.detail?.active;
      clearTimeout(timer);
      setOnAir(false);
      if (shown) {
        timer = setTimeout(() => {
          setEntry((n) => n + 1);
          setOnAir(true);
        }, delayMs);
      }
    };
    window.addEventListener('obsSourceVisibleChanged', on);
    window.addEventListener('obsSourceActiveChanged', on);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('obsSourceVisibleChanged', on);
      window.removeEventListener('obsSourceActiveChanged', on);
    };
  }, [delayMs]);
  return [onAir, entry];
}

export default function Overlay() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const { live, match } = usePublic(slug, 'overlay');
  const { setLang } = useI18n();
  const [showWinner, setShowWinner] = useState(false);
  const animate = params.get('anim') !== 'off';
  const [onAir, obsEntry] = useObsEntrance(animate ? Number(params.get('enterDelay') ?? 450) || 0 : 0);
  // While the exit plays after the match leaves the screen, keep drawing the last one.
  const lastMatch = useRef(null);
  if (match) lastMatch.current = match;
  // The graphics are drawn for a 1280-wide screen (the mockup) and scaled to the real width,
  // so 1920 x 1080 in OBS gives exactly the mockup's proportions at 1.5x.
  const [scale, setScale] = useState(() => window.innerWidth / 1280);
  useEffect(() => {
    const onResize = () => setScale(window.innerWidth / 1280);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.overflow = 'hidden';
    document.body.style.cursor = 'none';
  }, []);
  const lang = params.get('lang') ?? live?.event.language;
  useEffect(() => {
    if (lang) setLang(lang, { remember: false });
  }, [lang, setLang]);

  // The winner card shows for 10 seconds after the finish.
  const finishedKey = match?.status === 'finished' ? `${match.matchId}:${match.winnerTeamId}` : null;
  useEffect(() => {
    if (!finishedKey) return undefined;
    setShowWinner(true);
    const id = setTimeout(() => setShowWinner(false), 10_000);
    return () => clearTimeout(id);
  }, [finishedKey]);

  const onZero = useCallback(() => buzz(), []);
  const target = live && match ? (params.get('layout') ?? live.event.overlayLayout ?? 'full') : 'hidden';
  const [layout, phase] = usePresence(target, animate);
  const shownMatch = match ?? lastMatch.current;
  if (!live || !shownMatch || layout === 'hidden') return null;
  const th = themeOf(live.event);
  const fx = `${animate ? '' : 'ov-anim-off '}ov-${phase}${onAir ? '' : ' ov-wait'}`;
  const fxKey = `${layout}:${shownMatch.matchId}:${obsEntry}`;

  if (layout === 'bar') {
    return (
      <div key={fxKey} className={fx} style={{ position: 'fixed', insetInline: 0, insetBlockEnd: 24 * scale, display: 'flex', justifyContent: 'center' }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
          {showWinner ? <div className="ov-winner" style={{ minInlineSize: 640 }}><WinnerCard match={shownMatch} event={live.event} compact /></div> : <Scorebug match={shownMatch} event={live.event} onZero={onZero} />}
        </div>
      </div>
    );
  }
  return (
    <div key={fxKey} className={fx} style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${scale})`, display: 'flex', flexDirection: 'column', alignItems: 'center', inlineSize: BOARD_WIDTH }}>
        <div className="ov-title" style={{ background: th.c, color: '#fff', padding: '8px 30px 10px', clipPath: 'polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%)' }}>
          <h1 className="h" style={{ margin: 0, fontSize: 24, lineHeight: 1.4 }}><bdi>{live.event.name}</bdi></h1>
        </div>
        {showWinner ? <div className="ov-winner" style={{ inlineSize: '100%' }}><WinnerCard match={shownMatch} event={live.event} /></div> : <FaceOffBoard match={shownMatch} event={live.event} onZero={onZero} />}
      </div>
    </div>
  );
}
