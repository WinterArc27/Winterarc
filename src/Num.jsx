import { useEffect, useRef, useState } from 'react';

// Jednostka przy liczbie: mniejsza i szara (np. 40 kg), żeby liczba była najważniejsza
export function U({ children }) {
  return <span className="unit">{children}</span>;
}

// Liczba krótko „odliczana” od zera przy pierwszym pokazaniu (tylko w kilku ważnych miejscach)
export function CountUp({ value, format = (v) => String(Math.round(v)), dur = 500 }) {
  const n = Number(value);
  const [v, setV] = useState(() => (Number.isFinite(n) && !reduced() ? 0 : n));
  const done = useRef(false);
  useEffect(() => {
    if (!Number.isFinite(n)) return undefined;
    if (done.current || reduced()) {
      setV(n);
      return undefined;
    }
    let raf;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      setV(n * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
      else done.current = true;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n, dur]);
  if (!Number.isFinite(n)) return <>{value}</>;
  return <>{format(v)}</>;
}

function reduced() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
