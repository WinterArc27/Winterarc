import { useEffect, useState } from 'react';
import { tt } from './i18n';

// Okno potwierdzenia w stylu aplikacji (zamiast systemowego window.confirm).
// Użycie: if (!(await confirmDialog('Usunąć?', { ok: 'Usuń', danger: true }))) return;
let open = null;

// alt (opcjonalnie): trzeci przycisk, zwraca 'alt'
export function confirmDialog(text, { ok = tt('Tak'), cancel = tt('Anuluj'), danger = false, alt = null } = {}) {
  return new Promise((resolve) => {
    if (!open) return resolve(window.confirm(text)); // awaryjnie, gdyby okno nie było podpięte
    open({ text, ok, cancel, danger, alt, resolve });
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
          {req.alt && (
            <button className="btn" onClick={() => done('alt')}>
              {req.alt}
            </button>
          )}
          <button className={`btn ${req.danger ? 'danger-solid' : 'primary'}`} onClick={() => done(true)} autoFocus>
            {req.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

// zamiana ćwiczenia: true = z ciężarem (serie zostają), 'alt' = puste pola, false = anuluj
export const askSwap = (from, to) =>
  confirmDialog(tt('Zamienić {a} na {b}? Możesz przenieść wpisane serie albo zacząć od pustych pól.', { a: from, b: to }), {
    ok: tt('Z ciężarem'),
    alt: tt('Puste pola'),
  });
