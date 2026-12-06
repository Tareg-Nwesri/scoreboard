// Version C "face-off": team A panel, black centre with scores and timer, team B panel.
// Team A is the first child, so in RTL it sits on the right with no extra code.
import Clock from './Clock.jsx';
import Logo from './Logo.jsx';
import { formatNumber } from '../lib/format.js';
import { themeOf } from '../lib/theme.js';
import { useI18n } from '../i18n.js';

export default function FaceOffBoard({ match, event, onZero }) {
  const { t, lang } = useI18n();
  const th = themeOf(event);
  const d = event?.digits;
  const rtl = lang === 'ar';
  // Angled outer ends that mirror with the writing direction.
  const clipStart = rtl ? 'polygon(40px 0,100% 0,100% 100%,0 100%)' : 'polygon(0 0,calc(100% - 40px) 0,100% 100%,0 100%)';
  const clipEnd = rtl ? 'polygon(0 0,100% 0,calc(100% - 40px) 100%,0 100%)' : 'polygon(0 0,100% 0,100% 100%,40px 100%)';
  const crit = match.byCriterion ?? [];
  const team = (tm, side) => (
    <div style={{ flex: 1, background: side === 'a' ? th.a : th.b, clipPath: side === 'a' ? clipStart : clipEnd, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14, paddingInline: side === 'a' ? '68px 28px' : '28px 68px', alignItems: side === 'a' ? 'flex-start' : 'flex-end', color: '#fff', minInlineSize: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexDirection: side === 'a' ? 'row' : 'row-reverse', minInlineSize: 0, maxInlineSize: '100%' }}>
        <Logo url={tm.logoUrl} text={tm.shortName} size={84} color={side === 'a' ? th.a : th.b} />
        <div className="h" style={{ fontSize: 44, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: side === 'a' ? 'start' : 'end' }}><bdi>{tm.name}</bdi></div>
      </div>
      {crit.length > 0 && crit[0].a != null && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: side === 'a' ? 'flex-start' : 'flex-end' }}>
          {crit.map((c) => (
            <span key={c.id} style={{ background: 'rgba(0,0,0,.25)', padding: '4px 10px', fontWeight: 600, fontSize: 17 }}>
              <bdi>{c.name}</bdi> {formatNumber(side === 'a' ? c.a : c.b, d)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
  const total = (tm) => (tm.total == null ? (tm.cardsWon != null ? formatNumber(tm.cardsWon, d) : '–') : formatNumber(tm.total, d));
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', inlineSize: '100%', blockSize: 300 }}>
      {team(match.teamA, 'a')}
      <div style={{ inlineSize: 380, background: th.c, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr auto', color: '#fff', flex: 'none' }}>
        <div className="num" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 130, borderBlockEnd: `6px solid ${th.a}` }}>{total(match.teamA)}</div>
        <div className="num" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 130, borderBlockEnd: `6px solid ${th.b}` }}>{total(match.teamB)}</div>
        <div style={{ gridColumn: '1 / span 2', background: '#fff', color: 'var(--ink)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 18px', gap: 12 }}>
          <Clock timer={match.timer} offset={match._offset} digits={d} style={{ fontSize: 44 }} warnColor="var(--red)" onZero={onZero} />
          <span style={{ fontWeight: 600, fontSize: 16, textAlign: 'end' }}>
            {match.koPending ? <span style={{ color: 'var(--red)' }}>{t('public.koReview')}</span> : <>{match.round && <><bdi>{match.round}</bdi><br /></>}{t('referee.title', { n: formatNumber(match.orderNo, d) }).split('·')[0]}</>}
          </span>
        </div>
      </div>
      {team(match.teamB, 'b')}
    </div>
  );
}
