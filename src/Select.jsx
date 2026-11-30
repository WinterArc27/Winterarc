import { useEffect, useRef, useState } from 'react';

// Lista wyboru w stylu aplikacji (zamiast systemowej, która na niektórych
// komputerach pokazuje białe litery na białym tle).
// options: [{ value, label }] albo tablica tekstów.
// hint: przygaszona podpowiedź pokazywana, dopóki nic nie wybrano (np. RPE z ostatniego razu)
export default function Select({ value, options, onChange, label, compact = false, className = '', placeholder = '–', hint = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
  const cur = opts.find((o) => String(o.value) === String(value));

  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  // przewiń do wybranej pozycji po otwarciu
  useEffect(() => {
    if (open) ref.current?.querySelector('.sel-opt.on')?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <div className={`sel ${compact ? 'compact' : ''} ${open ? 'open' : ''} ${className}`} ref={ref}>
      <button
        type="button"
        className={`sel-btn ${cur ? '' : 'empty'} ${hint && (value === '' || value == null) ? 'hinted' : ''}`}
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
      >
        <span className="sel-val">{hint && (value === '' || value == null) ? hint : cur ? cur.label : placeholder}</span>
        {!compact && (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="sel-chev">
            <path d="M6 9l6 6 6-6" />
          </svg>
        )}
      </button>
      {open && (
        <div className="sel-list" role="listbox" aria-label={label}>
          {opts.map((o) => (
            <button
              type="button"
              key={String(o.value)}
              role="option"
              aria-selected={String(o.value) === String(value)}
              className={`sel-opt ${String(o.value) === String(value) ? 'on' : ''}`}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
