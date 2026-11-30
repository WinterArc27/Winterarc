// Mini-wykres linii (bez osi) do list: kolor bierze z `color` rodzica (klasy .up / .down).
export default function Spark({ values, w = 72, h = 26, className = '' }) {
  const v = (values || []).map(Number).filter(Number.isFinite);
  const flat = v.length < 2;
  const min = flat ? 0 : Math.min(...v);
  const span = flat ? 1 : Math.max(...v) - min || 1;
  const px = (i) => 2 + (flat ? i * (w - 4) : (i / (v.length - 1)) * (w - 4));
  const py = (y) => h - 3 - ((y - min) / span) * (h - 6);
  const pts = flat ? [[2, h / 2], [w - 2, h / 2]] : v.map((y, i) => [px(i), py(y)]);
  const last = pts[pts.length - 1];
  return (
    <svg className={`spark ${className}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill="currentColor" />
    </svg>
  );
}
