import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useI18n } from '../i18n.js';
import Logo from './Logo.jsx';

// Uploads a logo (resized by the server) and returns its file name. kind="image" keeps the picture's shape.
export default function LogoUpload({ value, onChange, text, kind = 'logo', label, preview = true }) {
  const { t } = useI18n();
  const input = useRef(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api('POST', `/uploads/${kind}`, fd);
      onChange(res.path);
    } catch (ex) {
      setErr(t(`errors.${ex.code}`));
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };
  return (
    <div className="row" style={{ gap: 8 }}>
      {preview && <Logo url={value ? `/uploads/${value}` : null} text={text} size={48} style={{ border: '1px solid var(--line-2)' }} />}
      <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => input.current.click()}>{label ?? t('teams.upload')}</button>
      {value && <button type="button" className="btn-ghost btn-sm" onClick={() => onChange(null)}>{t(kind === 'logo' ? 'teams.removeLogo' : 'app.delete')}</button>}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
      {err && <span className="err">{err}</span>}
    </div>
  );
}
