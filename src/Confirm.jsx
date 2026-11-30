import { useEffect, useState } from 'react';
import { tt } from './i18n';

// Okno potwierdzenia w stylu aplikacji (zamiast systemowego window.confirm).
// Użycie: if (!(await confirmDialog('Usunąć?', { ok: 'Usuń', danger: true }))) return;
let open = null;

export function confirmDialog(text, { ok = tt('Tak'), cancel = tt('Anuluj'), danger = false } = {}) {
  return new Promise((resolve) => {
    if (!open) return resolve(window.confirm(text)); // awaryjnie, gdyby okno nie było podpięte
    open({ text, ok, cancel, danger, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);
  useEffect(() => {
    open = setReq;
    return () => {
      open = null;
    };
  }, []);
  useEffect(() => {
    if (!req) return;
    const esc = (e) => e.key === 'Escape' && done(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [req]);

  function done(v) {
    req?.resolve(v);
    setReq(null);
  }

  if (!req) return null;
  return (
    <div className="dialog-back" onClick={() => done(false)}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={req.text} onClick={(e) => e.stopPropagation()}>
        <p>{req.text}</p>
        <div className="dialog-btns">
          <button className="btn" onClick={() => done(false)}>
            {req.cancel}
          </button>
          <button className={`btn ${req.danger ? 'danger-solid' : 'primary'}`} onClick={() => done(true)} autoFocus>
            {req.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
