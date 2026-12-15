import { Fragment, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { LEVELS, BANDS, groupLevels, overallLevel, progressScore } from './levels';
import { exThresholds } from './standards';
import { fmt, fmtDateLong, e1rm, setLoad, effortText, effortName, sexFactor, isBodyweight, hasPulley } from './lib';
import Figure, { GROUPS } from './Figure';
import { OwnWorkoutView } from './workoutActions';
import Info from './Info';
import { useI18n, tt, exLabel } from './i18n';
import ExThumb from './ExThumb.jsx';
import Chevron from './Chevron';
import MaxCalc from './MaxCalc';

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
    {level >= 0 ? tt(LEVELS[level].name) : tt('brak danych')}
  </span>
);

const monthsLabel = (m) => (m === 1 ? tt('miesiąc') : tt('{m} mies.', { m }));

// skala 0-100 z kropką; pięć odcinków w kolorach poziomów
function Scale({ score }) {
  return (
    <div className="scale" aria-label={tt('Wynik {n} na 100', { n: score ?? 0 })}>
      <div className="scale-bar">
        {LEVELS.map((l, i) => (
          <i key={l.name} style={{ background: l.color, flex: `${BANDS[i + 1] - BANDS[i]} 1 0` }} />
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
// Widok główny (karta): stan aktualny. Klik = pełny ekran „Wynik siły” (wskaźnik 0–100, poziom, legenda,
// okres do porównania). Klik w partię = od razu ekran partii: poziom, najlepsze ćwiczenia, historia wyniku.
// ekran ćwiczenia po nazwie (z listy progresu ćwiczeń); gdy ćwiczenie nie ma wyniku 0–100, pokazuje `fallback`
export function ExerciseByName({ me, workouts, uid, person, weights, name, onClose, backTo = null, fallback = null }) {
  const bwNow = weightAt(weights, Date.now(), person?.body_weight_kg);
  const bwFn = useMemo(() => (tm) => weightAt(weights, tm, person?.body_weight_kg), [weights, person?.body_weight_kg]);
  const now = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex), [workouts, uid, bwFn, person?.sex]);
  const g = GROUPS.find((k) => now[k]?.exs?.[name]);
  if (!bwNow || !g) return fallback;
  return <ExerciseView me={me} x={now[g].exs[name]} g={g} sex={person?.sex} who={person?.name} bwNow={bwNow} workouts={workouts} uid={uid} bwFn={bwFn} onClose={onClose} backTo={backTo} />;
}

export default function BodyMap({ me, workouts, uid, person, weights, isMe, startCompare = false, reopen = null, onReopened }) {
  const { t } = useI18n();
  if (reopen?.src === 'list') reopen = null; // powrót do listy progresu ćwiczeń, nie do „Wynik siły”
  const [open, setOpen] = useState(startCompare || Boolean(reopen));
  const bwNow = weightAt(weights, Date.now(), person?.body_weight_kg);
  const bwFn = useMemo(() => (tm) => weightAt(weights, tm, person?.body_weight_kg), [weights, person?.body_weight_kg]);
  const now = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex), [workouts, uid, bwFn, person?.sex]);
  const lvNow = overallLevel(now);
  const scoreNow = progressScore(now);

  if (!bwNow) {
    return (
      <div className="card">
        <h3>{t('Twoja sylwetka')}</h3>
        <p className="mute small">
          {isMe ? t('Wpisz masę ciała (Profil albo Masa ciała niżej), żeby policzyć poziom.') : t('Ta osoba nie ma wpisanej masy ciała.')}
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="card">
        <button className="fig-pair fig-btn" onClick={() => setOpen(true)} aria-label={t('Pokaż wynik siły')}>
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lvNow)} side="front" levels={now} />
          </div>
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lvNow)} side="back" levels={now} />
          </div>
        </button>
        <div className="lvl-name">
          <span style={lvNow >= 0 ? { background: LEVELS[lvNow].color, color: LEVELS[lvNow].ink } : { color: 'var(--mute)' }}>
            {lvNow >= 0 ? t(LEVELS[lvNow].name) : t('Brak danych')}
          </span>
        </div>
        <Scale score={scoreNow} />
        <p className="mute small center-text" style={{ margin: 'var(--sp-4) 0 0' }}>
          {t('Dotknij sylwetki, żeby zobaczyć szczegóły.')}
        </p>
      </div>
      {open && <StrengthView me={me} workouts={workouts} uid={uid} person={person} bwFn={bwFn} bwNow={bwNow} now={now} reopen={reopen} onReopened={onReopened} onClose={() => setOpen(false)} />}
    </>
  );
}

// łuk 240° (od lewego dołu przez górę do prawego dołu), kolory poziomów i kropka na wyniku
function Gauge({ score }) {
  const R = 80;
  const C = 100;
  const ang = (v) => ((150 + (240 * v) / 100) * Math.PI) / 180;
  const pt = (v) => [C + R * Math.cos(ang(v)), C + R * Math.sin(ang(v))];
  const arc = (a, b) => {
    const [x0, y0] = pt(a);
    const [x1, y1] = pt(b);
    return `M ${x0} ${y0} A ${R} ${R} 0 ${(240 * (b - a)) / 100 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const [dx, dy] = pt(score ?? 0);
  return (
    <svg viewBox="0 0 200 175" className="gauge" aria-hidden="true">
      <path d={arc(0, 100)} className="gauge-track" />
      {LEVELS.map((l, i) => (
        <path key={l.name} d={arc(BANDS[i] + (i ? 0.6 : 0), BANDS[i + 1] - (i < 4 ? 0.6 : 0))} stroke={l.color} className="gauge-seg" style={{ opacity: score !== null && score >= BANDS[i] ? 1 : 0.28 }} />
      ))}
      {score !== null && <circle cx={dx} cy={dy} r="7" className="gauge-dot" />}
    </svg>
  );
}

function Legend() {
  const { t } = useI18n();
  return (
    <div className="lvl-legend center">
      {LEVELS.map((l) => (
        <span key={l.name}>
          <i style={{ background: l.color }} />
          {t(l.name)}
        </span>
      ))}
    </div>
  );
}

// początek okresu: N miesięcy temu albo pierwszy trening (gdy wcześniejszy niż początek okresu)
function useFirst(workouts, uid) {
  return useMemo(() => {
    let m = Infinity;
    for (const w of workouts) if (w.user_id === uid) m = Math.min(m, new Date(w.started_at).getTime());
    return m;
  }, [workouts, uid]);
}
const periodStart = (months, first) => {
  const s = months ? sinceMonths(months) : first;
  // bez treningów sprzed okresu porównujemy ze stanem po dniu pierwszego treningu
  return first >= s && first < Infinity ? new Date(first).setHours(24, 0, 0, 0) : s;
};

// prosty wykres liniowy (wartości null = brak danych), oś Y z marginesem
function LineChart({ pts, label }) {
  const vals = pts.filter((x) => x.v !== null).map((x) => x.v);
  if (vals.length < 2) return <p className="mute small">{tt('Za mało danych w tym okresie.')}</p>;
  const pad = Math.max(1, (Math.max(...vals) - Math.min(...vals)) * 0.15);
  const lo = Math.max(0, Math.floor(Math.min(...vals) - pad));
  const hi = Math.ceil(Math.max(...vals) + pad);
  const n = pts.length - 1 || 1;
  const X = (i) => 26 + (i / n) * 268;
  const Y = (v) => 110 - ((v - lo) / Math.max(1, hi - lo)) * 96;
  const line = pts.map((x, i) => (x.v === null ? null : [X(i), Y(x.v)])).filter(Boolean);
  const last = line[line.length - 1];
  return (
    <svg viewBox="0 0 300 120" className="mv-chart" aria-label={label}>
      <text x="0" y={Y(hi) + 4} className="mv-axis">{fmt(hi, 0)}</text>
      <text x="0" y={Y(lo) + 4} className="mv-axis">{fmt(lo, 0)}</text>
      <polygon points={`${line[0][0]},116 ${line.map((q) => q.join(',')).join(' ')} ${last[0]},116`} className="mv-area" />
      <polyline points={line.map((q) => q.join(',')).join(' ')} className="mv-line" />
      <circle cx={last[0]} cy={last[1]} r="4" className="mv-dot" />
    </svg>
  );
}

// suwak 1–12 miesięcy
function MonthSlider({ value, onChange, label }) {
  const { t } = useI18n();
  return (
    <label className="field sv-slider">
      <span className="row between">
        <span>{label}</span>
        <b>{t('{m} mies.', { m: value })}</b>
      </span>
      <input type="range" className="slider" min={1} max={12} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <span className="slider-ends">
        <span>{t('1 mies.')}</span>
        <span>{t('12 mies.')}</span>
      </span>
    </label>
  );
}

// wynik sylwetki w 12 punktach od `start` do dziś
function useScoreHistory(workouts, uid, bwFn, sex, start, pick) {
  return useMemo(() => {
    const end = Date.now();
    const s = Math.min(start, end - 864e5);
    const out = [];
    for (let i = 0; i <= 11; i++) {
      const tm = s + ((end - s) * i) / 11;
      out.push({ tm, v: pick(groupLevels(workouts, uid, bwFn, sex, -Infinity, tm)) });
    }
    return out;
  }, [workouts, uid, bwFn, sex, start]); // eslint-disable-line react-hooks/exhaustive-deps
}

function StrengthView({ me, workouts, uid, person, bwFn, bwNow, now, reopen = null, onReopened, onClose }) {
  const { t, group } = useI18n();
  // sylwetka i wynik = teraz; suwak 1–12 = okres porównania (historia, progres, zmiany partii)
  const [ago, setAgo] = useState(3);
  const [muscle, setMuscle] = useState(null);
  // ćwiczenie otwarte z „Najsilniejsze ćwiczenia” albo po powrocie z edycji treningu (reopen)
  const [exSel, setExSel] = useState(() => {
    const x = reopen && now[reopen.g]?.exs?.[reopen.name];
    return x ? { x, g: reopen.g } : null;
  });
  useEffect(() => {
    if (reopen) onReopened?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useFirst(workouts, uid);
  const cut = periodStart(ago, first);
  const then = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, cut), [workouts, uid, bwFn, person?.sex, cut]);
  const score = progressScore(now);
  const lv = overallLevel(now);
  const scoreThen = progressScore(then);
  const diff = score !== null && scoreThen !== null ? score - scoreThen : null;
  const toNext = lv >= 0 && lv < 4 ? Math.max(1, Math.ceil(BANDS[lv + 1] - score)) : null;
  const hist = useScoreHistory(workouts, uid, bwFn, person?.sex, cut, (lv2) => progressScore(lv2));
  const periodLabel = t('{m} mies.', { m: ago });
  const sc = (x) => Math.min(100, Math.floor(x.score));
  const scored = GROUPS.filter((g) => now[g]?.best).sort((x, y) => now[y].score - now[x].score);
  const unscored = GROUPS.filter((g) => !now[g]?.best);
  // wszystkie ćwiczenia ze wszystkich partii, od najlepszego wyniku 0–100
  const allEx = GROUPS.flatMap((g) => Object.values(now[g]?.exs || {}).map((x) => ({ x, g }))).sort((a, b) => b.x.score - a.x.score);
  // Start = pierwszy zarejestrowany wynik każdej partii (stan po dniu, w którym partia dostała pierwszy wynik)
  const start = useMemo(() => {
    const mine = workouts.filter((w) => w.user_id === uid);
    const dayOf = (w) => new Date(w.started_at).setHours(24, 0, 0, 0);
    // najpierw tylko dni, w których dana partia pojawiła się pierwszy raz (zwykle kilka obliczeń zamiast jednego na każdy dzień)
    const firstDay = {};
    for (const w of mine) {
      const d = dayOf(w);
      for (const we of w.workout_exercises || []) {
        const g = we.exercises?.muscle_group;
        if (g && (!firstDay[g] || d < firstDay[g])) firstDay[g] = d;
      }
    }
    const tryDays = (days, out) => {
      for (const d of days) {
        if (GROUPS.every((g) => out[g] || !now[g]?.best)) break;
        const gl = groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, d);
        for (const g of GROUPS) if (!out[g] && gl[g]?.best) out[g] = gl[g];
      }
    };
    const out = {};
    tryDays([...new Set(Object.values(firstDay))].sort((a, b) => a - b), out);
    // partie bez wyniku w swoim pierwszym dniu (np. seria bez powtórzeń): pozostałe dni po kolei
    // (tylko partie, które mają wynik dziś; partie bez norm, np. plank, nigdy go nie dostaną)
    if (GROUPS.some((g) => now[g]?.best && !out[g])) tryDays([...new Set(mine.map(dayOf))].sort((a, b) => a - b), out);
    return out;
  }, [workouts, uid, bwFn, person?.sex, now]);
  const lvStart = overallLevel(start);
  // partie, których poziom zmienił się od pierwszego wyniku
  const moved = scored
    .map((g) => ({ g, from: start[g]?.best ? start[g].level : -1, to: now[g].level }))
    .filter((m) => m.from !== m.to)
    .sort((x, y) => y.to - y.from - (x.to - x.from));
  const ups = moved.filter((m) => m.to > m.from).length;
  const lvName = (l) => (l >= 0 ? t(LEVELS[l].name) : t('Brak danych'));
  const lvColor = (l) => (l >= 0 ? LEVELS[l].color : 'var(--mute)');
  const pick = (g) => now[g]?.best && setMuscle(g);

  return createPortal(
    <div className="modal sv" role="dialog" aria-modal="true">
      <div className="sv-glow" aria-hidden="true" style={lv >= 0 ? { '--glow': LEVELS[lv].color } : undefined} />
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            <Chevron dir="left" size={22} />
          </button>
          <div className="center-text">
            <b>{t('Wynik siły')}</b>
            <div className="mute small">{t('Dotknij partii mięśni')}</div>
          </div>
          <span style={{ width: 40 }} />
        </div>
        <div className="fig-pair">
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lv)} side="front" levels={now} onPick={pick} />
          </div>
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lv)} side="back" levels={now} onPick={pick} />
          </div>
        </div>
        <div className="sv-score">
          <Gauge score={score} />
          <div className="sv-num">
            <b>{score ?? '–'}</b>
            <span className="mute small">{t('na 100')}</span>
          </div>
        </div>
        <h2 className="sv-level" style={{ color: lvColor(lv) }}>{lvName(lv)}</h2>
        <p className="center-text mute small" style={{ margin: 'var(--sp-1) 0 0' }}>
          {toNext !== null ? t('{n} pkt do poziomu {lvl}', { n: toNext, lvl: t(LEVELS[lv + 1].name) }) : lv === 4 ? t('Najwyższy poziom') : ''}
        </p>
        <Legend />

        <MonthSlider value={ago} onChange={setAgo} label={t('Okres')} />

        <div className="section-title">{t('Historia wyniku')}</div>
        <div className="card">
          {diff !== null && (
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <span className={`mv-badge ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>
                {diff > 0 ? `+${diff}` : diff} {t('pkt')}
              </span>
            </div>
          )}
          <LineChart pts={hist} label={t('Historia wyniku')} />
          <div className="row between mute small">
            <span>{fmtDateLong(cut)}</span>
            <span>{t('Dziś')}</span>
          </div>
          {diff !== null && (
            <p style={{ margin: 'var(--sp-4) 0 0' }}>
              {diff > 0
                ? t('Wzrost o {n} pkt w {m} mies.', { n: diff, m: ago })
                : diff < 0
                  ? t('Spadek o {n} pkt w {m} mies.', { n: -diff, m: ago })
                  : t('Bez zmian w {m} mies.', { m: ago })}
            </p>
          )}
        </div>

        <div className="section-title">{t('Twój progres')}</div>
        <div className="card">
          <div className="sv-cmp">
            <div>
              <b>{t('Start')}</b>
              <div className="mute small">{first < Infinity ? fmtDateLong(first) : '–'}</div>
              <div className="fig-pair">
                <Figure sex={person?.sex} level={Math.max(0, lvStart)} side="front" levels={start} />
                <Figure sex={person?.sex} level={Math.max(0, lvStart)} side="back" levels={start} />
              </div>
            </div>
            <span className="sv-cmp-arrow" aria-hidden="true">»</span>
            <div>
              <b>{t('Teraz')}</b>
              <div className="mute small">{t('Dziś')}</div>
              <div className="fig-pair">
                <Figure sex={person?.sex} level={Math.max(0, lv)} side="front" levels={now} />
                <Figure sex={person?.sex} level={Math.max(0, lv)} side="back" levels={now} />
              </div>
            </div>
          </div>
          <Legend />
          <p style={{ margin: 'var(--sp-5) 0 var(--sp-3)' }}>
            <b>{ups ? t('Partie z wyższym poziomem od pierwszego wyniku: {n}', { n: ups }) : t('Żadna partia nie zmieniła poziomu od pierwszego wyniku.')}</b>
          </p>
          {moved.map((m) => (
            <div className="row between sv-move" key={m.g}>
              <span>{group(m.g)}</span>
              <span className="small">
                <span style={{ color: lvColor(m.from) }}>{lvName(m.from)}</span> → <span style={{ color: lvColor(m.to) }}>{lvName(m.to)}</span>
              </span>
            </div>
          ))}
          <p className="mute small" style={{ margin: 'var(--sp-3) 0 0' }}>{t('Start = pierwszy zapisany wynik każdej partii.')}</p>
        </div>

        <div className="section-title">{t('Partie')}</div>
        {scored.map((g) => {
          const p = now[g];
          const d = then[g]?.best ? sc(p) - sc(then[g]) : null;
          const nx = p.level < 4 ? Math.max(1, Math.ceil(BANDS[p.level + 1] - p.score)) : null;
          return (
            <button className="card mv-ex" key={g} onClick={() => setMuscle(g)}>
              <Ring score={sc(p)} level={p.level} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <b>{group(g)}</b>
                <div className="mute small">
                  {t(LEVELS[p.level].name)}
                  {nx !== null && ` · ${t('{n} pkt do poziomu {lvl}', { n: nx, lvl: t(LEVELS[p.level + 1].name) })}`}
                </div>
              </div>
              {d !== null && d !== 0 && <span className={`mv-badge ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? `+${d}` : d}</span>}
              <Chevron className="mute" />
            </button>
          );
        })}
        {unscored.length > 0 && (
          <>
            <div className="mute small sv-sub">{t('Jeszcze bez wyniku')}</div>
            {unscored.map((g) => (
              <div className="card mv-ex" key={g}>
                <span className="ring ring-empty">–</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b>{group(g)}</b>
                  <div className="mute small">{t('Brak ćwiczeń z ciężarem dla tej partii')}</div>
                </div>
              </div>
            ))}
          </>
        )}
        {allEx.length > 0 && (
          <>
            <div className="section-title">{t('Najsilniejsze ćwiczenia')}</div>
            {allEx.map(({ x, g }) => (
              <ExRow key={g + x.name} x={x} g={g} sex={person?.sex} bwNow={bwNow} showGroup onClick={() => setExSel({ x, g })} />
            ))}
          </>
        )}
        <Info short={t('Jak liczony jest wynik?')} style={{ marginTop: 'var(--sp-6)' }}>
          {t('Kolor partii pokazuje jej poziom: najlepszy szacowany max w tej partii względem masy ciała (z uwzględnieniem RIR i płci). Sylwetka i wynik 0–100 to średnia ze wszystkich partii. Progi są orientacyjne.')}
        </Info>
      </div>
      {exSel && <ExerciseView me={me} x={exSel.x} g={exSel.g} sex={person?.sex} who={person?.name} bwNow={bwNow} workouts={workouts} uid={uid} bwFn={bwFn} onClose={() => setExSel(null)} />}
      {muscle && (
        <MuscleView
          me={me}
          g={muscle}
          workouts={workouts}
          uid={uid}
          person={person}
          bwFn={bwFn}
          bwNow={bwNow}
          now={now}
          then={then}
          cut={cut}
          periodLabel={periodLabel}
          onClose={() => setMuscle(null)}
          groupName={group(muscle)}
        />
      )}
    </div>,
    document.body
  );
}

// pierścień z wynikiem 0–100 w kolorze poziomu
const Ring = ({ score, level }) => {
  const c = 2 * Math.PI * 17;
  return (
    <svg viewBox="0 0 44 44" className="ring" aria-label={String(score)}>
      <circle cx="22" cy="22" r="17" className="ring-track" />
      <circle cx="22" cy="22" r="17" className="ring-val" stroke={LEVELS[level].color} strokeDasharray={`${(c * score) / 100} ${c}`} transform="rotate(-90 22 22)" />
      <text x="22" y="26.5" textAnchor="middle" className="ring-txt">
        {score}
      </text>
    </svg>
  );
};

function MuscleView({ me, g, workouts, uid, person, bwFn, bwNow, now, then, cut, periodLabel, onClose, groupName }) {
  const { t } = useI18n();
  const p = now[g];
  const pt = then[g];
  const sc = Math.min(100, Math.floor(p.score));
  const diff = pt?.best ? sc - Math.min(100, Math.floor(pt.score)) : null;
  const toNext = p.level < 4 ? Math.max(1, Math.ceil(BANDS[p.level + 1] - p.score)) : null;
  const only = useMemo(() => Object.fromEntries(Object.keys(now).map((k) => [k, k === g ? now[k] : { level: -1 }])), [now, g]);
  const exs = Object.values(p.exs || {}).sort((a, b) => b.score - a.score);
  const hist = useScoreHistory(workouts, uid, bwFn, person?.sex, cut, (lv2) => (lv2[g]?.best ? Math.min(100, Math.floor(lv2[g].score)) : null));
  const vals = hist.filter((x) => x.v !== null).map((x) => x.v);
  const [ex, setEx] = useState(null);

  return (
    <div className="modal sv mv" role="dialog" aria-modal="true">
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            <Chevron dir="left" size={22} />
          </button>
          <span />
          <span style={{ width: 40 }} />
        </div>
        <h1 className="mv-title">{t('{g}: siła', { g: groupName })}</h1>
        {p.best && <p className="mute small" style={{ margin: '0 0 var(--sp-6)' }}>{t('z ćwiczenia: {e}', { e: exLabel(p.best) })}</p>}
        <div className="card mv-card">
          <div className="fig-pair">
            <div>
              <Figure sex={person?.sex} level={Math.max(0, p.level)} side="front" levels={only} />
            </div>
            <div>
              <Figure sex={person?.sex} level={Math.max(0, p.level)} side="back" levels={only} />
            </div>
          </div>
          <div className="row between mv-sum">
            <div>
              <b style={{ color: LEVELS[p.level].color }}>{t(LEVELS[p.level].name)}</b>
              <div className="mute small">
                {t('Wynik {n}', { n: sc })}
                {toNext !== null && ` · ${t('{n} pkt do poziomu {lvl}', { n: toNext, lvl: t(LEVELS[p.level + 1].name) })}`}
              </div>
            </div>
            {diff !== null && (
              <div className="center-text">
                <span className={`mv-badge ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}`}>{diff > 0 ? `+${diff}` : diff}</span>
                <div className="mute small">{periodLabel}</div>
              </div>
            )}
          </div>
        </div>

        <div className="section-title">{t('Najlepsze ćwiczenia')}</div>
        {exs.map((x) => (
          <ExRow key={x.name} x={x} g={g} sex={person?.sex} bwNow={bwNow} onClick={() => setEx(x)} />
        ))}

        <div className="row between section-title">
          <span>{t('Historia wyniku')}</span>
          {vals.length > 0 && (
            <span className="mute small">
              {t('Start {a} · Teraz {b}', { a: vals[0], b: vals[vals.length - 1] })}
            </span>
          )}
        </div>
        <div className="card">
          <LineChart pts={hist} label={t('Historia wyniku')} />
        </div>
      </div>
      {ex && <ExerciseView me={me} x={ex} g={g} sex={person?.sex} who={person?.name} bwNow={bwNow} workouts={workouts} uid={uid} bwFn={bwFn} onClose={() => setEx(null)} />}
    </div>
  );
}

// wiersz ćwiczenia z wynikiem 0–100 (ekran partii i „Najsilniejsze ćwiczenia” w Wyniku siły)
function ExRow({ x, g, sex, bwNow, onClick, showGroup = false }) {
  const { t, group } = useI18n();
  const th = exThresholds(x.name, g);
  // obecny max i próg przeliczone na dzisiejszą masę ciała (tak samo jak na ekranie ćwiczenia)
  const sf = sexFactor(sex, x.name, g);
  const cur = bwNow > 0 ? (x.ratio * bwNow) / sf : x.e1rm;
  const need = th && x.level < th.length ? (bwNow > 0 ? (th[x.level] * bwNow) / sf : (x.e1rm * th[x.level]) / x.ratio) : null;
  const lvl = Math.min(4, x.level);
  return (
    <button className="card mv-ex" onClick={onClick}>
      <ExThumb ex={x} size={40} />
      <div style={{ minWidth: 0 }}>
        <b>{exLabel(x)}</b>
        <div className="mute small">
          {showGroup && `${group(g)} · `}
          {t(LEVELS[lvl].name)} · {t('szac. max {v} kg', { v: fmt(cur, 1) })}
        </div>
        {need && <div className="small accent">{t('{kg} kg na poziom {lvl}', { kg: fmt(Math.ceil(need * 2) / 2, 1), lvl: t(LEVELS[lvl + 1].name) })}</div>}
        {!x.counted && <div className="mute small">{t('Pierwszeństwo ma wolny ciężar')}</div>}
      </div>
      <span className="row" style={{ gap: 'var(--sp-3)' }}>
        <Ring score={Math.min(100, Math.floor(x.score))} level={lvl} />
        <Chevron className="mute" />
      </span>
    </button>
  );
}

// ekran ćwiczenia: wykres najlepszego szac. maksa z każdego treningu (suwak 0–12 mies., 0 = cała historia)
// i historia serii od najnowszego treningu
function ExerciseView({ me, x, g, sex, bwNow, workouts, uid, bwFn, onClose, backTo = null, who = null }) {
  const { t } = useI18n();
  const [months, setMonths] = useState(3);
  const [openW, setOpenW] = useState(null); // trening z historii otwarty jak na Start
  const mode = me?.effortMode || 'rpe'; // RIR albo RPE w skali oglądającego
  const sessions = useMemo(() => {
    const out = [];
    for (const w of workouts) {
      if (w.user_id !== uid) continue;
      const tm = new Date(w.started_at).getTime();
      for (const we of w.workout_exercises || []) {
        if (we.exercises?.name !== x.name) continue;
        const sets = (we.sets || []).filter((st) => !st.is_warmup).sort((a, b) => a.set_number - b.set_number);
        if (!sets.length) continue;
        const bw = bwFn(tm);
        const best = Math.max(0, ...sets.map((st) => e1rm(setLoad(st, { ...we.exercises, pulley_ratio: we.pulley_ratio }, bw), st.reps, st.rpe) || 0));
        out.push({ id: `${w.id}${we.id || we.position}`, wid: w.id, name: w.name, wnote: w.note, date: w.started_at, tm, sets, best, we });
      }
    }
    return out.sort((a, b) => b.tm - a.tm);
  }, [workouts, uid, x.name, bwFn]);
  const from = sinceMonths(months);
  const pts = sessions
    .filter((s2) => s2.tm >= from && s2.best > 0)
    .slice()
    .reverse()
    .map((s2) => ({ tm: s2.tm, v: Math.round(s2.best * 10) / 10 }));
  const kgOf = (st, we) => Number(st.weight_kg) || 0;
  // najlepsza seria z ostatnich 3 miesięcy (do kalkulatora maksa): ciężar jak wpisany, powtórzenia, RPE
  const calcBest = useMemo(() => {
    const cut = Date.now() - 92 * 864e5;
    let b = null;
    for (const s2 of sessions) {
      if (s2.tm < cut) continue;
      for (const st of s2.sets) {
        const e = e1rm(setLoad(st, { ...s2.we.exercises, pulley_ratio: s2.we.pulley_ratio }, bwFn(s2.tm)), st.reps, st.rpe);
        if (e > 0 && (!b || e > b.e)) b = { e, w: Number(st.weight_kg) || 0, r: st.reps, rpe: st.rpe };
      }
    }
    return b;
  }, [sessions, bwFn]);
  // progi kolejnych poziomów: × masy ciała i w kg szacowanego maksa przy obecnej masie ciała
  const th = exThresholds(x.name, g);
  const sf = sexFactor(sex, x.name, g);
  const bodyW = sessions.length && isBodyweight(sessions[0].we.exercises);
  const nextI = th ? th.findIndex((r) => x.ratio < r) : -1;
  // obecny szac. max przeliczony na dzisiejszą masę ciała; „na 8” = ciężar na 8 powtórzeń do upadku (Epley)
  const nowMax = (x.ratio * bwNow) / sf;
  const on8 = (kg) => {
    const w = kg / (1 + 8 / 30);
    if (!bodyW) return `${fmt(w, 1)} kg`;
    return w > bwNow ? `+${fmt(w - bwNow, 1)} kg` : t('masa ciała');
  };
  // wiersz „Ty” wstawiony między zdobyty a następny próg
  const youLvl = Math.min(4, Math.max(0, x.level));
  const youRow = (
    <div className="lvl-th you" style={{ '--lc': LEVELS[youLvl].color }}>
      <span className="lvl-th-name">{uid === me?.id || !who ? t('Ty') : who}</span>
      <span>{fmt(x.ratio / sf, 2)}×</span>
      <span>{fmt(nowMax, 1)} kg</span>
      <span>{on8(nowMax)}</span>
    </div>
  );

  return (
    <div className="modal sv mv" role="dialog" aria-modal="true">
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            <Chevron dir="left" size={22} />
          </button>
          <b className="center-text" style={{ flex: 1, padding: '0 var(--sp-4)' }}>
            {exLabel(x)}
          </b>
          <span style={{ width: 40 }} />
        </div>
        <div className="section-title">{t('Ile podniesiesz')}</div>
        <MaxCalc ex={sessions[0]?.we.exercises || x} best={calcBest} bw={bwNow} />
        <div className="row between section-title">
          <span>{t('Progres')}</span>
        </div>
        <div className="card">
          <LineChart pts={pts} label={t('Progres')} />
          <MonthSlider value={months} onChange={setMonths} label={t('Okres')} />
        </div>
        {th && bwNow > 0 && (
          <>
            <div className="row between section-title">
              <span>{t('Progi poziomów')}</span>
              <span className="mute small">
                {t('szac. max {v} kg', { v: fmt(nowMax, 1) })} · {t('na 8: {v}', { v: on8(nowMax) })}
              </span>
            </div>
            <div className="card">
              <div className="lvl-th lvl-th-head mute small">
                <span>{t('Poziom')}</span>
                <span>{t('× masy ciała')}</span>
                <span>{t('szac. max')}</span>
                <span>{t('na 8 powt.')}</span>
              </div>
              {th.map((r, i) => {
                const kg = (r * bwNow) / sf;
                const done = x.ratio >= r;
                return (
                  <Fragment key={i}>
                    {i === (nextI < 0 ? th.length : nextI) && youRow}
                    <div className={`lvl-th ${done ? 'done' : ''}`} style={{ '--lc': LEVELS[i + 1].color }}>
                      <span className="lvl-th-name" style={{ color: LEVELS[i + 1].color }}>{t(LEVELS[i + 1].name)}</span>
                      <span>{fmt(r / sf, 2)}×</span>
                      <span>{fmt(kg, 1)} kg</span>
                      <span>{on8(kg)}</span>
                    </div>
                  </Fragment>
                );
              })}
              {nextI < 0 && youRow}
              <p className="mute small" style={{ margin: 'var(--sp-4) 0 0' }}>
                {nextI >= 0
                  ? t('Do poziomu {lvl} brakuje {n} kg szacowanego maksa.', { lvl: t(LEVELS[nextI + 1].name), n: fmt(Math.max(0.1, (th[nextI] * bwNow) / sf - nowMax), 1) })
                  : t('Najwyższy poziom w tym ćwiczeniu.')}{' '}
                {t('„Na 8 powt.” = ciężar na 8 powtórzeń do upadku (RIR 0).')} {t('Dla masy ciała {bw} kg.', { bw: fmt(bwNow, 1) })}
              </p>
            </div>
          </>
        )}
        <div className="section-title">{t('Historia')}</div>
        {sessions.map((s2) => (
          <button className="card ex-hist" key={s2.id} onClick={() => me && setOpenW(s2.wid)}>
            <span className="row between">
              <b>{s2.name || t('Trening')}</b>
              <Chevron className="mute" />
            </span>
            <div className="mute small">{fmtDateLong(s2.date)}</div>
            {s2.wnote && <p className="wo-desc small" style={{ margin: 'var(--sp-3) 0 0' }}>{s2.wnote}</p>}
            {s2.we.note && <p className="note-view small" style={{ margin: 'var(--sp-3) 0 0' }}>{s2.we.note}</p>}
            {hasPulley(s2.we.exercises) && Number(s2.we.pulley_ratio) > 1 && (
              <p className="mute small" style={{ margin: 'var(--sp-3) 0 0' }}>
                {t('Układ bloczków {r}:1 · w kg ciężar ze stosu', { r: s2.we.pulley_ratio })}
              </p>
            )}
            <div className="ex-hist-head">
              <span>{t('Seria')}</span>
              <span>{t('Powt.')}</span>
              <span>{t('kg')}</span>
              <span>{effortName(mode)}</span>
            </div>
            {s2.sets.map((st, k) => (
              <div className="ex-hist-row" key={k}>
                <span className="ex-hist-n">{k + 1}</span>
                <span>{st.reps}</span>
                <span>{fmt(kgOf(st, s2.we), 2)}</span>
                <span className="mute">{st.rpe !== null && st.rpe !== undefined && st.rpe !== '' ? effortText(st.rpe, mode) : '–'}</span>
              </div>
            ))}
          </button>
        ))}
      </div>
      {openW && (
        <div className="modal sv" role="dialog" aria-modal="true">
          <div className="modal-body sv-body">
            <OwnWorkoutView me={me} workoutId={openW} onBack={() => setOpenW(null)} back={backTo || { g, name: x.name }} />
          </div>
        </div>
      )}
    </div>
  );
}
