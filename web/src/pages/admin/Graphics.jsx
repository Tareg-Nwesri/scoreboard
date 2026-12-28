// Stream graphics: prepare lower thirds, sponsors and feature cards, switch them, and copy their OBS links.
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { get, put } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { useGraphicsControl } from '../../hooks/useGraphics.js';
import { useToast } from '../../hooks/useToast.js';
import { Field, Page } from '../../components/Field.jsx';
import GraphicsSwitches from '../../components/GraphicsSwitches.jsx';
import ImageUpload from '../../components/LogoUpload.jsx';
import { LinkRow } from './Settings.jsx';
import { ObsPreview } from './LiveControl.jsx';

const newId = () => Math.random().toString(36).slice(2, 12);
const LINKS = ['lower', 'sponsor', 'lineup', 'stats', 'feature'];

export default function Graphics() {
  const { event, socket } = useOutletContext();
  const { t } = useI18n();
  if (!event) return <p className="muted">{t('app.loading')}</p>;
  return <Editor key={event.id} event={event} socket={socket} />;
}

function Editor({ event, socket }) {
  const { t } = useI18n();
  const [graphics, setGraphics] = useGraphicsControl(event.id, socket);
  const [toast, showToast] = useToast();
  // Links follow the on-air event when this is it; otherwise they name this event.
  const [onAir, setOnAir] = useState(false);
  useEffect(() => {
    get('/settings/on-air').then((s) => setOnAir(s.event?.id === event.id)).catch(() => {});
  }, [event.id]);
  if (!graphics) return <p className="muted">{t('app.loading')}</p>;

  const save = async (kind, content) => {
    try {
      setGraphics(await put(`/events/${event.id}/graphics/${kind}`, content));
      return true;
    } catch (e) {
      showToast(t(`errors.${e.code}`));
      return false;
    }
  };
  const slug = onAir ? 'current' : event.slug;
  const base = window.location.origin;
  return (
    <Page title={t('gfx.title')}>
      <div className="split">
        <div className="split-main stack" style={{ gap: 16 }}>
          <LowerThirds items={graphics.lower.items} save={(items) => save('lower', { items })} t={t} />
          <Sponsors sponsor={graphics.sponsor} save={(s) => save('sponsor', s)} t={t} />
          <Features items={graphics.feature.items} save={(items) => save('feature', { items })} t={t} />
          <section className="card row" style={{ justifyContent: 'space-between' }}>
            <h2 className="h" style={{ margin: 0, fontSize: 19 }}>{t('gfx.lineup')}</h2>
            <Link to="/admin/teams" style={{ fontWeight: 600 }}>{t('gfx.editRosters')}</Link>
          </section>
        </div>
        <div className="stack set-side" style={{ flex: '1 1 340px', minInlineSize: 0, gap: 16 }}>
          <section className="split-side card stack" style={{ flex: 'none' }}>
            <h2>{t('gfx.switches')}</h2>
            <ObsPreview url={`${base}/overlay/${event.slug}/graphics`} />
            <GraphicsSwitches event={event} graphics={graphics} onChange={setGraphics} onError={showToast} />
          </section>
          <section className="split-side card stack" style={{ flex: 'none' }}>
            <h2>{t('gfx.links')}</h2>
            <div>
              {LINKS.map((k) => <LinkRow key={k} label={t(`gfx.${k}`)} url={`${base}/overlay/${slug}/${k}`} t={t} />)}
              <LinkRow label={t('gfx.all')} url={`${base}/overlay/${slug}/graphics`} t={t} />
              <LinkRow label={t('gfx.venue')} url={`${base}/venue/${slug}`} t={t} />
            </div>
          </section>
        </div>
      </div>
      {toast && <div className="toast" role="alert">{toast}</div>}
    </Page>
  );
}

function RowButtons({ onEdit, onRemove, name, t }) {
  return (
    <span className="row" style={{ gap: 16, flex: 'none' }}>
      <button type="button" className="link-btn" aria-label={`${t('app.edit')}: ${name}`} onClick={onEdit}>{t('app.edit')}</button>
      <button type="button" className="link-btn" aria-label={`${t('app.delete')}: ${name}`} style={{ color: 'var(--red-ink)' }} onClick={onRemove}>{t('app.delete')}</button>
    </span>
  );
}

// A saved list with one form that adds, or edits the row whose Edit was pressed.
function useListForm(items, save, empty) {
  const [form, setForm] = useState(empty);
  const reset = () => setForm(empty);
  const submit = async (e) => {
    e.preventDefault();
    const { imageUrl, ...item } = form;
    const exists = items.some((x) => x.id === form.id);
    const next = exists ? items.map((x) => (x.id === form.id ? item : x)) : [...items, { ...item, id: newId() }];
    if (await save(next)) reset();
  };
  const remove = async (id) => {
    if (await save(items.filter((x) => x.id !== id)) && form.id === id) reset();
  };
  return { form, setForm, submit, remove, reset, editing: !!form.id };
}

function LowerThirds({ items, save, t }) {
  const f = useListForm(items, save, { title: '', subtitle: '' });
  const set = (k) => (e) => f.setForm({ ...f.form, [k]: e.target.value });
  return (
    <section className="card stack">
      <h2 className="h" style={{ margin: 0, fontSize: 19 }}>{t('gfx.lower')}</h2>
      <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={f.submit}>
        <Field label={t('gfx.name')} style={{ flex: '1 1 180px' }}><input className="in" value={f.form.title} onChange={set('title')} maxLength={60} required /></Field>
        <Field label={t('gfx.subtitle')} style={{ flex: '1 1 180px' }}><input className="in" value={f.form.subtitle} onChange={set('subtitle')} maxLength={80} /></Field>
        <button className="btn">{t(f.editing ? 'app.save' : 'app.add')}</button>
        {f.editing && <button type="button" className="btn-ghost" onClick={f.reset}>{t('app.cancel')}</button>}
      </form>
      {items.length > 0 && (
        <div>
          {items.map((x) => (
            <div key={x.id} className="row" style={{ flexWrap: 'nowrap', paddingBlock: 10, borderBlockStart: '1px solid var(--line)' }}>
              <span className="grow"><bdi style={{ fontWeight: 700 }}>{x.title}</bdi>{x.subtitle && <> · <bdi className="muted">{x.subtitle}</bdi></>}</span>
              <RowButtons name={x.title} t={t} onEdit={() => f.setForm(x)} onRemove={() => f.remove(x.id)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Sponsors({ sponsor, save, t }) {
  const plain = sponsor.items.map(({ imageUrl, ...x }) => x);
  const [seconds, setSeconds] = useState(sponsor.seconds);
  useEffect(() => setSeconds(sponsor.seconds), [sponsor.seconds]);
  const saveSeconds = async () => {
    const n = Math.min(120, Math.max(3, Math.round(Number(seconds)) || sponsor.seconds));
    setSeconds(n);
    if (n !== sponsor.seconds) await save({ seconds: n, items: plain });
  };
  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 className="h" style={{ margin: 0, fontSize: 19 }}>{t('gfx.sponsors')}</h2>
        <div className="row">
          {sponsor.items.length > 1 && (
            <label className="row small" style={{ gap: 8 }}>{t('gfx.seconds')}
              <input className="in" type="number" min="3" max="120" style={{ inlineSize: 76 }} value={seconds} onChange={(e) => setSeconds(e.target.value)} onBlur={saveSeconds} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            </label>
          )}
          <ImageUpload kind="image" label={t('gfx.addSponsor')} preview={false} onChange={(imagePath) => save({ seconds: sponsor.seconds, items: [...plain, { id: newId(), name: '', imagePath }] })} />
        </div>
      </div>
      {sponsor.items.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 12 }}>
          {sponsor.items.map((x) => (
            <div key={x.id} style={{ border: '1px solid var(--line-2)', padding: 10, display: 'grid', gap: 8 }}>
              <img src={x.imageUrl} alt="" style={{ inlineSize: '100%', blockSize: 72, objectFit: 'contain' }} />
              <button type="button" className="link-btn" style={{ color: 'var(--red-ink)' }} onClick={() => save({ seconds: sponsor.seconds, items: plain.filter((y) => y.id !== x.id) })}>{t('app.delete')}</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Features({ items, save, t }) {
  const plain = items.map(({ imageUrl, ...x }) => x);
  const f = useListForm(plain, save, { title: '', text: '', imagePath: null });
  const set = (k) => (e) => f.setForm({ ...f.form, [k]: e.target.value });
  return (
    <section className="card stack">
      <h2 className="h" style={{ margin: 0, fontSize: 19 }}>{t('gfx.features')}</h2>
      <form className="stack" onSubmit={f.submit}>
        <Field label={t('gfx.headline')}><input className="in" value={f.form.title} onChange={set('title')} maxLength={80} required /></Field>
        <Field label={t('gfx.text')}><textarea className="in" rows={2} style={{ paddingBlock: 10 }} value={f.form.text} onChange={set('text')} maxLength={300} /></Field>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <ImageUpload kind="image" label={t('gfx.image')} value={f.form.imagePath} onChange={(imagePath) => f.setForm((x) => ({ ...x, imagePath }))} />
          <div className="row">
            {f.editing && <button type="button" className="btn-ghost" onClick={f.reset}>{t('app.cancel')}</button>}
            <button className="btn">{t(f.editing ? 'app.save' : 'app.add')}</button>
          </div>
        </div>
      </form>
      {items.length > 0 && (
        <div>
          {items.map((x) => (
            <div key={x.id} className="row" style={{ flexWrap: 'nowrap', paddingBlock: 10, borderBlockStart: '1px solid var(--line)' }}>
              {x.imageUrl && <img src={x.imageUrl} alt="" style={{ inlineSize: 72, blockSize: 44, objectFit: 'cover', flex: 'none' }} />}
              <bdi className="grow" style={{ fontWeight: 700 }}>{x.title}</bdi>
              <RowButtons name={x.title} t={t} onEdit={() => f.setForm(plain.find((y) => y.id === x.id))} onRemove={() => f.remove(x.id)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
