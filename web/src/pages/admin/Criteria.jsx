import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { post, put, del } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { Field, Page, ErrorLine } from '../../components/Field.jsx';

const empty = { name: '', minPoints: 0, maxPoints: 5, sortOrder: 0 };

export default function Criteria() {
  const { event, reloadEvent } = useOutletContext();
  const { t } = useI18n();
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState(null);
  if (!event) return <p className="muted">{t('app.loading')}</p>;

  const saveMode = async (patch) => {
    setErr(null);
    try {
      await put(`/events/${event.id}`, patch);
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };
  const save = async (e) => {
    e.preventDefault();
    setErr(null);
    const body = { name: form.name, minPoints: Number(form.minPoints), maxPoints: Number(form.maxPoints), sortOrder: Number(form.sortOrder) || 0 };
    try {
      if (editId) await put(`/events/${event.id}/criteria/${editId}`, body);
      else await post(`/events/${event.id}/criteria`, { ...body, sortOrder: event.criteria.length });
      setForm(empty);
      setEditId(null);
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };
  const remove = async (c) => {
    if (!confirm(`${t('app.delete')}: ${c.name}?`)) return;
    try {
      await del(`/events/${event.id}/criteria/${c.id}`);
      await reloadEvent();
    } catch (ex) {
      setErr(ex);
    }
  };

  return (
    <Page title={t('criteria.title')}>
      <section className="card row" style={{ alignItems: 'flex-end' }}>
        <h2 style={{ margin: 0, fontSize: 16, flexBasis: '100%' }}>{t('criteria.modeTitle')}</h2>
        <Field label={t('modes.criteria') + ' / ' + t('modes.counter')} style={{ flex: '1 1 200px' }}>
          <select className="in" value={event.pointsMode} onChange={(e) => saveMode({ pointsMode: e.target.value })}>
            <option value="criteria">{t('modes.criteria')}</option>
            <option value="counter">{t('modes.counter')}</option>
          </select>
        </Field>
        <Field label={t('matches.mode')} style={{ flex: '1 1 240px' }}>
          <select className="in" value={event.scorerMode} onChange={(e) => saveMode({ scorerMode: e.target.value })}>
            {['single', 'shared', 'separate'].map((m) => <option key={m} value={m}>{t(`modes.${m}`)}</option>)}
          </select>
        </Field>
        <Field label={t('matches.combine')} style={{ flex: '1 1 240px' }}>
          <select className="in" value={event.combineMethod} disabled={event.scorerMode !== 'separate'} onChange={(e) => saveMode({ combineMethod: e.target.value })}>
            {['sum', 'average', 'none'].map((m) => <option key={m} value={m}>{t(`modes.${m}`)}</option>)}
          </select>
        </Field>
      </section>

      {event.pointsMode === 'counter' ? (
        <div className="card muted">{t('criteria.counterNote')}</div>
      ) : (
        <>
          <form className="card row" onSubmit={save} style={{ alignItems: 'flex-end' }}>
            <Field label={t('criteria.name')} style={{ flex: '2 1 200px' }}><input className="in" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={40} /></Field>
            <Field label={t('criteria.min')} style={{ flex: '0 0 110px' }}><input className="in" type="number" min="0" value={form.minPoints} onChange={(e) => setForm({ ...form, minPoints: e.target.value })} required /></Field>
            <Field label={t('criteria.max')} style={{ flex: '0 0 110px' }}><input className="in" type="number" min="1" value={form.maxPoints} onChange={(e) => setForm({ ...form, maxPoints: e.target.value })} required /></Field>
            {editId && <Field label={t('criteria.order')} style={{ flex: '0 0 90px' }}><input className="in" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>}
            <button className="btn">{editId ? t('app.save') : t('criteria.new')}</button>
            {editId && <button type="button" className="btn-ghost" onClick={() => { setEditId(null); setForm(empty); }}>{t('app.cancel')}</button>}
          </form>
          <section className="card">
            {event.criteria.length === 0 && <div className="muted">{t('criteria.empty')}</div>}
            <table className="tbl">
              <tbody>
                {event.criteria.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}><bdi>{c.name}</bdi></td>
                    <td dir="ltr" className="num" style={{ textAlign: 'end' }}>{c.minPoints} – {c.maxPoints}</td>
                    <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditId(c.id); setForm({ name: c.name, minPoints: c.minPoints, maxPoints: c.maxPoints, sortOrder: c.sortOrder }); }}>{t('app.edit')}</button>{' '}
                      <button type="button" className="btn-ghost btn-sm" onClick={() => remove(c)}>{t('app.delete')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      <ErrorLine error={err} t={t} />
    </Page>
  );
}
