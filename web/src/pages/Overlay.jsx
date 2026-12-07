// OBS browser source, 1920 x 1080, transparent. ?layout=full|bar fixes the layout; without it the
// operator's switch (full / bar / hidden) decides. ?lang=en overrides the event language.
import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { usePublic } from '../hooks/usePublic.js';
import { useI18n } from '../i18n.js';
import FaceOffBoard, { BOARD_WIDTH } from '../components/FaceOffBoard.jsx';
import Scorebug from '../components/Scorebug.jsx';
import WinnerCard from '../components/WinnerCard.jsx';
import { buzz } from '../lib/buzzer.js';
import { themeOf } from '../lib/theme.js';

export default function Overlay() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const { live, match } = usePublic(slug, 'overlay');
  const { setLang } = useI18n();
  const [showWinner, setShowWinner] = useState(false);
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
  if (!live || !match) return null;
  const layout = params.get('layout') ?? live.event.overlayLayout ?? 'full';
  if (layout === 'hidden') return null;
  const th = themeOf(live.event);

  if (layout === 'bar') {
    return (
      <div style={{ position: 'fixed', insetInline: 0, insetBlockEnd: 24 * scale, display: 'flex', justifyContent: 'center' }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
          {showWinner ? <div style={{ minInlineSize: 640 }}><WinnerCard match={match} event={live.event} compact /></div> : <Scorebug match={match} event={live.event} onZero={onZero} />}
        </div>
      </div>
    );
  }
  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${scale})`, display: 'flex', flexDirection: 'column', alignItems: 'center', inlineSize: BOARD_WIDTH }}>
        <div style={{ background: th.c, color: '#fff', padding: '8px 30px 10px', clipPath: 'polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%)' }}>
          <h1 className="h" style={{ margin: 0, fontSize: 24, lineHeight: 1.4 }}><bdi>{live.event.name}</bdi></h1>
        </div>
        {showWinner ? <div style={{ inlineSize: '100%' }}><WinnerCard match={match} event={live.event} /></div> : <FaceOffBoard match={match} event={live.event} onZero={onZero} />}
      </div>
    </div>
  );
}
