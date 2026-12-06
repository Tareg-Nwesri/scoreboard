import Logo from './Logo.jsx';
import { useI18n } from '../i18n.js';
import { themeOf } from '../lib/theme.js';

export default function WinnerCard({ match, event, compact = false }) {
  const { t } = useI18n();
  const th = themeOf(event);
  const winner = match.winnerTeamId === match.teamA.id ? match.teamA : match.winnerTeamId === match.teamB.id ? match.teamB : null;
  const color = winner === match.teamA ? th.a : winner === match.teamB ? th.b : th.c;
  return (
    <div style={{ background: color, color: '#fff', padding: compact ? '14px 18px' : '24px 48px', display: 'flex', alignItems: 'center', gap: 20, animation: 'sb-pop .4s ease-out' }}>
      <style>{'@keyframes sb-pop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}'}</style>
      {winner && <Logo url={winner.logoUrl} text={winner.shortName} size={compact ? 56 : 110} color={color} />}
      <div>
        <div style={{ fontWeight: 600, fontSize: compact ? 15 : 22, opacity: 0.9 }}>{winner ? t(`win.${match.winMethod ?? 'points'}`) : ''}</div>
        <div className="h" style={{ fontSize: compact ? 28 : 64, lineHeight: 1.1 }}>
          {winner ? <bdi>{winner.name}</bdi> : t('win.draw')}
        </div>
      </div>
    </div>
  );
}
