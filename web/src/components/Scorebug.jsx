// Slim lower bar (mockup "scorebug", drawn at 1280-wide screen size; the overlay scales it).
import Clock from './Clock.jsx';
import Logo from './Logo.jsx';
import { formatNumber } from '../lib/format.js';
import { themeOf } from '../lib/theme.js';
import { useI18n } from '../i18n.js';
import { totalText } from './FaceOffBoard.jsx';

const SLANT = 22;
const RIGHT_OUTER = `polygon(0 0,100% 0,calc(100% - ${SLANT}px) 100%,0 100%)`;
const LEFT_OUTER = `polygon(0 0,100% 0,100% 100%,${SLANT}px 100%)`;

export default function Scorebug({ match, event, onZero }) {
  const { t, lang } = useI18n();
  const th = themeOf(event);
  const d = event?.digits;
  const rtl = lang === 'ar';
  const matchNo = t('referee.title', { n: formatNumber(match.orderNo, d) }).split('·')[0].trim();

  // Logo on the inner side next to the scores, name outwards.
  const panel = (tm, a) => (
    <div style={{ inlineSize: 380, background: a ? th.a : th.b, clipPath: a === rtl ? RIGHT_OUTER : LEFT_OUTER, display: 'flex', alignItems: 'center', gap: 12, flexDirection: a ? 'row-reverse' : 'row', justifyContent: 'flex-start', paddingInline: a ? `${SLANT + 14}px 16px` : `16px ${SLANT + 14}px` }}>
      <Logo url={tm.logoUrl} text={tm.shortName} size={40} color={a ? th.a : th.b} />
      <span className="h" style={{ fontSize: 26, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', minInlineSize: 0 }}><bdi>{tm.name}</bdi></span>
    </div>
  );
  const score = (tm, color, divider) => (
    <div className="num" style={{ inlineSize: 84, background: th.c, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, lineHeight: 1, borderBlockEnd: `4px solid ${color}`, borderInlineStart: divider ? '1px solid var(--ink-2)' : 0 }}>
      {totalText(tm, d)}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#fff' }}>
      <div style={{ background: '#fff', color: 'var(--ink)', padding: '8px 22px 6px', borderStartStartRadius: 10, borderStartEndRadius: 10, display: 'flex', gap: 14, alignItems: 'center' }}>
        <Clock timer={match.timer} offset={match._offset} digits={d} style={{ fontSize: 28, lineHeight: 1 }} warnColor="var(--red)" onZero={onZero} />
        <span style={{ fontWeight: 700, fontSize: 13 }}>
          {match.koPending ? <span style={{ color: 'var(--red)' }}>{t('public.koReview')}</span> : <>{match.round && <><bdi>{match.round}</bdi> · </>}{matchNo}</>}
        </span>
      </div>
      <div style={{ display: 'flex', blockSize: 60 }}>
        {panel(match.teamA, true)}
        {score(match.teamA, th.a, false)}
        {score(match.teamB, th.b, true)}
        {panel(match.teamB, false)}
      </div>
      {event?.name && <div style={{ background: th.c, padding: '6px 18px', fontWeight: 600, fontSize: 17 }}><bdi>{event.name}</bdi></div>}
    </div>
  );
}
