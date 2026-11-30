import { useMemo, useState } from 'react';
import { LEVELS, groupLevels, overallLevel } from './levels';
import { fmt } from './lib';
import Figure from './Figure';

export const RANGES = [
  [1, '1 mies.'],
  [3, '3 mies.'],
  [12, '12 mies.'],
];
export const sinceMonths = (m) => {
  const d = new Date();
  d.setMonth(d.getMonth() - m);
  return d.getTime();
};

// najbliższy wpis wagi na dany moment (wcześniejszy, a jak brak, to późniejszy), inaczej waga z profilu
export function weightAt(weights, t, fallback) {
  const list = (weights || []).filter((x) => x.weight_kg);
  let before = null;
  for (const x of list) {
    if (new Date(x.day).getTime() <= t) before = x;
    else return Number((before || x).weight_kg);
  }
  return Number(before?.weight_kg) || Number(fallback) || 0;
}

const Badge = ({ level }) => (
  <span className="lvl-tag" style={{ background: level >= 0 ? LEVELS[level].color : 'var(--fill-4)' }}>
    {level >= 0 ? LEVELS[level].name : 'brak danych'}
  </span>
);

// Ludzik: kształt sylwetki = średni poziom partii, kolory partii = ich poziomy.
// Zakres (1/3/12 mies.) dotyczy tylko ludzika: liczą się najlepsze wyniki z tego okresu.
// Kliknięcie: porównanie obok siebie, przed okresem vs teraz.
export default function BodyMap({ workouts, uid, person, weights, isMe }) {
  const [range, setRange] = useState(3);
  const [compare, setCompare] = useState(false);
  const [side, setSide] = useState('front');
  const [picked, setPicked] = useState(null);

  const from = sinceMonths(range);
  const bwNow = weightAt(weights, Date.now(), person?.body_weight_kg);
  const bwThen = weightAt(weights, from, person?.body_weight_kg);
  const now = useMemo(() => groupLevels(workouts, uid, bwNow, person?.sex, from), [workouts, uid, bwNow, person?.sex, from]);
  const then = useMemo(() => groupLevels(workouts, uid, bwThen, person?.sex, -Infinity, from), [workouts, uid, bwThen, person?.sex, from]);
  const lvNow = overallLevel(now);
  const lvThen = overallLevel(then);
  const pick = (g) => setPicked(picked === g ? null : g);

  if (!bwNow) {
    return (
      <div className="card">
        <h3>Poziom sylwetki</h3>
        <p className="mute small">
          {isMe ? 'Wpisz masę ciała (Profil albo Masa ciała niżej), żeby policzyć poziomy.' : 'Ta osoba nie ma wpisanej masy ciała.'}
        </p>
      </div>
    );
  }

  const p = picked ? now[picked] : null;
  const pThen = picked ? then[picked] : null;

  return (
    <div className="card">
      <div className="tabs">
        {RANGES.map(([m, label]) => (
          <button key={m} className={`chip ${range === m ? 'on' : ''}`} onClick={() => setRange(m)}>
            {label}
          </button>
        ))}
      </div>

      <div className="overall">
        <h3>Poziom sylwetki</h3>
        <Badge level={lvNow} />
      </div>

      {!compare ? (
        <>
          <button className="fig-pair fig-btn" onClick={() => setCompare(true)} aria-label="Pokaż porównanie przed i teraz">
            <div>
              <Figure level={Math.max(0, lvNow)} side="front" levels={now} />
              <div className="lbl">przód</div>
            </div>
            <div>
              <Figure level={Math.max(0, lvNow)} side="back" levels={now} />
              <div className="lbl">tył</div>
            </div>
          </button>
          <p className="mute small center-text" style={{ margin: '4px 0 0' }}>
            Kliknij ludzika, żeby porównać z okresem sprzed {range === 1 ? 'miesiąca' : `${range} miesięcy`}.
          </p>
        </>
      ) : (
        <>
          <div className="row between" style={{ marginTop: 4 }}>
            <div className="tabs" style={{ margin: 0, flex: 1 }}>
              <button className={`chip ${side === 'front' ? 'on' : ''}`} onClick={() => setSide('front')}>
                Przód
              </button>
              <button className={`chip ${side === 'back' ? 'on' : ''}`} onClick={() => setSide('back')}>
                Tył
              </button>
            </div>
            <button className="btn small" onClick={() => setCompare(false)} style={{ marginLeft: 8 }}>
              Zamknij
            </button>
          </div>
          <div className="fig-pair">
            <div>
              <Figure level={Math.max(0, lvThen)} side={side} levels={then} onPick={pick} picked={picked} />
              <div className="lbl">
                przed ({range === 1 ? 'miesiąc' : `${range} mies.`} temu)
                <br />
                <Badge level={lvThen} />
              </div>
            </div>
            <div>
              <Figure level={Math.max(0, lvNow)} side={side} levels={now} onPick={pick} picked={picked} />
              <div className="lbl">
                teraz
                <br />
                <Badge level={lvNow} />
              </div>
            </div>
          </div>

          {p ? (
            <div className="bm-info">
              <div className="row between">
                <b>{picked}</b>
                <span className="row" style={{ gap: 4 }}>
                  <Badge level={pThen.level} />→<Badge level={p.level} />
                </span>
              </div>
              <div className="mute small" style={{ marginTop: 4 }}>
                {pThen.best ? `Przed: ${fmt(pThen.ratio, 2)}× masy ciała` : 'Przed: brak danych'}
                {' · '}
                {p.best ? `teraz: ${fmt(p.ratio, 2)}× (${p.best.name}, szac. max ${fmt(p.best.e1rm, 1)} kg)` : 'teraz: brak serii w tym okresie'}
                {p.best && p.nextAt ? ` · do poziomu ${LEVELS[p.level + 1].name}: ${fmt(p.nextAt, 2)}×` : ''}
              </div>
              {p.best && (
                <div className="lvl-bar">
                  <i style={{ width: `${Math.round(p.next * 100)}%`, background: LEVELS[p.level].color }} />
                </div>
              )}
            </div>
          ) : (
            <p className="mute small center-text" style={{ margin: '6px 0 0' }}>
              Kliknij partię, żeby zobaczyć, jak się zmieniła.
            </p>
          )}
        </>
      )}

      <div className="lvl-legend">
        {LEVELS.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
        <span>
          <i style={{ background: 'var(--fill-4)' }} />
          brak danych
        </span>
      </div>
      <p className="mute small" style={{ margin: '8px 0 0' }}>
        Kolor partii = najlepszy szacowany max z wybranego okresu względem masy ciała (z RPE/RIR i płcią). Kształt sylwetki =
        średni poziom partii. Progi są orientacyjne.
      </p>
    </div>
  );
}
