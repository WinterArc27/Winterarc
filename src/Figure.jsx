// Sylwetka (obrys) zależna od poziomu: od chudzielca do potężnego kulturysty.
// Obrys i partie mięśni liczone z tych samych parametrów, więc kolory zawsze trafiają w ciało.
import { LEVELS } from './levels';

const C = 70; // środek w osi X (viewBox 140 × 232)

// parametry sylwetki dla poziomów 0-4 (połowy szerokości)
export const BUILDS = [
  // Nowicjusz: „skinny fat”, wąskie barki, miękka talia
  { neck: 4.6, trap: 0.5, sh: 20, delt: 4, arm: 3.6, fore: 3.2, ch: 13.5, lat: 0, wa: 13.5, belly: 1.5, hip: 14, thigh: 7, knee: 4.6, calf: 4.8, ankle: 2.6, pec: 0, def: 0 },
  // Średniozaawansowany: więcej mięśni, mniej tłuszczu
  { neck: 5.4, trap: 1.2, sh: 23.5, delt: 5.4, arm: 4.8, fore: 4, ch: 15.5, lat: 1, wa: 13.5, belly: 0.3, hip: 14.5, thigh: 8.4, knee: 5, calf: 5.6, ankle: 3, pec: 0.4, def: 1 },
  // Zaawansowany: sylwetka plażowa
  { neck: 6.3, trap: 2.6, sh: 27.5, delt: 7, arm: 6.6, fore: 5.1, ch: 17.5, lat: 3.5, wa: 13, belly: 0, hip: 14.8, thigh: 10, knee: 5.6, calf: 6.6, ankle: 3.2, pec: 0.8, def: 2 },
  // Pro: classic physique, szerokie barki, wąska talia, mocne nogi
  { neck: 7.5, trap: 4.5, sh: 32, delt: 8.8, arm: 8.4, fore: 6.2, ch: 19, lat: 7, wa: 12.8, belly: 0, hip: 15.4, thigh: 12.8, knee: 6.2, calf: 8, ankle: 3.4, pec: 1, def: 3 },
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
  const wristX = elbowX + 3 + b.arm * 0.15; // ręce lekko odsunięte (postawa „A”)
  const hw = Math.max(3.2, b.fore * 0.8 + 0.9); // szerokość dłoni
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
    [C - wristX - b.fore * 0.5, 118],
    // dłoń: zewnętrzna krawędź, palce, kciuk
    [C - wristX - hw - 0.3, 125],
    [C - wristX - hw * 0.55, 133.5],
    [C - wristX + 0.3, 136, 0.6],
    [C - wristX + hw * 0.6, 133],
    [C - wristX + hw + 1.2, 126.5, 0.5],
    [C - wristX + hw * 0.65, 122],
    [C - wristX + b.fore * 0.55, 117.5],
    [C - wristX + b.fore * 0.75, 99],
    [C - elbowX + b.arm * 0.55, 86],
    [C - elbowX + b.arm * 0.8, 67],
    [C - b.ch - 0.5, 53, 0.4],
    [C - b.ch - b.lat, 64],
    [C - b.wa - b.belly, 90],
    [C - b.hip, 106],
    // udo: łagodne wybrzuszenie i zwężenie do kolana
    [C - (b.hip + legX + b.thigh * 0.9) / 2, 119],
    [C - Math.max(b.hip, legX + b.thigh * 0.92), 131],
    [C - Math.max(b.hip - 1, legX + b.thigh * 0.62), 146],
    [C - kneeX - b.knee - 0.5, 158],
    [C - kneeX - b.calf - 0.5, 173],
    [C - kneeX - b.ankle - 0.5, 202],
    [C - kneeX - b.ankle - 2.5, 214, 0.5],
    [C - kneeX + b.ankle + 1, 214, 0.5],
    [C - kneeX + b.ankle * 0.9, 202],
    [C - kneeX + b.calf * 0.7, 173],
    [C - kneeX + b.knee * 0.8, 158],
    [C - Math.max(2, legX - b.thigh * 0.72), 142], // wewnętrzna strona uda
    [C - 2.5, 128],
    [C, 117, 0.3],
  ];
  const R = [...L].reverse().slice(1).map(([x, y, t]) => [2 * C - x, y, t]);
  const outline = smooth([...L, ...R.slice(0, -1)]);

  return { outline, shX, elbowX, wristX, legX, kneeX, hw };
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
            {/* szyja */}
            {both((s) => (
              <path key={`n${s}`} d={`M${C + s * (b.neck - 1)},${24} Q${C + s * (b.neck * 0.4)},${33} ${C + s * 1.5},${40 - b.trap * 0.2}`} />
            ))}
            {/* obojczyki */}
            {both((s) => (
              <path key={`k${s}`} d={`M${C + s * 2},${41 - b.trap * 0.2} Q${C + s * (g.shX * 0.5)},${39 - b.trap * 0.3} ${C + s * (g.shX - b.delt * 0.4)},${41 - b.trap * 0.1}`} />
            ))}
            {/* mostek i dół klatki */}
            <path d={`M${C},${43} L${C},${59 + b.pec * 2}`} />
            {both((s) => (
              <path key={`p${s}`} d={`M${C},${59 + b.pec * 2} Q${C + s * b.ch * 0.8},${62 + b.pec * 2} ${C + s * (b.ch + b.lat * 0.3)},${49}`} />
            ))}
            {/* barki: przedni akton */}
            {both((s) => (
              <path key={`d${s}`} d={`M${C + s * (g.shX - b.delt * 0.5)},${42} Q${C + s * (g.shX - b.delt * 1.0)},${51} ${C + s * (g.elbowX - b.arm * 0.4)},${58}`} />
            ))}
            {/* biceps i przedramię */}
            {both((s) => (
              <path key={`b${s}`} d={`M${C + s * (g.elbowX + b.arm * 0.2)},${58} Q${C + s * (g.elbowX - b.arm * 0.5)},${70} ${C + s * (g.elbowX + b.arm * 0.1)},${82}`} />
            ))}
            {both((s) => (
              <path key={`f${s}`} d={`M${C + s * (g.elbowX + b.arm * 0.3)},${88} Q${C + s * (g.wristX - b.fore * 0.6)},${100} ${C + s * (g.wristX + b.fore * 0.1)},${115}`} />
            ))}
            {/* brzuch */}
            <path d={`M${C},${63 + b.pec * 2} L${C},${104}`} />
            {b.def >= 1 &&
              [72, 81, 90, 98].slice(0, Math.min(4, b.def + 1)).map((y) => (
                <path key={y} d={`M${C - b.wa * 0.5},${y} Q${C},${y + 1.6} ${C + b.wa * 0.5},${y}`} />
              ))}
            {/* boki brzucha */}
            {b.def >= 1 &&
              both((s) => <path key={`o${s}`} d={`M${C + s * (b.wa * 0.62)},${66} Q${C + s * (b.wa * 0.72)},${86} ${C + s * (b.wa * 0.5)},${104}`} />)}
            {/* zębate */}
            {b.def >= 2 &&
              both((s) =>
                [58, 63, 68].map((y, i) => (
                  <path key={`z${s}${i}`} d={`M${C + s * (b.ch + b.lat * 0.5 - 1)},${y} L${C + s * (b.ch + b.lat * 0.2 - 4)},${y + 2}`} />
                ))
              )}
            {/* pachwiny */}
            {both((s) => <path key={`h${s}`} d={`M${C + s * (b.hip - 1)},${106} Q${C + s * (b.hip * 0.45)},${112} ${C + s * 1.5},${118}`} />)}
            {/* uda: łza, mięsień prosty */}
            {both((s) => (
              <path key={`q${s}`} d={`M${C + s * (g.legX + b.thigh * 0.75)},${124} Q${C + s * (g.legX + b.thigh * 0.1)},${142} ${C + s * (g.legX - b.thigh * 0.45)},${157}`} />
            ))}
            {b.def >= 1 &&
              both((s) => (
                <path key={`r${s}`} d={`M${C + s * (g.legX - b.thigh * 0.5)},${138} Q${C + s * (g.legX - b.thigh * 0.8)},${150} ${C + s * (g.legX - b.thigh * 0.35)},${157}`} />
              ))}
            {/* kolana i piszczele */}
            {both((s) => <ellipse key={`kn${s}`} cx={C + s * g.kneeX} cy={161} rx={b.knee * 0.55} ry={3.2} />)}
            {both((s) => (
              <path key={`c${s}`} d={`M${C + s * (g.kneeX - b.calf * 0.3)},${168} Q${C + s * (g.kneeX + b.calf * 0.15)},${184} ${C + s * (g.kneeX - b.ankle * 0.2)},${200}`} />
            ))}
          </>
        ) : (
          <>
            {/* kręgosłup */}
            <path d={`M${C},${27} L${C},${104}`} />
            {/* kaptury */}
            {both((s) => (
              <path key={`t${s}`} d={`M${C + s * (b.neck - 0.5)},${27 - b.trap * 0.3} Q${C + s * (b.ch * 0.6)},${42} ${C + s * 2},${56 + b.trap * 0.4}`} />
            ))}
            {/* łopatki */}
            {both((s) => (
              <path key={`s${s}`} d={`M${C + s * 4},${44} Q${C + s * (b.ch * 0.85)},${46} ${C + s * (b.ch * 0.7)},${62}`} />
            ))}
            {/* tylny akton barku */}
            {both((s) => (
              <path key={`d${s}`} d={`M${C + s * (g.shX - b.delt * 0.6)},${42} Q${C + s * (g.shX - b.delt * 1.1)},${50} ${C + s * (g.elbowX - b.arm * 0.6)},${57}`} />
            ))}
            {/* najszersze: litera V */}
            {b.def >= 1 &&
              both((s) => (
                <path key={`l${s}`} d={`M${C + s * (b.ch + b.lat * 0.6)},${60} Q${C + s * (b.wa * 0.9)},${82} ${C + s * 2.5},${97}`} />
              ))}
            {/* triceps (podkowa) */}
            {both((s) => (
              <path key={`tr${s}`} d={`M${C + s * (g.elbowX - b.arm * 0.6)},${60} Q${C + s * (g.elbowX + b.arm * 0.5)},${70} ${C + s * (g.elbowX - b.arm * 0.1)},${80}`} />
            ))}
            {both((s) => (
              <path key={`f${s}`} d={`M${C + s * (g.elbowX - b.arm * 0.2)},${88} Q${C + s * (g.wristX + b.fore * 0.5)},${100} ${C + s * (g.wristX - b.fore * 0.1)},${115}`} />
            ))}
            {/* dół pleców */}
            {b.def >= 2 && <path d={`M${C - b.wa * 0.45},${92} Q${C},${100} ${C + b.wa * 0.45},${92}`} />}
            {/* pośladki */}
            <path d={`M${C},${104} L${C},${120}`} />
            {both((s) => (
              <path key={`g${s}`} d={`M${C + s * 1},${121} Q${C + s * b.hip * 0.6},${125} ${C + s * (b.hip - 0.5)},${116}`} />
            ))}
            {/* dwugłowe: podział */}
            {both((s) => <path key={`h${s}`} d={`M${C + s * g.legX},${128} Q${C + s * (g.legX + 0.8)},${145} ${C + s * g.legX},${160}`} />)}
            {/* łydki: dwie głowy */}
            {both((s) => (
              <path key={`c${s}`} d={`M${C + s * (g.kneeX - b.calf * 0.7)},${170} Q${C + s * g.kneeX},${188} ${C + s * (g.kneeX + b.calf * 0.7)},${170}`} />
            ))}
            {both((s) => <path key={`c2${s}`} d={`M${C + s * g.kneeX},${166} L${C + s * g.kneeX},${184}`} />)}
          </>
        )}
      </g>

      {/* obrys na wierzchu */}
      <ellipse className="fg-stroke" cx={C} cy={16} rx={headR * 0.86} ry={headR} />
      <path className="fg-stroke" d={g.outline} />
    </svg>
  );
}
