// Stream graphics as OBS browser sources, transparent, drawn for 1280 wide and scaled:
//   /overlay/:slug/lower | sponsor | lineup | stats | feature   one graphic each
//   /overlay/:slug/graphics                                     all of them in one source
// ?lang=en overrides the language, ?anim=off turns motion off.
import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useGraphics } from '../hooks/useGraphics.js';
import { useFollowOnAir } from '../hooks/useFollowOnAir.js';
import { useI18n } from '../i18n.js';
import { formatNumber } from '../lib/format.js';
import { themeOf } from '../lib/theme.js';
import Logo from '../components/Logo.jsx';
import '../styles/motion.css';

const OUT_MS = 450;
const DRAW = { lineup: Lineup, stats: Stats, feature: Feature, sponsor: Sponsors, lower: LowerThird }; // back to front
const SMALL = ['sponsor', 'lower'];
const TITLE_CUT = 'polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%)';

export default function GraphicScreen() {
  const { slug, kind } = useParams();
  const known = kind === 'graphics' || Object.hasOwn(DRAW, kind);
  if (!known) return <Navigate to={`/overlay/${slug}`} replace />;
  return <Screen slug={slug} kinds={kind === 'graphics' ? Object.keys(DRAW) : [kind]} />;
}

function Screen({ slug, kinds }) {
  useFollowOnAir(slug);
  const [params] = useSearchParams();
  const data = useGraphics(slug);
  const { setLang } = useI18n();
  const animate = params.get('anim') !== 'off';
  const lang = params.get('lang') ?? data?.event.language;
  useEffect(() => {
    if (lang) setLang(lang, { remember: false });
  }, [lang, setLang]);
  const [scale, setScale] = useState(() => window.innerWidth / 1280);
  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.overflow = 'hidden';
    document.body.style.cursor = 'none';
    const onResize = () => setScale(window.innerWidth / 1280);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  if (!data) return null;
  // A full-screen graphic takes the whole picture: the small ones step aside until it is gone.
  const g = data.graphics;
  const covered = !!(g.lineup || g.stats || g.feature);
  return kinds.map((kind) => <Graphic key={kind} kind={kind} value={covered && SMALL.includes(kind) ? null : g[kind]} event={data.event} scale={scale} animate={animate} />);
}

// What tells one showing of a graphic from the next: a new key plays the exit, then the entrance.
function keyOf(kind, v) {
  if (!v) return null;
  if (kind === 'lower' || kind === 'feature') return v.id;
  if (v.teams) return v.teams.map((x) => x.id).join('-');
  return 'on';
}

function Graphic({ kind, value, event, scale, animate }) {
  const key = keyOf(kind, value);
  const [shown, setShown] = useState(key);
  const last = useRef(value);
  if (value && key === shown) last.current = value; // while leaving, keep drawing the old one
  useEffect(() => {
    if (key === shown) return undefined;
    const id = setTimeout(() => setShown(key), animate && shown ? OUT_MS : 0);
    return () => clearTimeout(id);
  }, [key, shown, animate]);
  if (!shown || !last.current) return null;
  const Draw = DRAW[kind];
  return (
    <div key={shown} className={`${animate ? '' : 'ov-anim-off '}ov-${key === shown ? 'in' : 'out'}`}
      style={{ position: 'fixed', top: 0, left: 0, inlineSize: 1280, blockSize: 720, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      <Draw value={last.current} event={event} th={themeOf(event)} />
    </div>
  );
}

// Sits above the lower bar, so both can be on together.
function LowerThird({ value, th }) {
  const { lang } = useI18n();
  const cut = lang === 'ar' ? 'polygon(0 0,100% 0,100% 100%,18px 100%)' : 'polygon(0 0,100% 0,calc(100% - 18px) 100%,0 100%)';
  return (
    <div className="gfx-lower" style={{ position: 'absolute', insetInlineStart: 56, insetBlockEnd: 184, maxInlineSize: 760, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
      <div className="h gfx-lower-name" style={{ background: th.c, clipPath: cut, paddingBlock: '8px 10px', paddingInline: '28px 46px', fontSize: 38, lineHeight: 1.3, maxInlineSize: '100%' }}><bdi>{value.title}</bdi></div>
      {value.subtitle && <div className="gfx-lower-sub" style={{ background: th.a, clipPath: cut, paddingBlock: '6px 8px', paddingInline: '28px 42px', fontSize: 21, fontWeight: 600, lineHeight: 1.4 }}><bdi>{value.subtitle}</bdi></div>}
    </div>
  );
}

function Sponsors({ value }) {
  const item = useRotation(value.items, value.seconds);
  return (
    <div className="ov-title" style={{ position: 'absolute', insetInlineEnd: 40, insetBlockStart: 36, inlineSize: 230, blockSize: 112, background: '#fff', padding: 12 }}>
      <SponsorImage key={item.id} item={item} />
    </div>
  );
}

export function SponsorImage({ item }) {
  return <img className="gfx-fade" src={item.imageUrl} alt={item.name} style={{ display: 'block', inlineSize: '100%', blockSize: '100%', objectFit: 'contain' }} />;
}

// The clock decides whose turn it is, so every source and the venue screen show the same sponsor.
export function useRotation(items, seconds) {
  const turn = () => Math.floor(Date.now() / (seconds * 1000));
  const [n, setN] = useState(turn);
  useEffect(() => {
    setN(turn());
    const id = setInterval(() => setN(turn()), 500);
    return () => clearInterval(id);
  }, [seconds]); // eslint-disable-line react-hooks/exhaustive-deps
  return items[n % items.length];
}

// Full-screen graphics cover the picture (and any scoreboard under them).
function FullScreen({ th, children }) {
  return (
    <>
      <div className="gfx-back" style={{ position: 'absolute', inset: 0, background: th.c, opacity: 0.95 }} />
      <div style={{ position: 'absolute', inset: 0, padding: '44px 60px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>{children}</div>
    </>
  );
}

function Heading({ title, round }) {
  return (
    <div className="ov-title" style={{ alignSelf: 'center', background: '#fff', color: 'var(--ink)', clipPath: TITLE_CUT, padding: '6px 34px 8px' }}>
      <h1 className="h" style={{ margin: 0, fontSize: 24, lineHeight: 1.4 }}>{title}{round && <> · <bdi>{round}</bdi></>}</h1>
    </div>
  );
}

const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minInlineSize: 0 };

function Lineup({ value, event, th }) {
  const { t } = useI18n();
  const most = Math.max(...value.teams.map((x) => x.roster.length));
  const rowH = most > 8 ? 34 : most > 5 ? 44 : 58;
  return (
    <FullScreen th={th}>
      <Heading title={t('gfx.lineup')} round={value.round} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {value.teams.map((tm, i) => {
          const color = i ? th.b : th.a;
          return (
            <div key={tm.id} className={`ov-team-${i ? 'b' : 'a'}`} style={{ minInlineSize: 0 }}>
              <div style={{ background: color, color: '#fff', display: 'flex', alignItems: 'center', gap: 18, padding: '14px 20px' }}>
                <Logo url={tm.logoUrl} text={tm.shortName} size={most ? 76 : 150} color={color} />
                <bdi className="h" style={{ fontSize: 36, lineHeight: 1.2, minInlineSize: 0, overflowWrap: 'anywhere' }}>{tm.name}</bdi>
              </div>
              {tm.roster.map((p, n) => (
                <div key={n} className="ov-lb-row" style={{ '--i': n, background: '#fff', color: 'var(--ink)', blockSize: rowH, marginBlockStart: 4, paddingInline: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                  <bdi className="h" style={{ ...oneLine, fontSize: rowH * 0.46 }}>{p.name}</bdi>
                  {p.role && <bdi style={{ ...oneLine, fontSize: Math.max(15, rowH * 0.34), fontWeight: 600, color: 'var(--muted)', flex: 'none', maxInlineSize: '45%' }}>{p.role}</bdi>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <EventName event={event} />
    </FullScreen>
  );
}

function Stats({ value, event, th }) {
  const { t } = useI18n();
  const [a, b] = value.teams;
  const d = event.digits;
  // [label, team A, team B, lower number is better]
  const rows = [
    [t('spot.rank'), a.rank, b.rank, true],
    ...(a.points == null ? [] : [[t('spot.points'), a.points, b.points]]),
    [t('gfx.played'), a.played, b.played, null],
    [t('spot.wins'), a.wins, b.wins],
    [t('gfx.koWins'), a.koWins, b.koWins],
  ];
  const side = (tm, i) => (
    <div className={`ov-team-${i ? 'b' : 'a'}`} style={{ background: i ? th.b : th.a, color: '#fff', padding: '16px 20px', display: 'flex', flexDirection: i ? 'row-reverse' : 'row', alignItems: 'center', gap: 18, minInlineSize: 0 }}>
      <Logo url={tm.logoUrl} text={tm.shortName} size={88} color={i ? th.b : th.a} />
      <bdi className="h" style={{ fontSize: 34, lineHeight: 1.2, textAlign: i ? 'end' : 'start', minInlineSize: 0, overflowWrap: 'anywhere' }}>{tm.name}</bdi>
    </div>
  );
  const cell = (v, wins, color) => (
    <div className="num" style={{ fontSize: 42, lineHeight: 1, display: 'grid', placeItems: 'center', background: wins ? color : 'transparent', color: wins ? '#fff' : 'var(--ink)' }}>{formatNumber(v, d)}</div>
  );
  return (
    <FullScreen th={th}>
      <Heading title={t('gfx.stats')} round={value.round} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>{side(a, 0)}{side(b, 1)}</div>
      {rows.map(([label, x, y, low], n) => {
        const cmp = low === null ? 0 : (x - y) * (low ? -1 : 1);
        return (
          <div key={label} className="ov-lb-row" style={{ '--i': n, background: '#fff', color: 'var(--ink)', display: 'grid', gridTemplateColumns: '1fr 300px 1fr', blockSize: 66, marginBlockStart: 4 }}>
            {cell(x, cmp > 0, th.a)}
            <div style={{ display: 'grid', placeItems: 'center', fontSize: 21, fontWeight: 600 }}>{label}</div>
            {cell(y, cmp < 0, th.b)}
          </div>
        );
      })}
      <EventName event={event} />
    </FullScreen>
  );
}

function EventName({ event }) {
  return <div className="gfx-fade" style={{ textAlign: 'center', color: '#fff', fontWeight: 600, fontSize: 18, marginBlockStart: 16 }}><bdi>{event.name}</bdi></div>;
}

function Feature({ value, event, th }) {
  const words = (
    <div style={{ minInlineSize: 0, textAlign: value.imageUrl ? 'start' : 'center' }}>
      {event.logoUrl && <Logo url={event.logoUrl} size={84} style={{ background: 'transparent', marginInline: value.imageUrl ? 0 : 'auto', marginBlockEnd: 18 }} />}
      <h1 className="h ov-win-name" style={{ margin: 0, fontSize: value.title.length > 36 ? 50 : 68, lineHeight: 1.2, overflowWrap: 'anywhere' }}><bdi>{value.title}</bdi></h1>
      {value.text && <p className="ov-win-kicker" style={{ margin: '18px 0 0', fontSize: 28, lineHeight: 1.5, whiteSpace: 'pre-line' }}><bdi>{value.text}</bdi></p>}
    </div>
  );
  return (
    <FullScreen th={th}>
      <div style={{ color: '#fff', display: 'grid', gridTemplateColumns: value.imageUrl ? '1fr 1fr' : '1fr', gap: 48, alignItems: 'center' }}>
        {words}
        {value.imageUrl && <img className="ov-win-logo" src={value.imageUrl} alt="" style={{ inlineSize: '100%', blockSize: 560, objectFit: 'contain' }} />}
      </div>
    </FullScreen>
  );
}
