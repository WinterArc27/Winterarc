import { fmt, fmtDate } from './lib';
import { useI18n } from './i18n';

// Prosty wykres liniowy w SVG (bez dodatkowych bibliotek).
// pts: [{ x: timestamp, y: liczba }]
export default function Chart({ pts, unit = 'kg', small = false }) {
  const { t: tr } = useI18n();
  if (pts.length < 2) {
    return (
      <p className="mute">
        {tr('Potrzeba co najmniej dwóch treningów z tym ćwiczeniem, żeby narysować wykres.')}
      </p>
    );
  }
  // small = pół szerokości ekranu (Ja vs): mniejsze płótno, żeby opisy osi zostały czytelne
  const W = small ? 150 : 320;
  const H = small ? 120 : 180;
  const P = small ? { l: 26, r: 6, t: 16, b: 22 } : { l: 40, r: 12, t: 14, b: 26 };
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const span = y1 - y0 || y1 * 0.1 || 1;
  const lo = y0 - span * 0.15;
  const hi = y1 + span * 0.15;
  const sx = (x) => P.l + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (W - P.l - P.r);
  const sy = (y) => P.t + (1 - (y - lo) / (hi - lo)) * (H - P.t - P.b);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={tr('Wykres progresu')}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={P.l} x2={W - P.r} y1={sy(t)} y2={sy(t)} style={{ stroke: 'var(--chart-grid)' }} />
          <text x={P.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" style={{ fill: 'var(--chart-text)' }}>
            {fmt(t, 0)}
          </text>
        </g>
      ))}
      <path d={path} fill="none" style={{ stroke: 'var(--accent-text)' }} strokeWidth={small ? 2 : 2.5} strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={small ? 2.2 : 3.5} style={{ fill: 'var(--accent-text)' }} />
      ))}
      <text x={P.l} y={H - 6} fontSize="11" style={{ fill: 'var(--chart-text)' }}>
        {fmtDate(x0)}
      </text>
      <text x={W - P.r} y={H - 6} textAnchor="end" fontSize="11" style={{ fill: 'var(--chart-text)' }}>
        {fmtDate(x1)}
      </text>
      <text x={W - P.r} y={10} textAnchor="end" fontSize="11" style={{ fill: 'var(--chart-text)' }}>
        {unit}
      </text>
    </svg>
  );
}
