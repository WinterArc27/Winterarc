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
    // zgięta ręka z prostych kształtów: ramię, biceps, przedramię, pięść
    shapes: [
      ['rect', { x: 2.5, y: 13, width: 12, height: 6.5, rx: 3.25 }],
      ['ellipse', { cx: 8.8, cy: 12.6, rx: 4.8, ry: 4.1 }],
      ['rect', { x: 12.2, y: 5.5, width: 5.6, height: 12.5, rx: 2.8, transform: 'rotate(-12 15 11.75)' }],
      ['circle', { cx: 14.6, cy: 5.2, r: 3.3 }],
    ],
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
      {ic.shapes ? (
        ic.shapes.map(([Tag, p], k) => <Tag key={k} {...p} fill={`url(#${id})`} />)
      ) : ic.stroke ? (
        <path d={ic.d} fill="none" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={ic.d} fill={`url(#${id})`} />
      )}
      {ic.inner && <path d={ic.inner} fill={ic.innerFill} />}
    </svg>
  );
}
