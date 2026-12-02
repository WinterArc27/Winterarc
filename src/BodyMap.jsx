import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { LEVELS, BANDS, groupLevels, overallLevel, progressScore, levelOfScore } from './levels';
import { exThresholds } from './standards';
import { fmt, fmtDate } from './lib';
import Figure from './Figure';
import Info from './Info';
import { useI18n, tt, exLabel } from './i18n';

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
const PERIODS = [
  [1, '1 mies.'],
  [3, '3 mies.'],
  [12, '12 mies.'],
  [0, 'Całość'],
];

export default function BodyMap({ workouts, uid, person, weights, isMe, startCompare = false }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(startCompare);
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
        <p className="mute small center-text" style={{ margin: '8px 0 0' }}>
          {t('Dotknij sylwetki, żeby zobaczyć szczegóły.')}
        </p>
      </div>
      {open && <StrengthView workouts={workouts} uid={uid} person={person} bwFn={bwFn} bwNow={bwNow} now={now} onClose={() => setOpen(false)} />}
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

function StrengthView({ workouts, uid, person, bwFn, bwNow, now, onClose }) {
  const { t, group } = useI18n();
  const [months, setMonths] = useState(3);
  const [muscle, setMuscle] = useState(null);
  const first = useFirst(workouts, uid);
  const cut = periodStart(months, first);
  const then = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, cut), [workouts, uid, bwFn, person?.sex, cut]);
  const score = progressScore(now);
  const lv = overallLevel(now);
  const scoreThen = progressScore(then);
  const diff = score !== null && scoreThen !== null ? score - scoreThen : null;
  const toNext = lv >= 0 && lv < 4 ? Math.max(1, Math.ceil(BANDS[lv + 1] - score)) : null;
  const periodName = (m) => t(PERIODS.find((x) => x[0] === m)[1]);

  return createPortal(
    <div className="modal sv" role="dialog" aria-modal="true">
      <div className="sv-glow" aria-hidden="true" />
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            ‹
          </button>
          <div className="center-text">
            <b>{t('Wynik siły')}</b>
            <div className="mute small">{t('Dotknij partii mięśni')}</div>
          </div>
          <span style={{ width: 40 }} />
        </div>
        <div className="fig-pair">
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lv)} side="front" levels={now} onPick={(g) => now[g]?.best && setMuscle(g)} />
          </div>
          <div>
            <Figure sex={person?.sex} level={Math.max(0, lv)} side="back" levels={now} onPick={(g) => now[g]?.best && setMuscle(g)} />
          </div>
        </div>
        <div className="sv-score">
          <Gauge score={score} />
          <div className="sv-num">
            <b>{score ?? '–'}</b>
            <span className="mute small">{t('na 100')}</span>
          </div>
        </div>
        <h2 className="sv-level" style={{ color: lv >= 0 ? LEVELS[lv].color : 'var(--mute)' }}>
          {lv >= 0 ? t(LEVELS[lv].name) : t('Brak danych')}
        </h2>
        <p className="center-text mute small" style={{ margin: '2px 0 0' }}>
          {toNext !== null ? t('{n} pkt do poziomu {lvl}', { n: toNext, lvl: t(LEVELS[lv + 1].name) }) : lv === 4 ? t('Najwyższy poziom') : ''}
          {diff !== null && (
            <span className={diff > 0 ? 'up' : diff < 0 ? 'down' : ''}>
              {' · '}
              {diff > 0 ? `+${diff}` : diff} {t('pkt')} ({periodName(months)})
            </span>
          )}
        </p>
        <Legend />
        <Info short={t('Jak liczony jest wynik?')} style={{ marginTop: 12 }}>
          {t('Kolor partii pokazuje jej poziom: najlepszy szacowany max w tej partii względem masy ciała (z uwzględnieniem RIR i płci). Sylwetka i wynik 0–100 to średnia ze wszystkich partii. Progi są orientacyjne.')}
        </Info>
        <div className="seg sv-period">
          {PERIODS.map(([m, l]) => (
            <button key={m} className={months === m ? 'on' : ''} onClick={() => setMonths(m)}>
              {t(l)}
            </button>
          ))}
        </div>
      </div>
      {muscle && (
        <MuscleView
          g={muscle}
          workouts={workouts}
          uid={uid}
          person={person}
          bwFn={bwFn}
          bwNow={bwNow}
          now={now}
          then={then}
          cut={cut}
          periodLabel={periodName(months)}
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

function MuscleView({ g, workouts, uid, person, bwFn, bwNow, now, then, cut, periodLabel, onClose, groupName }) {
  const { t } = useI18n();
  const p = now[g];
  const pt = then[g];
  const sc = Math.min(100, Math.floor(p.score));
  const diff = pt?.best ? sc - Math.min(100, Math.floor(pt.score)) : null;
  const toNext = p.level < 4 ? Math.max(1, Math.ceil(BANDS[p.level + 1] - p.score)) : null;
  const only = useMemo(() => Object.fromEntries(Object.keys(now).map((k) => [k, k === g ? now[k] : { level: -1 }])), [now, g]);
  const exs = Object.values(p.exs || {}).sort((a, b) => b.score - a.score);
  // historia wyniku partii: 12 punktów od początku okresu do dziś
  const hist = useMemo(() => {
    const end = Date.now();
    const start = Math.min(cut, end - 864e5);
    const pts = [];
    for (let i = 0; i <= 11; i++) {
      const tm = start + ((end - start) * i) / 11;
      const lv = groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, tm)[g];
      pts.push({ tm, v: lv.best ? Math.min(100, Math.floor(lv.score)) : null });
    }
    return pts;
  }, [workouts, uid, bwFn, person?.sex, g, cut]);
  const vals = hist.filter((x) => x.v !== null).map((x) => x.v);
  const lo = vals.length ? Math.max(0, Math.min(...vals) - 5) : 0;
  const hi = vals.length ? Math.min(100, Math.max(...vals) + 5) : 100;
  const X = (i) => 8 + (i / 11) * 284;
  const Y = (v) => 110 - ((v - lo) / Math.max(1, hi - lo)) * 96;
  const line = hist.map((x, i) => (x.v === null ? null : `${X(i)},${Y(x.v)}`)).filter(Boolean);

  return (
    <div className="modal sv mv" role="dialog" aria-modal="true">
      <div className="modal-body sv-body">
        <div className="sv-head">
          <button className="sv-back" onClick={onClose} aria-label={t('Wstecz')}>
            ‹
          </button>
          <span />
          <span style={{ width: 40 }} />
        </div>
        <h1 className="mv-title">{t('{g}: siła', { g: groupName })}</h1>
        {p.best && <p className="mute small" style={{ margin: '0 0 12px' }}>{t('z ćwiczenia: {e}', { e: exLabel(p.best) })}</p>}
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
        {exs.map((x) => {
          const th = exThresholds(x.name, g);
          const need = th && x.level < th.length ? (x.e1rm * th[x.level]) / x.ratio : null;
          const lvl = Math.min(4, x.level);
          return (
            <div className="card mv-ex" key={x.name}>
              <div style={{ minWidth: 0 }}>
                <b>{exLabel(x)}</b>
                <div className="mute small">
                  {t(LEVELS[lvl].name)} · {t('szac. max {v} kg', { v: fmt(x.e1rm, 1) })}
                </div>
                {need && <div className="small accent">{t('{kg} kg na poziom {lvl}', { kg: fmt(Math.ceil(need * 2) / 2, 1), lvl: t(LEVELS[lvl + 1].name) })}</div>}
                {!x.counted && <div className="mute small">{t('nie liczy się (wolny ciężar ma pierwszeństwo)')}</div>}
              </div>
              <Ring score={Math.min(100, Math.floor(x.score))} level={lvl} />
            </div>
          );
        })}

        <div className="row between section-title">
          <span>{t('Historia wyniku')}</span>
          {vals.length > 0 && (
            <span className="mute small">
              {t('Start {a} · Teraz {b}', { a: vals[0], b: vals[vals.length - 1] })}
            </span>
          )}
        </div>
        <div className="card">
          {line.length > 1 ? (
            <svg viewBox="0 0 300 120" className="mv-chart" aria-label={t('Historia wyniku')}>
              <text x="2" y={Y(hi) + 4} className="mv-axis">{hi}</text>
              <text x="2" y={Y(lo) + 4} className="mv-axis">{lo}</text>
              <polygon points={`${line[0].split(',')[0]},116 ${line.join(' ')} ${line[line.length - 1].split(',')[0]},116`} className="mv-area" />
              <polyline points={line.join(' ')} className="mv-line" />
              <circle cx={line[line.length - 1].split(',')[0]} cy={line[line.length - 1].split(',')[1]} r="4" className="mv-dot" />
            </svg>
          ) : (
            <p className="mute small">{t('Za mało danych w tym okresie.')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
