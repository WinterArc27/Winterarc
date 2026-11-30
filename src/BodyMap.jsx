import { useMemo, useState } from 'react';
import { LEVELS, groupLevels, overallLevel, progressScore } from './levels';
import { fmt } from './lib';
import Figure from './Figure';
import Info from './Info';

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
  <span
    className="lvl-tag"
    style={{ background: level >= 0 ? LEVELS[level].color : 'var(--fill-4)', color: level >= 0 ? LEVELS[level].ink : 'var(--text)' }}
  >
    {level >= 0 ? LEVELS[level].name : 'brak danych'}
  </span>
);

const monthsLabel = (m) => (m === 1 ? 'miesiąc' : m < 5 ? `${m} miesiące` : `${m} miesięcy`);

// skala 0-100 z kropką; pięć odcinków w kolorach poziomów
function Scale({ score }) {
  return (
    <div className="scale" aria-label={`Wynik ${score ?? 0} na 100`}>
      <div className="scale-bar">
        {LEVELS.map((l) => (
          <i key={l.name} style={{ background: l.color }} />
        ))}
        {score !== null && <span className="scale-dot" style={{ left: `${score}%` }} />}
      </div>
      <div className="scale-nums">
        <span>0</span>
        <b>{score ?? '–'}</b>
        <span>100</span>
      </div>
    </div>
  );
}

// Ludzik: kształt sylwetki = średni poziom partii, kolory partii = ich poziomy.
// Widok główny: stan aktualny (najlepsze wyniki do dziś). Kliknięcie: porównanie
// „Wcześniej → Teraz”, z suwakiem 1-12 miesięcy wstecz, przód albo tył.
export default function BodyMap({ workouts, uid, person, weights, isMe, startCompare = false }) {
  const [compare, setCompare] = useState(startCompare);
  const [months, setMonths] = useState(3);
  const [side, setSide] = useState('front');
  const [picked, setPicked] = useState(null);

  const from = sinceMonths(months);
  const bwNow = weightAt(weights, Date.now(), person?.body_weight_kg);
  // każda seria liczona względem wagi z jej dnia (dla siebie z dziennika wagi, dla innych z profilu)
  const bwFn = useMemo(() => (t) => weightAt(weights, t, person?.body_weight_kg), [weights, person?.body_weight_kg]);
  const now = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex), [workouts, uid, bwFn, person?.sex]);
  const then = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, from), [workouts, uid, bwFn, person?.sex, from]);
  const lvNow = overallLevel(now);
  const lvThen = overallLevel(then);
  const scoreNow = progressScore(now);
  const scoreThen = progressScore(then);
  const pick = (g) => setPicked(picked === g ? null : g);

  if (!bwNow) {
    return (
      <div className="card">
        <h3>Twoja sylwetka</h3>
        <p className="mute small">
          {isMe ? 'Wpisz masę ciała (Profil albo Masa ciała niżej), żeby policzyć poziom.' : 'Ta osoba nie ma wpisanej masy ciała.'}
        </p>
      </div>
    );
  }

  if (!compare) {
    return (
      <div className="card">
        <button className="fig-pair fig-btn" onClick={() => setCompare(true)} aria-label="Pokaż porównanie wcześniej i teraz">
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lvNow)} side="front" levels={now} />
          </div>
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lvNow)} side="back" levels={now} />
          </div>
        </button>
        <div className="lvl-name">
          <span style={lvNow >= 0 ? { background: LEVELS[lvNow].color, color: LEVELS[lvNow].ink } : { color: 'var(--mute)' }}>
            {lvNow >= 0 ? LEVELS[lvNow].name : 'Brak danych'}
          </span>
        </div>
        <Scale score={scoreNow} />
        <p className="mute small center-text" style={{ margin: '8px 0 0' }}>
          Dotknij sylwetki, żeby zobaczyć postęp w czasie.
        </p>
      </div>
    );
  }

  const p = picked ? now[picked] : null;
  const pThen = picked ? then[picked] : null;
  const diff = scoreNow !== null && scoreThen !== null ? scoreNow - scoreThen : null;

  return (
    <div className="card">
      <div className="row between">
        <h3>Postęp</h3>
        <button className="btn small" onClick={() => setCompare(false)}>
          Zamknij
        </button>
      </div>

      <label className="field" style={{ marginTop: 8 }}>
        Porównaj z: <b style={{ color: 'var(--text)' }}>{monthsLabel(months)} temu</b>
        <input
          type="range"
          className="slider"
          min={1}
          max={12}
          step={1}
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          aria-label="Ile miesięcy wstecz"
        />
        <span className="slider-ends">
          <span>1 mies.</span>
          <span>12 mies.</span>
        </span>
      </label>

      <div className="tabs">
        <button className={`chip ${side === 'front' ? 'on' : ''}`} onClick={() => setSide('front')}>
          Przód
        </button>
        <button className={`chip ${side === 'back' ? 'on' : ''}`} onClick={() => setSide('back')}>
          Tył
        </button>
      </div>

      <div className="fig-pair compare">
        <div>
          <div className="lbl-top">Wcześniej</div>
          <Figure sex={person?.sex} level={Math.max(0, lvThen)} side={side} levels={then} onPick={pick} picked={picked} />
          <div className="lbl">
            <Badge level={lvThen} />
            <div className="mute small">{scoreThen ?? '–'} / 100</div>
          </div>
        </div>
        <div className="arrow" aria-hidden="true">
          →
        </div>
        <div>
          <div className="lbl-top">Teraz</div>
          <Figure sex={person?.sex} level={Math.max(0, lvNow)} side={side} levels={now} onPick={pick} picked={picked} />
          <div className="lbl">
            <Badge level={lvNow} />
            <div className="mute small">{scoreNow ?? '–'} / 100</div>
          </div>
        </div>
      </div>

      {diff !== null && (
        <p className={`center-text small ${diff > 0 ? 'up' : diff < 0 ? 'down' : 'mute'}`} style={{ margin: '4px 0 0' }}>
          {diff > 0 ? `+${diff} pkt postępu` : diff < 0 ? `${diff} pkt` : 'bez zmian'} w {monthsLabel(months)}
        </p>
      )}
      {scoreThen === null && <p className="center-text small mute" style={{ margin: '4px 0 0' }}>Brak treningów sprzed {monthsLabel(months)}.</p>}

      {p ? (
        <div className="bm-info">
          <div className="row between">
            <b>{picked}</b>
            <span className="row" style={{ gap: 4 }}>
              <Badge level={pThen.level} />→<Badge level={p.level} />
            </span>
          </div>
          <div className="mute small" style={{ marginTop: 4 }}>
            {pThen.best ? `Wcześniej: ${fmt(pThen.ratio, 2)}× masy ciała` : 'Wcześniej: brak danych'}
            {' · '}
            {p.best ? `teraz: ${fmt(p.ratio, 2)}× (${p.best.name}${p.best.w ? `, ${fmt(p.best.w)} kg × ${p.best.r}` : ''})` : 'teraz: brak danych'}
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
          Dotknij partii mięśni, żeby zobaczyć, jak się zmieniła.
        </p>
      )}

      <div className="lvl-legend">
        {LEVELS.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
        <span>
          <i style={{ background: 'var(--body-fill)' }} />
          brak danych
        </span>
      </div>
      <Info short="Kolor = siła partii względem wagi" style={{ marginTop: 8 }}>
        Kolor partii to najlepszy szacowany max względem masy ciała (z RPE/RIR i płcią). Każde ćwiczenie jest przeliczane na
        główne ćwiczenie partii (np. hantle na wyciskanie sztangi), a jeśli w danej partii robisz wolny ciężar, to on jest
        podstawą, bo maszyny i wyciągi różnią się między siłowniami. Sylwetka pokazuje średni poziom wszystkich partii, a wynik
        0–100 to ten sam średni poziom w skali punktowej. Progi są orientacyjne.
      </Info>
    </div>
  );
}
