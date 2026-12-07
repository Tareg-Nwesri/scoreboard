import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { post, put, del } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { Page, ErrorLine } from '../../components/Field.jsx';

const empty = { name: '', minPoints: 0, maxPoints: 5 };
const DESC = { single: 'descSingle', shared: 'descShared', separate: 'descSeparate' };

export default function Criteria() {
  const { event, reloadEvent } = useOutletContext();
  const { t } = useI18n();
  const [form, setForm] = useState(empty);
  const [previewId, setPreviewId] = useState(null);
  const [err, setErr] = useState(null);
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
  const saveMode = (patch) => run(() => put(`/events/${event.id}`, patch));
  const add = (e) => {
    e.preventDefault();
    run(async () => {
      await post(`/events/${event.id}/criteria`, { name: form.name, minPoints: Number(form.minPoints), maxPoints: Number(form.maxPoints), sortOrder: event.criteria.length });
      setForm(empty);
    });
  };
  // Inline edit: saved when the field loses focus and the value changed.
  const saveField = (c, key, raw) => {
    const value = key === 'name' ? raw.trim() : Number(raw);
    if (value === c[key] || value === '') return;
    run(() => put(`/events/${event.id}/criteria/${c.id}`, { name: c.name, minPoints: c.minPoints, maxPoints: c.maxPoints, sortOrder: c.sortOrder, [key]: value }));
  };
  const remove = (c) => confirm(`${t('app.delete')}: ${c.name}?`) && run(() => del(`/events/${event.id}/criteria/${c.id}`));
  const preview = event.criteria.find((c) => c.id === previewId) ?? event.criteria[0];

  return (
    <Page title={t('criteria.titleLong')}>
      <section className="card stack">
        <h2 style={{ margin: 0, fontSize: 17 }}>{t('criteria.who')}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
          {['single', 'shared', 'separate'].map((m) => {
            const on = event.scorerMode === m;
            return (
              <button key={m} type="button" aria-pressed={on} onClick={() => !on && saveMode({ scorerMode: m })} style={{ textAlign: 'start', padding: '16px 18px', border: on ? '2px solid var(--ink)' : '1px solid var(--line-2)', background: on ? '#f2f3f5' : '#fff', fontWeight: 400, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch' }}>
                <span className="h" style={{ fontSize: 21 }}>{t(`modes.${m}`)}</span>
                <span className="small muted">{t(`criteria.${DESC[m]}`)}</span>
              </button>
            );
          })}
        </div>
        {event.scorerMode === 'separate' && (
          <div role="radiogroup" className="row" style={{ gap: 18 }}>
            <b>{t('criteria.combineBy')}</b>
            {['sum', 'average', 'none'].map((m) => (
              <label key={m} className="check" style={{ minBlockSize: 0 }}>
                <input type="radio" name="combine" checked={event.combineMethod === m} onChange={() => saveMode({ combineMethod: m })} />{t(`modes.${m}`)}
              </label>
            ))}
          </div>
        )}
        <div className="row" style={{ gap: 18 }}>
          <b>{t('criteria.pointsType')}:</b>
          {['criteria', 'counter'].map((m) => (
            <label key={m} className="check" style={{ minBlockSize: 0 }}>
              <input type="radio" name="points" checked={event.pointsMode === m} onChange={() => saveMode({ pointsMode: m })} />{t(`modes.${m}`)}
            </label>
          ))}
        </div>
      </section>

      {event.pointsMode === 'counter' ? (
        <div className="card muted">{t('criteria.counterNote')}</div>
      ) : (
        <div className="split">
          <section className="split-main card stack">
            <h2 style={{ margin: 0, fontSize: 17 }}>{t('criteria.list')}</h2>
            <div className="scroll-x">
              <table className="tbl">
                <thead><tr><th>{t('criteria.name')}</th><th>{t('criteria.min')}</th><th>{t('criteria.max')}</th><th /></tr></thead>
                <tbody>
                  {event.criteria.map((c) => (
                    <tr key={`${c.id}:${c.name}:${c.minPoints}:${c.maxPoints}`} onFocus={() => setPreviewId(c.id)} style={{ background: preview?.id === c.id ? '#fafbfc' : undefined }}>
                      <td><input className="in" aria-label={t('criteria.name')} defaultValue={c.name} maxLength={40} onBlur={(e) => saveField(c, 'name', e.target.value)} /></td>
                      <td style={{ inlineSize: 100 }}><input className="in" aria-label={t('criteria.min')} type="number" min="0" dir="ltr" defaultValue={c.minPoints} onBlur={(e) => saveField(c, 'minPoints', e.target.value)} /></td>
                      <td style={{ inlineSize: 100 }}><input className="in" aria-label={t('criteria.max')} type="number" min="1" dir="ltr" defaultValue={c.maxPoints} onBlur={(e) => saveField(c, 'maxPoints', e.target.value)} /></td>
                      <td style={{ inlineSize: 80, textAlign: 'end' }}><button type="button" className="btn-ghost btn-sm" onClick={() => remove(c)}>{t('app.delete')}</button></td>
                    </tr>
                  ))}
                  <tr>
                    <td><input className="in" form="add-crit" placeholder={t('criteria.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={40} /></td>
                    <td><input className="in" form="add-crit" type="number" min="0" dir="ltr" value={form.minPoints} onChange={(e) => setForm({ ...form, minPoints: e.target.value })} required /></td>
                    <td><input className="in" form="add-crit" type="number" min="1" dir="ltr" value={form.maxPoints} onChange={(e) => setForm({ ...form, maxPoints: e.target.value })} required /></td>
                    <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}><button className="btn btn-sm" form="add-crit">{t('criteria.add')}</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <form id="add-crit" onSubmit={add} hidden />
            {event.criteria.length === 0 && <div className="muted">{t('criteria.empty')}</div>}
            <ErrorLine error={err} t={t} />
          </section>
          <aside className="split-side card stack" style={{ borderBlockStart: 0 }}>
            <h2 style={{ fontSize: 17 }}>{t('criteria.preview')}</h2>
            {preview && <PhonePreview c={preview} t={t} />}
            <div className="small muted">{t('criteria.previewNote')}</div>
          </aside>
        </div>
      )}
    </Page>
  );
}

function PhonePreview({ c, t }) {
  const values = [];
  for (let v = c.minPoints; v <= c.maxPoints && values.length < 11; v++) values.push(v);
  const pick = values[Math.floor(values.length * 0.7)];
  return (
    <div style={{ background: '#f2f3f5', padding: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBlockEnd: 10 }}>
        <span className="h" style={{ fontSize: 18 }}><bdi>{c.name}</bdi></span>
        <span className="small muted">{t('criteria.range', { min: c.minPoints, max: c.maxPoints })}</span>
      </div>
      <div dir="ltr" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(values.length, 6)},1fr)`, gap: 4 }}>
        {values.map((v) => (
          <span key={v} className="num" style={{ blockSize: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, background: v === pick ? 'var(--red)' : '#fff', color: v === pick ? '#fff' : 'var(--ink)', border: v === pick ? 0 : '1px solid var(--line-2)' }}>{v}</span>
        ))}
      </div>
    </div>
  );
}
