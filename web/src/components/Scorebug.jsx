// Slim lower bar (1920 x 120 area): short names, totals, timer.
import Clock from './Clock.jsx';
import Logo from './Logo.jsx';
import { formatNumber } from '../lib/format.js';
import { themeOf } from '../lib/theme.js';
import { useI18n } from '../i18n.js';

export default function Scorebug({ match, event, onZero }) {
  const { t, lang } = useI18n();
  const th = themeOf(event);
  const d = event?.digits;
  const rtl = lang === 'ar';
  const total = (tm) => (tm.total == null ? (tm.cardsWon != null ? formatNumber(tm.cardsWon, d) : '–') : formatNumber(tm.total, d));
  const clipA = rtl ? 'polygon(24px 0,100% 0,100% 100%,0 100%)' : 'polygon(0 0,calc(100% - 24px) 0,100% 100%,0 100%)';
  const clipB = rtl ? 'polygon(0 0,100% 0,calc(100% - 24px) 100%,0 100%)' : 'polygon(0 0,100% 0,100% 100%,24px 100%)';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#fff' }}>
      <div style={{ background: '#fff', color: 'var(--ink)', padding: '2px 26px', clipPath: 'polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%)', display: 'flex', gap: 14, alignItems: 'baseline' }}>
        <Clock timer={match.timer} offset={match._offset} digits={d} style={{ fontSize: 30 }} warnColor="var(--red)" onZero={onZero} />
        <span style={{ fontWeight: 600, fontSize: 14 }}>{match.koPending ? t('public.koReview') : match.round ? <bdi>{match.round}</bdi> : null}</span>
      </div>
      <div style={{ display: 'flex', blockSize: 64 }}>
        <div style={{ inlineSize: 420, background: th.a, clipPath: clipA, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 12, paddingInline: '30px 16px' }}>
          <span className="h" style={{ fontSize: 30, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><bdi>{match.teamA.name}</bdi></span>
          <Logo url={match.teamA.logoUrl} text={match.teamA.shortName} size={44} color={th.a} />
        </div>
        <div className="num" style={{ inlineSize: 92, background: th.c, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 46, borderBlockEnd: `5px solid ${th.a}` }}>{total(match.teamA)}</div>
        <div className="num" style={{ inlineSize: 92, background: th.c, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 46, borderBlockEnd: `5px solid ${th.b}`, borderInlineStart: '1px solid var(--ink-2)' }}>{total(match.teamB)}</div>
        <div style={{ inlineSize: 420, background: th.b, clipPath: clipB, display: 'flex', alignItems: 'center', gap: 12, paddingInline: '16px 30px' }}>
          <Logo url={match.teamB.logoUrl} text={match.teamB.shortName} size={44} color={th.b} />
          <span className="h" style={{ fontSize: 30, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><bdi>{match.teamB.name}</bdi></span>
        </div>
      </div>
      <div style={{ background: th.c, padding: '3px 18px', fontFamily: 'var(--font-head)', fontSize: 18, fontWeight: 600 }}><bdi>{event?.name}</bdi></div>
    </div>
  );
}
