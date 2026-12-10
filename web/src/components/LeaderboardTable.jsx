// Leaderboard rows in the face-off look: black rank block, team colour edge, logo, name,
// small W/D/L columns and a black points block (red for the leader).
import Logo from './Logo.jsx';
import { formatNumber } from '../lib/format.js';
import { useI18n } from '../i18n.js';

export default function LeaderboardTable({ rows, digits, size = 'page', max = null, stagger = false }) {
  const { t } = useI18n();
  const big = size === 'obs';
  const small = size === 'compact';
  const h = big ? 56 : small ? 48 : 58;
  const list = max ? rows.slice(0, max) : rows;
  const n = (v) => formatNumber(v, digits);
  const stat = (v, key, strong) => (
    <div style={{ inlineSize: big ? 64 : 46, textAlign: 'center', flex: 'none' }}>
      <div className="num" style={{ fontSize: big ? 24 : 19, lineHeight: 1.1, color: strong ? 'var(--ink)' : 'var(--muted)' }}>{n(v)}</div>
      <div style={{ fontSize: big ? 13 : 11, color: 'var(--muted)', fontWeight: 600 }}>{t(`board.${key}`)}</div>
    </div>
  );
  return (
    <div role="table" aria-label={t('board.title')} style={{ display: 'flex', flexDirection: 'column', gap: big ? 6 : 4 }}>
      {list.map((r, i) => {
        const leader = r.rank === 1 && r.points > 0;
        return (
          <div role="row" key={r.teamId} className={stagger ? 'ov-lb-row' : undefined} style={{ '--i': i, display: 'flex', alignItems: 'stretch', blockSize: h, background: '#fff', boxShadow: big ? '0 2px 0 rgba(0,0,0,.08)' : undefined }}>
            <div role="cell" className="num" style={{ inlineSize: h, flex: 'none', background: 'var(--ink)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: big ? 32 : small ? 22 : 26 }}>{n(r.rank)}</div>
            <div style={{ inlineSize: big ? 8 : 6, flex: 'none', background: r.color }} />
            <div role="cell" style={{ flex: 1, minInlineSize: 0, display: 'flex', alignItems: 'center', gap: big ? 14 : 10, paddingInline: big ? 16 : 10 }}>
              <Logo url={r.logoUrl} text={r.shortName} size={big ? 44 : small ? 32 : 38} color="#fff" style={{ background: r.logoUrl ? '#fff' : r.color }} />
              <span className="h" style={{ fontSize: big ? 28 : small ? 17 : 21, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><bdi>{r.name}</bdi></span>
            </div>
            {!small && (
              <div role="cell" style={{ display: 'flex', alignItems: 'center', paddingInline: 6 }}>
                {stat(r.played, 'played')}
                {stat(r.wins, 'w', true)}
                {stat(r.draws, 'd')}
                {stat(r.losses, 'l')}
                {size === 'page' && stat(r.koWins, 'koShort')}
              </div>
            )}
            <div role="cell" className="num" style={{ inlineSize: big ? 110 : small ? 64 : 84, flex: 'none', background: leader ? 'var(--red)' : 'var(--ink)', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
              <span style={{ fontSize: big ? 34 : small ? 24 : 30 }}>{n(r.points)}</span>
              {!small && <span style={{ fontSize: big ? 13 : 11, fontFamily: 'var(--font-body)', fontWeight: 600, opacity: 0.75, marginBlockStart: 2 }}>{t('board.points')}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
