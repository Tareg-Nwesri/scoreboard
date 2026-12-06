import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { post, put } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { Field, Page, ErrorLine } from '../../components/Field.jsx';

export default function Referees() {
  const { event, reloadEvent, socket } = useOutletContext();
  const { t } = useI18n();
  const [form, setForm] = useState({ name: '', role: 'referee', isHead: false, locale: 'ar' });
  const [shown, setShown] = useState(null); // { id, name, link } shown once
  const [online, setOnline] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('staff:presence', setOnline);
    return () => socket.off('staff:presence', setOnline);
  }, [socket]);
  if (!event) return <p className="muted">{t('app.loading')}</p>;

  const run = async (fn) => {
    setErr(null);
    try {
      await fn();
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };
  const add = (e) => {
    e.preventDefault();
    run(async () => {
      const s = await post(`/events/${event.id}/staff`, form);
      setShown({ id: s.id, name: s.name, link: s.link });
      setForm({ ...form, name: '', isHead: false });
    });
  };
  const newLink = (s) => {
    if (!confirm(t('referees.newLinkConfirm'))) return;
    run(async () => {
      const r = await post(`/events/${event.id}/staff/${s.id}/new-link`);
      setShown({ id: s.id, name: s.name, link: r.link });
    });
  };
  const isOnline = (s) => (online ? online.includes(s.id) : s.online);

  return (
    <Page title={t('referees.title')}>
      <form className="card row" onSubmit={add} style={{ alignItems: 'flex-end' }}>
        <Field label={t('referees.name')} style={{ flex: '2 1 200px' }}><input className="in" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} /></Field>
        <Field label={t('referees.role')} style={{ flex: '1 1 160px' }}>
          <select className="in" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="referee">{t('referees.referee')}</option>
            <option value="operator">{t('referees.operator')}</option>
          </select>
        </Field>
        <Field label={t('referees.language')} style={{ flex: '0 1 130px' }}>
          <select className="in" value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })}>
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </Field>
        {form.role === 'referee' && <label className="check"><input type="checkbox" checked={form.isHead} onChange={(e) => setForm({ ...form, isHead: e.target.checked })} />{t('referees.head')}</label>}
        <button className="btn">{t('referees.new')}</button>
      </form>

      {shown && (
        <section className="card stack" role="status" style={{ border: '2px solid var(--ok)' }}>
          <b><bdi>{shown.name}</bdi></b>
          <div className="small">{t('referees.linkOnce')}</div>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <input className="in" dir="ltr" readOnly value={shown.link} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(shown.link)}>{t('app.copy')}</button>
            <button type="button" className="btn-ghost" onClick={() => setShown(null)}>{t('app.close')}</button>
          </div>
        </section>
      )}
      <ErrorLine error={err} t={t} />

      <section className="card scroll-x">
        <table className="tbl">
          <thead><tr><th>{t('referees.name')}</th><th>{t('referees.role')}</th><th /><th /><th /></tr></thead>
          <tbody>
            {event.staff.map((s) => (
              <tr key={s.id} style={{ opacity: s.isActive ? 1 : 0.5 }}>
                <td style={{ fontWeight: 600 }}><bdi>{s.name}</bdi>{s.isHead && ' ★'}</td>
                <td>{s.role === 'operator' ? t('referees.operator') : t('referees.referee')}</td>
                <td style={{ color: isOnline(s) ? 'var(--ok)' : 'var(--muted)', fontSize: 14 }}>● {isOnline(s) ? t('referees.online') : t('referees.offline')}</td>
                <td>
                  {s.role === 'referee' && (
                    <label className="check" style={{ minBlockSize: 0 }}><input type="checkbox" checked={s.isHead} onChange={(e) => run(() => put(`/events/${event.id}/staff/${s.id}`, { isHead: e.target.checked }))} />{t('referees.head')}</label>
                  )}
                </td>
                <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => newLink(s)}>{t('referees.newLink')}</button>{' '}
                  <button type="button" className="btn-ghost btn-sm" onClick={() => run(() => put(`/events/${event.id}/staff/${s.id}`, { isActive: !s.isActive }))}>{s.isActive ? t('referees.disable') : t('referees.enable')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
