import { useId } from 'react';

// Grafiki odznak (SVG, rysowane w kodzie): 4 kształty × 4 poziomy (brąz, srebro, złoto, diament)
// + wersja „zablokowana” (szara). Ikony: znak w środku, F = wypełnienie, D = ciemny szczegół.
const TIERS = [
  { name: 'brąz', a: '#f0b98a', b: '#b8692f', c: '#6e3a14', in1: '#9a5524', in2: '#4f2a0f', ic1: '#ffe3c8', ic2: '#f3b27a' },
  { name: 'srebro', a: '#ffffff', b: '#b9c2cc', c: '#6b7580', in1: '#8e99a5', in2: '#3f4852', ic1: '#ffffff', ic2: '#d5dce3' },
  { name: 'złoto', a: '#fff0a8', b: '#e2b13c', c: '#8a6012', in1: '#c9962a', in2: '#6a470a', ic1: '#fff7cf', ic2: '#ffd65a' },
  { name: 'diament', a: '#e9ffff', b: '#48dde0', c: '#127b8c', in1: '#2fb6c9', in2: '#0b4a5e', ic1: '#ffffff', ic2: '#aef6f8' },
];
const LOCKED = { a: '#4a4d52', b: '#33363a', c: '#1f2123', in1: '#2a2c30', in2: '#17181a', ic1: '#6a6e74', ic2: '#51555a' };
export const TIER_NAMES = TIERS.map((x) => x.name);
export const TIER_COLORS = TIERS.map((x) => x.b);

const STAR = 'M0.0,-39.0 L3.5,-30.9 L12.4,-30.0 L5.7,-24.1 L7.6,-15.5 L0.0,-20.0 L-7.6,-15.5 L-5.7,-24.1 L-12.4,-30.0 L-3.5,-30.9Z';
const SH = {
  moneta: 'M100,8 A92,92 0 1 1 99.9,8Z',
  tarcza: 'M100,6 L176,30 V98 C176,146 142,178 100,196 C58,178 24,146 24,98 V30 Z',
  hex: 'M100.0,4.0 L183.1,52.0 L183.1,148.0 L100.0,196.0 L16.9,148.0 L16.9,52.0Z',
  rozeta: 'M100.0,4.0 L111.5,12.8 L124.8,7.3 L133.7,18.7 L148.0,16.9 L153.6,30.2 L167.9,32.1 L169.8,46.4 L183.1,52.0 L181.3,66.3 L192.7,75.2 L187.2,88.5 L196.0,100.0 L187.2,111.5 L192.7,124.8 L181.3,133.7 L183.1,148.0 L169.8,153.6 L167.9,167.9 L153.6,169.8 L148.0,183.1 L133.7,181.3 L124.8,192.7 L111.5,187.2 L100.0,196.0 L88.5,187.2 L75.2,192.7 L66.3,181.3 L52.0,183.1 L46.4,169.8 L32.1,167.9 L30.2,153.6 L16.9,148.0 L18.7,133.7 L7.3,124.8 L12.8,111.5 L4.0,100.0 L12.8,88.5 L7.3,75.2 L18.7,66.3 L16.9,52.0 L30.2,46.4 L32.1,32.1 L46.4,30.2 L52.0,16.9 L66.3,18.7 L75.2,7.3 L88.5,12.8Z',
};
const GL = {
  moneta: 'M38,78 A70,70 0 0 1 162,78 C130,60 70,60 38,78Z',
  tarcza: 'M44,40 L100,22 L156,40 L156,80 C120,64 80,64 44,80Z',
  hex: 'M100,30 L162,64 L100,98 L38,64Z',
  rozeta: 'M38,78 A70,70 0 0 1 162,78 C130,60 70,60 38,78Z',
};
const ICONS = {
  flame: `<path d="M0,-34 C6,-22 20,-14 20,4 C20,18 11,28 0,30 C-11,28 -20,18 -20,4 C-20,-4 -15,-10 -11,-14 C-10,-6 -6,-2 -2,-2 C-6,-14 -4,-26 0,-34 Z" fill="F"/><path d="M0,-8 C4,-2 10,2 10,10 C10,17 5,21 0,22 C-5,21 -10,17 -10,10 C-10,6 -8,3 -6,1 C-5,5 -3,7 -1,7 C-3,0 -2,-4 0,-8 Z" fill="D"/>`,
  dumbbell: `<rect x="-17" y="-3.5" width="34" height="7" fill="F"/><rect x="-25" y="-15" width="8" height="30" rx="3" fill="F"/><rect x="17" y="-15" width="8" height="30" rx="3" fill="F"/><rect x="-33" y="-9" width="8" height="18" rx="3" fill="F"/><rect x="25" y="-9" width="8" height="18" rx="3" fill="F"/>`,
  calendar: `<rect x="-26" y="-24" width="52" height="50" rx="6" fill="F"/><rect x="-26" y="-24" width="52" height="14" rx="6" fill="D"/><rect x="-17" y="-32" width="7" height="13" rx="3" fill="F"/><rect x="10" y="-32" width="7" height="13" rx="3" fill="F"/><path d="M-12,8 L-3,17 L13,-1" stroke="D" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  hourglass: `<rect x="-23" y="-33" width="46" height="6" rx="2" fill="F"/><rect x="-23" y="27" width="46" height="6" rx="2" fill="F"/><path d="M-18,-27 H18 V-23 C18,-10 6,-4 3,0 C6,4 18,10 18,23 V27 H-18 V23 C-18,10 -6,4 -3,0 C-6,-4 -18,-10 -18,-23Z" fill="F"/><path d="M-10,23 C-10,15 -3,10 0,8 C3,10 10,15 10,23Z" fill="D"/>`,
  figure: `<circle cx="0" cy="-27" r="7" fill="F"/><path d="M-8,-18 H8 L22,-14 L27,4 L20,7 L16,-5 L14,14 L10,32 H-10 L-14,14 L-16,-5 L-20,7 L-27,4 L-22,-14Z" fill="F"/><path d="M0,-17 V8" stroke="D" stroke-width="2.5"/>`,
  bench: `<rect x="-30" y="-17" width="60" height="4" fill="F"/><rect x="-32" y="-27" width="6" height="24" rx="2" fill="F"/><rect x="26" y="-27" width="6" height="24" rx="2" fill="F"/><rect x="-9" y="-13" width="4" height="22" fill="F"/><rect x="5" y="-13" width="4" height="22" fill="F"/><rect x="-28" y="8" width="56" height="9" rx="3" fill="F"/><rect x="-20" y="17" width="5" height="12" fill="F"/><rect x="15" y="17" width="5" height="12" fill="F"/>`,
  squat: `<circle cx="0" cy="-27" r="7" fill="F"/><rect x="-32" y="-19" width="64" height="5" rx="2" fill="F"/><rect x="-34" y="-27" width="6" height="21" rx="2" fill="F"/><rect x="28" y="-27" width="6" height="21" rx="2" fill="F"/><rect x="-7" y="-14" width="14" height="18" rx="5" fill="F"/><path d="M-3,2 L-19,13 L-12,31 M3,2 L19,13 L12,31" stroke="F" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  deadlift: `<circle cx="-22" cy="15" r="14" fill="F"/><circle cx="22" cy="15" r="14" fill="F"/><circle cx="-22" cy="15" r="5" fill="D"/><circle cx="22" cy="15" r="5" fill="D"/><rect x="-28" y="13" width="56" height="4" fill="F"/><path d="M0,-32 L13,-14 H5 V-1 H-5 V-14 H-13Z" fill="F"/>`,
  trophy: `<path d="M-16,-28 H16 V-10 C16,2 8,8 0,8 C-8,8 -16,2 -16,-10Z" fill="F"/><path d="M-16,-22 H-26 C-26,-8 -22,-3 -14,-1 M16,-22 H26 C26,-8 22,-3 14,-1" stroke="F" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="-4" y="8" width="8" height="11" fill="F"/><rect x="-14" y="18" width="28" height="8" rx="2" fill="F"/><circle cx="0" cy="-13" r="4.5" fill="D"/>`,
  trend: `<rect x="-30" y="24" width="60" height="4" rx="2" fill="F"/><path d="M-28,16 L-10,-2 L2,10 L22,-14" stroke="F" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M30,-24 L30,-6 L12,-24Z" fill="F"/>`,
  plate: `<circle r="29" fill="F"/><circle r="22" fill="none" stroke="D" stroke-width="3"/><circle r="7" fill="D"/><path d="M0,-17 V-12 M0,12 V17 M-17,0 H-12 M12,0 H17" stroke="D" stroke-width="3" stroke-linecap="round"/>`,
  bolt: `<path d="M7,-33 L-17,4 H-3 L-9,33 L19,-8 H5 Z" fill="F"/>`,
  stopwatch: `<rect x="-6" y="-33" width="12" height="7" rx="2" fill="F"/><circle cx="0" cy="4" r="25" fill="F"/><circle cx="0" cy="4" r="18" fill="D"/><path d="M0,4 V-9 M0,4 L10,11" stroke="F" stroke-width="4" stroke-linecap="round"/><path d="M18,-17 L24,-23" stroke="F" stroke-width="6" stroke-linecap="round"/>`,
  crown: `<path d="M-28,22 L-32,-14 L-14,0 L0,-26 L14,0 L32,-14 L28,22Z" fill="F"/><rect x="-28" y="24" width="56" height="7" rx="2" fill="F"/><circle cx="0" cy="11" r="3.5" fill="D"/><circle cx="-14" cy="13" r="3" fill="D"/><circle cx="14" cy="13" r="3" fill="D"/>`,
  podium: `<path d="${STAR}" fill="F"/><rect x="-31" y="0" width="19" height="29" rx="2" fill="F"/><rect x="-9.5" y="-12" width="19" height="41" rx="2" fill="F"/><rect x="12" y="9" width="19" height="20" rx="2" fill="F"/><path d="M-21,8 V22 M0,-4 V22 M21,16 V22" stroke="D" stroke-width="3" stroke-linecap="round"/>`,
  heart: `<path d="M0,28 C-36,4 -32,-24 -15,-24 C-6,-24 0,-18 0,-13 C0,-18 6,-24 15,-24 C32,-24 36,4 0,28Z" fill="F"/>`,
  share: `<path d="M-20,0 L20,-18 M-20,0 L20,18" stroke="F" stroke-width="4.5" fill="none"/><circle cx="-20" cy="0" r="9" fill="F"/><circle cx="20" cy="-18" r="9" fill="F"/><circle cx="20" cy="18" r="9" fill="F"/>`,
  target: `<circle r="29" fill="F"/><circle r="21" fill="D"/><circle r="14" fill="F"/><circle r="6.5" fill="D"/>`,
  flag: `<rect x="-23" y="-33" width="6" height="64" rx="2" fill="F"/><path d="M-17,-30 H27 L17,-15 L27,0 H-17Z" fill="F"/>`,
  camera: `<path d="M-12,-14 L-8,-25 H8 L12,-14Z" fill="F"/><rect x="-31" y="-14" width="62" height="41" rx="7" fill="F"/><circle cx="0" cy="6" r="13" fill="D"/><circle cx="0" cy="6" r="7.5" fill="F"/>`,
};

export default function Medal({ shape = 'moneta', icon = 'flame', tier = 0, locked = false, size = 72 }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = locked ? LOCKED : TIERS[Math.max(0, Math.min(3, tier))];
  const d = SH[shape] || SH.moneta;
  const sc = (k) => `translate(100,100) scale(${k}) translate(-100,-100)`;
  const ic = (ICONS[icon] || '')
    .replace(/fill="F"/g, `fill="url(#f${id})"`)
    .replace(/stroke="F"/g, `stroke="url(#f${id})"`)
    .replace(/fill="D"/g, `fill="${c.in2}" fill-opacity=".55"`)
    .replace(/stroke="D"/g, `stroke="${c.in2}" stroke-opacity=".6"`);
  const cy = shape === 'tarcza' ? 92 : 98;
  return (
    <svg viewBox="0 0 200 210" width={size} height={Math.round(size * 1.05)} aria-hidden="true" style={{ flex: 'none' }}>
      <defs>
        <linearGradient id={`o${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.a} />
          <stop offset=".5" stopColor={c.b} />
          <stop offset="1" stopColor={c.c} />
        </linearGradient>
        <linearGradient id={`d${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.in1} />
          <stop offset="1" stopColor={c.in2} />
        </linearGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.ic1} />
          <stop offset="1" stopColor={c.ic2} />
        </linearGradient>
        <filter id={`s${id}`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#000" floodOpacity=".55" />
        </filter>
        <filter id={`g${id}`}>
          <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#000" floodOpacity=".45" />
        </filter>
        <clipPath id={`c${id}`}>
          <path d={d} transform={sc(0.74)} />
        </clipPath>
      </defs>
      <g filter={`url(#s${id})`}>
        <path d={d} fill={`url(#o${id})`} stroke={c.c} strokeWidth="2" strokeLinejoin="round" />
        <path d={d} transform={sc(0.86)} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="3" strokeLinejoin="round" />
        <path d={d} transform={sc(0.84)} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" strokeLinejoin="round" />
        <path d={d} transform={sc(0.76)} fill={`url(#d${id})`} strokeLinejoin="round" />
        <path d={GL[shape] || GL.moneta} fill="#fff" opacity=".2" clipPath={`url(#c${id})`} />
      </g>
      <g transform={`translate(100,${cy}) scale(1.3)`} filter={`url(#g${id})`} dangerouslySetInnerHTML={{ __html: ic }} />
    </svg>
  );
}
