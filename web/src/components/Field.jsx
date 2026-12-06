// Small form helpers shared by the setup pages.
export function Field({ label, children, style }) {
  return <label className="lbl" style={style}>{label}{children}</label>;
}

export function Page({ title, actions, children }) {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 className="h" style={{ margin: 0, fontSize: 28 }}>{title}</h1>
        <div className="row">{actions}</div>
      </div>
      {children}
    </div>
  );
}

export function ErrorLine({ error, t }) {
  if (!error) return null;
  return <div className="err" role="alert">{t(`errors.${error.code ?? error}`)}{error.details?.fields ? ` (${[].concat(error.details.fields).join(', ')})` : ''}</div>;
}
