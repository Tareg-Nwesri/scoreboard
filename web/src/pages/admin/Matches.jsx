import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { get, post } from '../../lib/api.js';
import { sendAction } from '../../lib/actions.js';
import { useI18n } from '../../i18n.js';
import { useToast } from '../../hooks/useToast.js';
import { formatNumber } from '../../lib/format.js';
import { Field, Page, ErrorLine } from '../../components/Field.jsx';

export default function Matches() {
  const { event, socket, reloadEvent } = useOutletContext();
  const { t } = useI18n();
  const nav = useNavigate();
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ teamAId: '', teamBId: '', roundLabel: '', minutes: '', scorerMode: '' });
  const [err, setErr] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(() => event && get(`/events/${event.id}/matches`).then(setList), [event]);
  useEffect(() => {
    load();
  }, [load]);
  if (!event) return <p className="muted">{t('app.loading')}</p>;
  const teams = Object.fromEntries(event.teams.map((x) => [x.id, x]));

  const create = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await post(`/events/${event.id}/matches`, {
        teamAId: Number(form.teamAId), teamBId: Number(form.teamBId), roundLabel: form.roundLabel || null,
        ...(form.minutes ? { timerLengthMs: Math.round(Number(form.minutes) * 60000) } : {}),
        ...(form.scorerMode ? { scorerMode: form.scorerMode } : {}),
      });
      setForm({ ...form, teamAId: '', teamBId: '' });
      load();
    } catch (ex) {
      setErr(ex);
    }
  };
  const action = async (name, m) => {
    const ack = await sendAction(socket, name, { matchId: m.id });
    if (!ack?.ok) return showToast(ack?.error?.message ?? t(`errors.${ack?.error?.code}`));
    await load();
    if (name === 'match:show') {
      await reloadEvent();
      nav('/admin');
    }
  };

  return (
    <Page title={t('matches.title')}>
      {event.teams.length < 2 ? <div className="card muted">{t('matches.needTeams')}</div> : (
        <form className="card row" onSubmit={create} style={{ alignItems: 'flex-end' }}>
          <Field label={t('matches.teamA')} style={{ flex: '1 1 180px' }}>
            <select className="in" value={form.teamAId} onChange={(e) => setForm({ ...form, teamAId: e.target.value })} required>
              <option value="" />
              {event.teams.map((x) => <option key={x.id} value={x.id} disabled={String(x.id) === form.teamBId}>{x.name}</option>)}
            </select>
          </Field>
          <Field label={t('matches.teamB')} style={{ flex: '1 1 180px' }}>
            <select className="in" value={form.teamBId} onChange={(e) => setForm({ ...form, teamBId: e.target.value })} required>
              <option value="" />
              {event.teams.map((x) => <option key={x.id} value={x.id} disabled={String(x.id) === form.teamAId}>{x.name}</option>)}
            </select>
          </Field>
          <Field label={t('matches.round')} style={{ flex: '1 1 140px' }}><input className="in" value={form.roundLabel} onChange={(e) => setForm({ ...form, roundLabel: e.target.value })} maxLength={40} /></Field>
          <Field label={t('matches.length')} style={{ flex: '0 1 130px' }}><input className="in" type="number" step="0.5" min="0.5" placeholder={String(event.timerDefaultMs / 60000)} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /></Field>
          <Field label={t('matches.mode')} style={{ flex: '1 1 180px' }}>
            <select className="in" value={form.scorerMode} onChange={(e) => setForm({ ...form, scorerMode: e.target.value })}>
              <option value="">{t(`modes.${event.scorerMode}`)}</option>
              {['single', 'shared', 'separate'].filter((m) => m !== event.scorerMode).map((m) => <option key={m} value={m}>{t(`modes.${m}`)}</option>)}
            </select>
          </Field>
          <button className="btn">{t('matches.new')}</button>
          <ErrorLine error={err} t={t} />
        </form>
      )}
      <section className="card scroll-x">
        {list.length === 0 && <div className="muted">{t('matches.empty')}</div>}
        <table className="tbl">
          <thead><tr><th>{t('matches.order')}</th><th>{t('matches.round')}</th><th>{t('matches.teamA')}</th><th>{t('matches.teamB')}</th><th /><th>{t('matches.result')}</th><th /></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id} style={{ opacity: m.status === 'cancelled' ? 0.45 : 1 }}>
                <td className="num">{formatNumber(m.orderNo, event.digits)}</td>
                <td><bdi>{m.roundLabel}</bdi></td>
                <td style={{ color: 'var(--red-ink)', fontWeight: 600 }}><bdi>{teams[m.teamAId]?.name}</bdi></td>
                <td style={{ color: 'var(--blue-ink)', fontWeight: 600 }}><bdi>{teams[m.teamBId]?.name}</bdi></td>
                <td><span className="pill">{t(`status.${m.status}`)}</span></td>
                <td className="small">{m.status === 'finished' ? (m.winnerTeamId ? <><bdi>{teams[m.winnerTeamId]?.name}</bdi> · {t(`win.${m.winMethod}`)}</> : t('win.draw')) : ''}</td>
                <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                  {m.status === 'scheduled' && <button type="button" className="btn btn-sm" onClick={() => action('match:show', m)}>{t('matches.show')}</button>}{' '}
                  {['scheduled', 'on_screen'].includes(m.status) && <button type="button" className="btn-ghost btn-sm" onClick={() => confirm(t('matches.cancel') + '?') && action('match:cancel', m)}>{t('matches.cancel')}</button>}{' '}
                  {!['scheduled', 'cancelled'].includes(m.status) && <Link to={`/admin/history/${m.id}`} className="small">{t('matches.history')}</Link>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {toast && <div className="toast" role="alert">{toast}</div>}
    </Page>
  );
}
