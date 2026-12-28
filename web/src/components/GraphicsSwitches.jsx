// On/off switches for the stream graphics (Live control and the Graphics page).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { put } from '../lib/api.js';
import { useI18n } from '../i18n.js';

const ROWS = ['lower', 'sponsor', 'lineup', 'stats', 'feature'];

export default function GraphicsSwitches({ event, graphics, onChange, onError, canEdit = false }) {
  const { t } = useI18n();
  const [picks, setPicks] = useState({});
  if (!graphics) return null;
  const show = async (kind, on, itemId) => {
    try {
      onChange(await put(`/events/${event.id}/graphics/show`, { kind, on, itemId }));
    } catch (e) {
      onError(t(`errors.${e.code}`));
    }
  };
  return ROWS.map((kind) => {
    const g = graphics[kind];
    const label = t(`gfx.${kind}`);
    const picked = kind === 'lower' || kind === 'feature';
    const empty = g.items && !g.items.length;
    const pick = g.items?.some((x) => x.id === picks[kind]) ? picks[kind] : g.items?.[0]?.id;
    const needsMatch = (kind === 'lineup' || kind === 'stats') && !event.onScreenMatchId;
    const list = picked && !g.on && !empty; // the list gets a line of its own, so its names fit
    let middle = <span className="grow small muted">{needsMatch ? t('gfx.needsMatch') : ''}</span>;
    if (empty) middle = <span className="grow small muted">{canEdit ? <Link to="/admin/graphics">{t('gfx.addFirst')}</Link> : t('app.none')}</span>;
    else if (picked && g.on) middle = <bdi className="grow" style={{ fontWeight: 700, color: 'var(--ok)' }}>{g.items.find((x) => x.id === g.currentId)?.title}</bdi>;
    else if (picked) {
      middle = (
        <select className="in grow" style={{ inlineSize: 0 }} aria-label={label} value={pick} onChange={(e) => setPicks({ ...picks, [kind]: e.target.value })}>
          {g.items.map((x) => <option key={x.id} value={x.id}>{x.title}{x.subtitle ? ` · ${x.subtitle}` : ''}</option>)}
        </select>
      );
    }
    return (
      <div key={kind} className="row" style={{ gap: '4px 10px', flexWrap: list ? 'wrap' : 'nowrap' }}>
        <span className="small" style={{ fontWeight: 600, flex: list ? '1 0 100%' : 'none' }}>{label}</span>
        {middle}
        {g.on
          ? <button type="button" className="btn-red" aria-label={`${t('gfx.hide')}: ${label}`} onClick={() => show(kind, false)}>{t('gfx.hide')}</button>
          : <button type="button" className="btn" aria-label={`${t('gfx.show')}: ${label}`} disabled={empty || needsMatch} onClick={() => show(kind, true, picked ? pick : undefined)}>{t('gfx.show')}</button>}
      </div>
    );
  });
}
