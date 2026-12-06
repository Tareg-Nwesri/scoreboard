import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { post, put, del } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { Field, Page, ErrorLine } from '../../components/Field.jsx';
import LogoUpload from '../../components/LogoUpload.jsx';
import Logo from '../../components/Logo.jsx';

const empty = { name: '', shortName: '', color: '#d7263d', logoPath: null, sortOrder: 0 };

export default function Teams() {
  const { event, reloadEvent } = useOutletContext();
  const { t } = useI18n();
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState(null);
  if (!event) return <p className="muted">{t('app.loading')}</p>;

  const save = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      const body = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      if (editId) await put(`/events/${event.id}/teams/${editId}`, body);
      else await post(`/events/${event.id}/teams`, { ...body, sortOrder: event.teams.length });
      setForm(empty);
      setEditId(null);
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };
  const edit = (tm) => {
    setEditId(tm.id);
    setForm({ name: tm.name, shortName: tm.shortName, color: tm.color, logoPath: tm.logoPath, sortOrder: tm.sortOrder });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const remove = async (tm) => {
    if (!confirm(`${t('app.delete')}: ${tm.name}?`)) return;
    try {
      await del(`/events/${event.id}/teams/${tm.id}`);
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };

  return (
    <Page title={t('teams.title')} actions={<span className="muted">{t('teams.count', { n: event.teams.length })}</span>}>
      <form className="card row" onSubmit={save} style={{ alignItems: 'flex-end' }}>
        <Field label={t('teams.name')} style={{ flex: '2 1 220px' }}><input className="in" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} /></Field>
        <Field label={t('teams.short')} style={{ flex: '1 1 120px' }}><input className="in" dir="ltr" value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value.toUpperCase() })} required maxLength={6} /></Field>
        <Field label={t('teams.color')} style={{ flex: '0 0 90px' }}><input className="in" type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} style={{ padding: 2 }} /></Field>
        {editId && <Field label={t('teams.order')} style={{ flex: '0 0 90px' }}><input className="in" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>}
        <Field label={t('teams.logo')} style={{ flex: '2 1 260px' }}><LogoUpload value={form.logoPath} text={form.shortName} onChange={(logoPath) => setForm({ ...form, logoPath })} /></Field>
        <button className="btn">{editId ? t('app.save') : t('teams.new')}</button>
        {editId && <button type="button" className="btn-ghost" onClick={() => { setEditId(null); setForm(empty); }}>{t('app.cancel')}</button>}
        <ErrorLine error={err} t={t} />
      </form>
      <section className="card scroll-x">
        {event.teams.length === 0 && <div className="muted">{t('teams.empty')}</div>}
        <table className="tbl">
          <tbody>
            {event.teams.map((tm) => (
              <tr key={tm.id}>
                <td style={{ inlineSize: 64 }}><Logo url={tm.logoUrl} text={tm.shortName} size={44} color={tm.color} style={{ border: `3px solid ${tm.color}` }} /></td>
                <td style={{ fontWeight: 600 }}><bdi>{tm.name}</bdi></td>
                <td dir="ltr" className="muted">{tm.shortName}</td>
                <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => edit(tm)}>{t('app.edit')}</button>{' '}
                  <button type="button" className="btn-ghost btn-sm" onClick={() => remove(tm)}>{t('app.delete')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
