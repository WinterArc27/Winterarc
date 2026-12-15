// Kolorowe ikony zamiast emoji (emoji wyglądają inaczej na każdym telefonie). Kolory z gradientem jak w iOS.
const DEFS = {
  fire: {
    grad: ['#ffcf4a', '#ff7a1a', '#e8361c'],
    d: 'M12 2.2c.9 3.4 4.9 5.6 4.9 10.6a4.9 4.9 0 01-9.8 0c0-2.1 1-3.6 2-4.6.1 1.9 1 3 2 3 0-3.1-1-5.9.9-9z',
    inner: 'M12 13.2c.5 1.5 2 2.2 2 4a2 2 0 01-4 0c0-.9.4-1.6 1-2.1.1.7.5 1.1 1 1.1 0-1.2-.4-2.1 0-3z',
    innerFill: '#ffe9a8',
  },
  trophy: {
    grad: ['#ffe48a', '#f2b632', '#c98a12'],
    d: 'M7 3h10v2h3v2.5a4 4 0 01-4 4h-.3A5 5 0 0113 14.6V17h3v3H8v-3h3v-2.4A5 5 0 018.3 11.5H8a4 4 0 01-4-4V5h3V3zm-1 4v.5a2 2 0 002 2V7H6zm12 0h-2v2.5a2 2 0 002-2V7z',
  },
  muscle: {
    grad: ['#ffc08a', '#f08a4b', '#c9612c'],
    d: 'M14.5 3.5c1.6-.4 3 .5 3.3 1.9.2 1-.3 1.8-1.2 2.2l-1.4.6.9 2.6c2.4-.9 5 .4 5.6 2.9.7 2.8-1.2 5.6-4.1 6.1-3.4.6-6.6.6-9.9-.2-2.3-.6-3.9-2.6-3.9-5V9.1c0-.8.6-1.5 1.4-1.6l1.6-.1c.7 0 1.3.4 1.5 1.1l.7 2.4 1.8-.5-1.1-4.2c-.3-1.3.4-2.5 1.7-2.8l3.1-.9z',
  },
  party: {
    grad: ['#7ee0ff', '#4f8cff', '#9a5cff'],
    d: 'M3 21l4.5-12.5 8 8L3 21zm9-17.5l1.2 2.6M18.5 5.5l-2 2M20.5 11l-2.8.4M14 9.5c1.5-1.5 3.5-1.5 4.5-.5',
    stroke: true,
  },
};

export default function Icon({ name, size = 18, className = '' }) {
  const ic = DEFS[name];
  if (!ic) return null;
  const id = `ic-g-${name}`;
  return (
    <svg className={`icon icon-${name} ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ic.grad[0]} />
          <stop offset=".55" stopColor={ic.grad[1]} />
          <stop offset="1" stopColor={ic.grad[2]} />
        </linearGradient>
      </defs>
      {ic.stroke ? (
        <path d={ic.d} fill="none" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={ic.d} fill={`url(#${id})`} />
      )}
      {ic.inner && <path d={ic.inner} fill={ic.innerFill} />}
    </svg>
  );
}
