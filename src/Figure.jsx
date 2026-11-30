// Sylwetka (obrys) zależna od poziomu: od chudzielca do potężnego kulturysty.
// Obrys i partie mięśni liczone z tych samych parametrów, więc kolory zawsze trafiają w ciało.
import { LEVELS } from './levels';

const C = 70; // środek w osi X (viewBox 140 × 232)

// parametry sylwetki dla poziomów 0-4 (połowy szerokości)
export const BUILDS = [
  // Nowicjusz: prawie szkielet, wąskie barki, patykowate ręce i nogi
  { neck: 4.2, trap: 0, sh: 19, delt: 3.6, arm: 3, fore: 2.7, ch: 12.5, lat: 0, wa: 11, belly: 0, hip: 12.5, thigh: 5.8, knee: 4.2, calf: 4.2, ankle: 2.5, pec: 0, def: 0 },
  // Średniozaawansowany: zwykły gość, lekko miękki brzuch
  { neck: 5.4, trap: 1, sh: 23, delt: 5, arm: 4.6, fore: 3.9, ch: 15.5, lat: 0.5, wa: 15, belly: 1.8, hip: 15.5, thigh: 8.2, knee: 5, calf: 5.4, ankle: 3, pec: 0.4, def: 0 },
  // Zaawansowany: umięśniona sylwetka plażowa / siłowniana
  { neck: 6.4, trap: 2.6, sh: 28, delt: 7, arm: 6.8, fore: 5.2, ch: 17.5, lat: 3.5, wa: 13.5, belly: 0, hip: 15, thigh: 10.2, knee: 5.6, calf: 6.6, ankle: 3.2, pec: 0.8, def: 1 },
  // Pro: classic physique, szerokie barki, wąska talia, mocne nogi
  { neck: 7.6, trap: 4.5, sh: 32.5, delt: 8.8, arm: 8.6, fore: 6.2, ch: 19, lat: 7, wa: 13, belly: 0, hip: 15.5, thigh: 13, knee: 6.2, calf: 8, ankle: 3.4, pec: 1, def: 2 },
  // Bóg: masywny kulturysta, ogromne kaptury, plecy, ręce i nogi
  { neck: 10, trap: 8, sh: 38, delt: 11, arm: 11.5, fore: 8, ch: 21.5, lat: 10, wa: 16.5, belly: 0, hip: 18, thigh: 16.5, knee: 7.2, calf: 10, ankle: 3.9, pec: 1.3, def: 3 },
];

// gładka zamknięta krzywa przez punkty (Catmull-Rom → Bezier)
function smooth(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t = p1[2] ?? 1; // napięcie: 0 = ostry róg
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * t, p1[1] + ((p2[1] - p0[1]) / 6) * t];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * (p2[2] ?? 1), p2[1] - ((p3[1] - p1[1]) / 6) * (p2[2] ?? 1)];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + ' Z';
}

// geometria jednej sylwetki
function geometry(b) {
  const shX = b.sh; // odległość barku od środka
  // ręce odsunięte od tułowia: im szersze plecy i grubsze ramię, tym dalej
  const elbowX = b.sh + 1.5 + b.lat * 0.4 + b.arm * 0.3;
  const wristX = elbowX + 1.5;
  const legX = Math.max(b.hip * 0.52, b.thigh * 0.95);
  const kneeX = legX - 0.5;

  // lewa połowa obrysu: od szyi w dół po zewnętrznej stronie ręki, z powrotem po wewnętrznej,
  // bok tułowia, noga na zewnątrz i z powrotem do krocza
  const L = [
    // kaptury: im większe, tym wyżej wchodzą na szyję
    [C - b.neck, 29.5 - b.trap * 0.45],
    [C - (b.neck + shX) * 0.46, 36 - b.trap * 0.55],
    [C - shX + b.delt * 0.55, 40 - b.trap * 0.12],
    [C - shX - b.delt * 0.45, 49],
    [C - elbowX - b.arm, 65],
    [C - elbowX - b.arm * 0.6, 86],
    [C - wristX - b.fore - 0.4, 98],
    [C - wristX - b.fore * 0.5, 119],
    [C - wristX - 0.6, 131, 0.6],
    [C - wristX + b.fore * 0.55, 119],
    [C - wristX + b.fore * 0.75, 99],
    [C - elbowX + b.arm * 0.55, 86],
    [C - elbowX + b.arm * 0.8, 67],
    [C - b.ch - 0.5, 53, 0.4],
    [C - b.ch - b.lat, 64],
    [C - b.wa - b.belly, 90],
    [C - b.hip, 106],
    [C - b.hip - b.thigh * 0.08, 124],
    [C - kneeX - b.knee - 0.5, 158],
    [C - kneeX - b.calf - 0.5, 173],
    [C - kneeX - b.ankle - 0.5, 202],
    [C - kneeX - b.ankle - 2.5, 214, 0.5],
    [C - kneeX + b.ankle + 1, 214, 0.5],
    [C - kneeX + b.ankle * 0.9, 202],
    [C - kneeX + b.calf * 0.7, 173],
    [C - kneeX + b.knee * 0.8, 158],
    [C - 2.5, 128],
    [C, 117, 0.3],
  ];
  const R = [...L].reverse().slice(1).map(([x, y, t]) => [2 * C - x, y, t]);
  const outline = smooth([...L, ...R.slice(0, -1)]);

  return { outline, shX, elbowX, wristX, legX, kneeX };
}

function Region({ g, levels, onPick, picked, children }) {
  const l = levels?.[g];
  const fill = l && l.level >= 0 ? LEVELS[l.level].color : 'transparent';
  return (
    <g
      className={`fg-part ${picked === g ? 'on' : ''}`}
      style={{ fill }}
      onClick={onPick ? () => onPick(g) : undefined}
      role={onPick ? 'button' : undefined}
      aria-label={onPick ? `${g}: ${l && l.level >= 0 ? LEVELS[l.level].name : 'brak danych'}` : undefined}
    >
      {children}
    </g>
  );
}

let uid = 0;

export default function Figure({ level = 1, side = 'front', levels, onPick, picked, className = '' }) {
  const b = BUILDS[Math.max(0, Math.min(4, level))];
  const g = geometry(b);
  const id = `fg${++uid}`;
  const both = (fn) => [fn(-1), fn(1)];
  const P = { levels, onPick, picked };
  const headR = 9.5 + b.neck * 0.12;

  return (
    <svg viewBox="0 0 140 232" className={`fg-svg ${className}`} aria-label={side === 'front' ? 'Sylwetka z przodu' : 'Sylwetka z tyłu'}>
      <defs>
        <clipPath id={id}>
          <path d={g.outline} />
        </clipPath>
      </defs>

      {/* ciało */}
      <ellipse className="fg-body" cx={C} cy={16} rx={headR * 0.86} ry={headR} />
      <path className="fg-body" d={g.outline} />

      {/* partie mięśni (przycięte do obrysu) */}
      <g clipPath={`url(#${id})`} className="fg-regions">
        <Region g="Barki" {...P}>
          {both((s) => (
            <ellipse key={s} cx={C + s * (g.shX - b.delt * 0.1)} cy={47} rx={b.delt + 1.5} ry={b.delt + 2.5} />
          ))}
        </Region>
        <Region g="Przedramiona" {...P}>
          {both((s) => (
            <ellipse key={s} cx={C + s * (g.wristX - 0.3)} cy={104} rx={b.fore + 2} ry={17} />
          ))}
        </Region>
        <Region g="Łydki" {...P}>
          {both((s) => (
            <ellipse key={s} cx={C + s * g.kneeX} cy={177} rx={b.calf + 2} ry={17} />
          ))}
        </Region>

        {side === 'front' ? (
          <>
            <Region g="Klatka" {...P}>
              {both((s) => (
                <path
                  key={s}
                  d={`M${C},${43 - b.trap * 0.2} Q${C + s * b.ch * 0.8},${40 - b.trap * 0.3} ${C + s * (b.ch + b.lat * 0.3 + 1)},${48} Q${C + s * b.ch * 0.85},${62 + b.pec * 2} ${C},${59 + b.pec * 2} Z`}
                />
              ))}
            </Region>
            <Region g="Biceps" {...P}>
              {both((s) => (
                <ellipse key={s} cx={C + s * (g.elbowX - 0.2)} cy={68} rx={b.arm + 2} ry={15} />
              ))}
            </Region>
            <Region g="Brzuch" {...P}>
              <rect x={C - b.wa * 0.62} y={63 + b.pec * 2} width={b.wa * 1.24} height={42 - b.pec * 2} rx={5} />
            </Region>
            <Region g="Czworogłowe" {...P}>
              {both((s) => (
                <ellipse key={s} cx={C + s * g.legX} cy={137} rx={b.thigh + 2} ry={24} />
              ))}
            </Region>
          </>
        ) : (
          <>
            <Region g="Plecy" {...P}>
              <path
                d={`M${C - b.neck - 1},28 L${C - (b.neck + g.shX) * 0.5},${36 - b.trap} L${C - b.ch - b.lat - 1},62 L${C - b.wa + 1},94 L${C + b.wa - 1},94 L${C + b.ch + b.lat + 1},62 L${C + (b.neck + g.shX) * 0.5},${36 - b.trap} L${C + b.neck + 1},28 Z`}
              />
            </Region>
            <Region g="Triceps" {...P}>
              {both((s) => (
                <ellipse key={s} cx={C + s * (g.elbowX - 0.2)} cy={68} rx={b.arm + 2} ry={15} />
              ))}
            </Region>
            <Region g="Pośladki" {...P}>
              {both((s) => (
                <ellipse key={s} cx={C + s * (b.hip * 0.48)} cy={110} rx={b.hip * 0.55} ry={9.5} />
              ))}
            </Region>
            <Region g="Dwugłowe uda" {...P}>
              {both((s) => (
                <ellipse key={s} cx={C + s * g.legX} cy={142} rx={b.thigh + 2} ry={21} />
              ))}
            </Region>
          </>
        )}
      </g>

      {/* linie mięśni: im wyższy poziom, tym więcej definicji */}
      <g className="fg-lines">
        {side === 'front' ? (
          <>
            {b.def >= 0 && <path d={`M${C},${44} L${C},${63 + b.pec * 2}`} />}
            {both((s) => (
              <path key={`p${s}`} d={`M${C},${59 + b.pec * 2} Q${C + s * b.ch * 0.8},${62 + b.pec * 2} ${C + s * (b.ch + b.lat * 0.3)},${49}`} />
            ))}
            {b.def >= 1 && (
              <>
                <path d={`M${C},${66} L${C},${104}`} />
                {[75, 84, 93].slice(0, b.def + 1).map((y) => (
                  <path key={y} d={`M${C - b.wa * 0.55},${y} Q${C},${y + 1.5} ${C + b.wa * 0.55},${y}`} />
                ))}
              </>
            )}
            {b.def >= 1 &&
              both((s) => (
                <path key={`q${s}`} d={`M${C + s * (g.legX + b.thigh * 0.7)},${124} Q${C + s * (g.legX - b.thigh * 0.1)},${142} ${C + s * (g.legX - b.thigh * 0.45)},${156}`} />
              ))}
            {b.def >= 2 &&
              both((s) => (
                <path key={`d${s}`} d={`M${C + s * (g.shX - b.delt * 0.6)},${42} Q${C + s * (g.shX - b.delt * 1.1)},${50} ${C + s * (g.shX - b.delt * 0.5)},${56}`} />
              ))}
          </>
        ) : (
          <>
            <path d={`M${C},${30} L${C},${104}`} />
            {b.def >= 1 &&
              both((s) => (
                <path key={`s${s}`} d={`M${C + s * 3},${44} Q${C + s * (b.ch * 0.7)},${48} ${C + s * (b.ch * 0.55)},${62}`} />
              ))}
            {b.def >= 2 &&
              both((s) => <path key={`l${s}`} d={`M${C + s * (b.ch * 0.4)},${70} Q${C + s * (b.wa * 0.7)},${84} ${C + s * 2},${96}`} />)}
            {both((s) => (
              <path key={`g${s}`} d={`M${C},${104} Q${C + s * b.hip * 0.5},${122} ${C + s * (b.hip - 1)},${112}`} />
            ))}
          </>
        )}
      </g>

      {/* obrys na wierzchu */}
      <ellipse className="fg-stroke" cx={C} cy={16} rx={headR * 0.86} ry={headR} />
      <path className="fg-stroke" d={g.outline} />
    </svg>
  );
}
