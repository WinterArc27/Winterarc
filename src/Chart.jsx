import { fmt, fmtDate } from './lib';
import { useI18n } from './i18n';

// Prosty wykres liniowy w SVG (bez dodatkowych bibliotek).
// pts: [{ x: timestamp, y: liczba }]
export default function Chart({ pts, unit = 'kg' }) {
  const { t } = useI18n();
  if (pts.length < 2) {
    return <p className="mute">{t('Potrzeba co najmniej dwóch treningów z tym ćwiczeniem, żeby narysować wykres.')}</p>;
  }
  const W = 320;
  const H = 180;
  const P = { l: 40, r: 12, t: 14, b: 26 };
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
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={t('Wykres progresu')}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={P.l} x2={W - P.r} y1={sy(t)} y2={sy(t)} stroke="rgba(255,255,255,.12)" />
          <text x={P.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="10" fill="#9a9a9a">
            {fmt(t, 0)}
          </text>
        </g>
      ))}
      <path d={path} fill="none" stroke="#b6ff2e" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3.5" fill="#b6ff2e" />
      ))}
      <text x={P.l} y={H - 6} fontSize="10" fill="#9a9a9a">
        {fmtDate(x0)}
      </text>
      <text x={W - P.r} y={H - 6} textAnchor="end" fontSize="10" fill="#9a9a9a">
        {fmtDate(x1)}
      </text>
      <text x={W - P.r} y={10} textAnchor="end" fontSize="10" fill="#9a9a9a">
        {unit}
      </text>
    </svg>
  );
}

// Mały wykres bez osi do listy ćwiczeń: sam kształt progresu.
// Przy mniej niż dwóch punktach rysujemy płaską kreskę.
export function Spark({ ys, down = false }) {
  const W = 88;
  const H = 30;
  const color = down ? '#ff6b5c' : '#b6ff2e';
  if (ys.length < 2) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="spark" aria-hidden="true">
        <line x1="2" x2={W - 2} y1={H / 2} y2={H / 2} stroke={color} strokeWidth="2" strokeLinecap="round" opacity=".55" />
      </svg>
    );
  }
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const span = hi - lo || 1;
  const sx = (i) => 2 + (i / (ys.length - 1)) * (W - 4);
  const sy = (y) => H - 3 - ((y - lo) / span) * (H - 6);
  const d = ys.map((y, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="spark" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={sx(ys.length - 1)} cy={sy(ys[ys.length - 1])} r="2.6" fill={color} />
    </svg>
  );
}
