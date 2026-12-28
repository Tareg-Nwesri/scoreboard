import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { get, put, post } from '../../lib/api.js';
import { useI18n } from '../../i18n.js';
import { Field, Page, ErrorLine } from '../../components/Field.jsx';
import LogoUpload from '../../components/LogoUpload.jsx';

export default function Settings() {
  const { event, reloadEvent, reloadEvents } = useOutletContext();
  const { t } = useI18n();
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [pw, setPw] = useState({ current: '', next: '' });

  // In the desktop app's own window nobody typed a password to get in, so none is asked for here.
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    get('/auth/me').then((me) => setDesktop(me.desktop)).catch(() => {});
  }, []);

  useEffect(() => {
    if (event) {
      setForm({
        name: event.name, slug: event.slug, logoPath: event.logoPath, bugLogoPath: event.bugLogoPath ?? null, language: event.language, digits: event.digits,
        minutes: event.timerDefaultMs / 60000, showLiveScores: event.showLiveScores, showViewerCount: event.showViewerCount,
        showBoardPoints: event.showBoardPoints !== false, showSpotPoints: event.showSpotPoints !== false,
        theme: { teamA: event.theme?.teamA ?? '#d7263d', teamB: event.theme?.teamB ?? '#1b6fe0', centre: event.theme?.centre ?? '#111318' },
      });
    }
  }, [event]);
  if (!event || !form) return <p className="muted">{t('app.loading')}</p>;

  const save = async (e) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      const { minutes, ...rest } = form;
      await put(`/events/${event.id}`, { ...rest, timerDefaultMs: Math.round(Number(minutes) * 60000) });
      await reloadEvent();
      await reloadEvents();
      setMsg(t('app.saved'));
    } catch (ex) {
      setErr(ex);
    }
  };
  const changePw = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await post('/auth/password', pw);
      setPw({ current: '', next: '' });
      setMsg(t('app.saved'));
    } catch (ex) {
      setErr(ex);
    }
  };
  const theme = (k, v) => setForm({ ...form, theme: { ...form.theme, [k]: v } });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const audience = ['showLiveScores', 'showViewerCount', 'showBoardPoints', 'showSpotPoints'];
  const audienceLabel = { showLiveScores: 'liveScores', showViewerCount: 'viewerCount', showBoardPoints: 'boardPoints', showSpotPoints: 'spotPoints' };

  return (
    <Page title={t('settings.title')} actions={<a className="btn-ghost" href={`/api/events/${event.id}/results.csv`} style={{ padding: '10px 16px', textDecoration: 'none', border: '1px solid var(--line-2)', background: '#fff', fontWeight: 600 }}>{t('settings.export')}</a>}>
      <div className="split">
        <form className="split-main card stack set-main" onSubmit={save}>
          <h2>{t('settings.secEvent')}</h2>
          <div className="set-grid">
            <Field label={t('settings.name')}><input className="in" value={form.name} onChange={set('name')} required maxLength={120} /></Field>
            <Field label={t('settings.slug')}><input className="in" dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} pattern="[a-z0-9-]{2,40}" required /></Field>
          </div>
          <div className="set-grid">
            <Field label={t('settings.logo')}><LogoUpload value={form.logoPath} text="" onChange={(logoPath) => setForm({ ...form, logoPath })} /></Field>
            <Field label={t('settings.bugLogo')}><LogoUpload value={form.bugLogoPath} text="" onChange={(bugLogoPath) => setForm({ ...form, bugLogoPath })} /></Field>
          </div>

          <h2>{t('settings.secDisplay')}</h2>
          <div className="set-grid set-grid-3">
            <Field label={t('settings.language')}>
              <select className="in" value={form.language} onChange={set('language')}><option value="ar">العربية</option><option value="en">English</option></select>
            </Field>
            <Field label={t('settings.digits')}>
              <select className="in" value={form.digits} onChange={set('digits')}><option value="latin">{t('settings.latin')}</option><option value="arabic">{t('settings.arabic')}</option></select>
            </Field>
            <Field label={t('settings.timer')}><input className="in" type="number" step="0.5" min="0.5" max="60" value={form.minutes} onChange={set('minutes')} required /></Field>
          </div>

          <h2>{t('settings.secAudience')}</h2>
          <div className="set-grid set-grid-2">
            {audience.map((k) => (
              <label key={k} className="check"><input type="checkbox" checked={form[k]} onChange={set(k)} />{t(`settings.${audienceLabel[k]}`)}</label>
            ))}
          </div>

          <h2>{t('settings.theme')}</h2>
          <div className="row">
            <Field label={t('settings.teamA')}><input className="in" type="color" value={form.theme.teamA} onChange={(e) => theme('teamA', e.target.value)} style={{ inlineSize: 80, padding: 2 }} /></Field>
            <Field label={t('settings.centre')}><input className="in" type="color" value={form.theme.centre} onChange={(e) => theme('centre', e.target.value)} style={{ inlineSize: 80, padding: 2 }} /></Field>
            <Field label={t('settings.teamB')}><input className="in" type="color" value={form.theme.teamB} onChange={(e) => theme('teamB', e.target.value)} style={{ inlineSize: 80, padding: 2 }} /></Field>
          </div>

          <div className="row set-save"><button className="btn">{t('app.save')}</button>{msg && <span style={{ color: 'var(--ok)', fontWeight: 600 }}>{msg}</span>}</div>
          <ErrorLine error={err} t={t} />
        </form>

        <div className="stack set-side" style={{ flex: '1 1 340px', minInlineSize: 0, gap: 16 }}>
          <OnAir event={event} t={t} />
          <form className="split-side card stack" onSubmit={changePw} style={{ flex: 'none' }}>
            <h2>{t(desktop ? 'settings.passwordDesktop' : 'settings.password')}</h2>
            {desktop && <Field label={t('login.username')}><input className="in" dir="ltr" autoComplete="username" value="admin" readOnly /></Field>}
            {!desktop && <Field label={t('settings.current')}><input className="in" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required /></Field>}
            <Field label={t('settings.next')}><input className="in" type="password" autoComplete="new-password" minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></Field>
            <div><button className="btn">{t('app.save')}</button></div>
          </form>
          <BackupCopy t={t} />
        </div>
      </div>
    </Page>
  );
}

// The on-air event: OBS links with "current" and the OBS bridge follow it, so switching events
// needs no URL or config edits.
function OnAir({ event, t }) {
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    get('/settings/on-air').then(setSt).catch(setErr);
  }, [event.id]);
  if (!st) return <ErrorLine error={err} t={t} />;
  const isThis = st.chosen && st.event?.id === event.id;
  const choose = async () => {
    setBusy(true);
    setErr(null);
    try {
      setSt(await put('/settings/on-air', { eventId: event.id }));
    } catch (ex) {
      setErr(ex);
    } finally {
      setBusy(false);
    }
  };
  const base = window.location.origin;
  const links = [['onAirBar', '/overlay/current?layout=bar'], ['onAirFull', '/overlay/current?layout=full'], ['onAirDraw', '/overlay/current/draw'], ['onAirBoard', '/overlay/current/board']];
  return (
    <section className="split-side card stack" style={{ flex: 'none' }}>
      <h2>{t('settings.onAir')}</h2>
      {isThis ? (
        <div className="row" style={{ gap: 8, fontWeight: 700, color: 'var(--ok)' }}><span className="dot" style={{ background: 'var(--ok)', borderRadius: '50%' }} />{t('settings.onAirThis')}</div>
      ) : (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small">{st.chosen && st.event ? t('settings.onAirOther', { name: st.event.name }) : t('settings.onAirNone')}</span>
          <button type="button" className="btn" disabled={busy} onClick={choose}>{t('settings.onAirMake')}</button>
        </div>
      )}
      <div className="stack" style={{ gap: 0 }}>
        {links.map(([k, path]) => <LinkRow key={k} label={t(`settings.${k}`)} url={base + path} t={t} />)}
      </div>
      <ErrorLine error={err} t={t} />
    </section>
  );
}

// One OBS link: name, the address (cut to fit) and a copy button.
export function LinkRow({ label, url, t }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      window.prompt(label, url);
    }
  };
  return (
    <div className="row" style={{ gap: 10, flexWrap: 'nowrap', paddingBlock: 8, borderBlockStart: '1px solid var(--line)' }}>
      <span style={{ fontWeight: 600, flex: 'none', minInlineSize: 96 }}>{label}</span>
      <span className="grow small muted" dir="ltr" title={url} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'end' }}>{url.replace(/^https?:\/\/[^/]+/, '')}</span>
      <button type="button" className="btn-ghost btn-sm" onClick={copy}>{done ? t('app.copied') : t('app.copy')}</button>
    </div>
  );
}

// Status of the backup copy to the home server (set up in .env: BACKUP_DB_URL).
function BackupCopy({ t }) {
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const load = () => get('/backup-copy').then(setSt).catch(() => {});
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, []);
  if (!st) return null;
  const when = (ms) => (ms ? new Date(ms).toLocaleString() : '—');
  const failing = st.lastErrorAt && (!st.lastOkAt || st.lastErrorAt > st.lastOkAt);
  const run = async () => {
    setBusy(true);
    try {
      setSt(await post('/backup-copy/run'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="split-side card stack" style={{ flex: 'none' }}>
      <h2>{t('settings.backupCopy')}</h2>
      {!st.enabled ? <div className="small muted">{t('settings.backupOff')}</div> : (
        <>
          <div className="small">{t('settings.backupLast')}: <b dir="ltr">{when(st.lastOkAt)}</b>{st.lastOkAt ? ` · ${t('settings.backupRows', { n: st.rows })}` : ''}</div>
          {failing && <div className="err">{t('settings.backupFailing')} <span dir="ltr">({st.lastError})</span></div>}
          <div><button type="button" className="btn-ghost" disabled={busy} onClick={run}>{t('settings.backupNow')}</button></div>
        </>
      )}
    </section>
  );
}
