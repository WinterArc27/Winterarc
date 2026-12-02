import { useMemo, useState } from 'react';
import { LEVELS, BANDS, groupLevels, overallLevel, progressScore } from './levels';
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
      {/* nazwy poziomów pod odcinkami; na przemian w dwóch rzędach, bo Pro i Bóg są wąskie */}
      <div className="scale-names">
        {LEVELS.map((l, i) => {
          const mid = (BANDS[i] + BANDS[i + 1]) / 2;
          const last = i === LEVELS.length - 1;
          // Zaawansowany kończy się na końcu swojego odcinka, żeby nie wchodził na Boga
          const pos = last ? { right: 0 } : i === 2 ? { right: `${100 - BANDS[3]}%` } : { left: `${mid}%`, transform: 'translateX(-50%)' };
          return (
            <span
              key={l.name}
              className={i % 2 ? 'row2' : ''}
              style={pos}
            >
              <i style={{ background: l.color }} />
              {tt(l.name)}
            </span>
          );
        })}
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
  const { t, group } = useI18n();
  const [compare, setCompare] = useState(startCompare);
  const [months, setMonths] = useState(3);
  const [side, setSide] = useState('front');
  const [picked, setPicked] = useState(null);

  const from = sinceMonths(months);
  const bwNow = weightAt(weights, Date.now(), person?.body_weight_kg);
  // każda seria liczona względem wagi z jej dnia (dla siebie z dziennika wagi, dla innych z profilu)
  const bwFn = useMemo(() => (t) => weightAt(weights, t, person?.body_weight_kg), [weights, person?.body_weight_kg]);
  const now = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex), [workouts, uid, bwFn, person?.sex]);
  // pierwszy trening osoby: gdy nie ma nic sprzed wybranego okresu, „Wcześniej” = stan po dniu pierwszego treningu
  const first = useMemo(() => {
    let m = Infinity;
    for (const w of workouts) if (w.user_id === uid) m = Math.min(m, new Date(w.started_at).getTime());
    return m;
  }, [workouts, uid]);
  const oldest = first >= from && first < Infinity;
  const cut = oldest ? new Date(first).setHours(24, 0, 0, 0) : from;
  const then = useMemo(() => groupLevels(workouts, uid, bwFn, person?.sex, -Infinity, cut), [workouts, uid, bwFn, person?.sex, cut]);
  const lvNow = overallLevel(now);
  const lvThen = overallLevel(then);
  const scoreNow = progressScore(now);
  const scoreThen = progressScore(then);
  const pick = (g) => setPicked(picked === g ? null : g);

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

  if (!compare) {
    return (
      <div className="card">
        <button className="fig-pair fig-btn" onClick={() => setCompare(true)} aria-label={t('Pokaż porównanie wcześniej i teraz')}>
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
          {t('Dotknij sylwetki, żeby zobaczyć postęp w czasie.')}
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
        <h3>{t('Postęp')}</h3>
        <button className="btn small" onClick={() => setCompare(false)}>
          {t('Zamknij')}
        </button>
      </div>

      <label className="field" style={{ marginTop: 8 }}>
        {t('Porównaj z:')} <b style={{ color: 'var(--text)' }}>{t('{m} temu', { m: monthsLabel(months) })}</b>
        <input
          type="range"
          className="slider"
          min={1}
          max={12}
          step={1}
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          aria-label={t('Ile miesięcy wstecz')}
        />
        <span className="slider-ends">
          <span>{t('1 mies.')}</span>
          <span>{t('12 mies.')}</span>
        </span>
      </label>

      <div className="tabs">
        <button className={`chip ${side === 'front' ? 'on' : ''}`} onClick={() => setSide('front')}>
          {t('Przód')}
        </button>
        <button className={`chip ${side === 'back' ? 'on' : ''}`} onClick={() => setSide('back')}>
          {t('Tył')}
        </button>
      </div>

      <div className="fig-pair compare">
        <div>
          <div className="lbl-top">{oldest ? t('Najstarsza ({d})', { d: fmtDate(first) }) : t('Wcześniej')}</div>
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
          <div className="lbl-top">{t('Teraz')}</div>
          <Figure sex={person?.sex} level={Math.max(0, lvNow)} side={side} levels={now} onPick={pick} picked={picked} />
          <div className="lbl">
            <Badge level={lvNow} />
            <div className="mute small">{scoreNow ?? '–'} / 100</div>
          </div>
        </div>
      </div>

      {diff !== null && (
        <p className={`center-text small ${diff > 0 ? 'up' : diff < 0 ? 'down' : 'mute'}`} style={{ margin: '4px 0 0' }}>
          {diff > 0 ? t('+{n} pkt postępu', { n: diff }) : diff < 0 ? t('{n} pkt', { n: diff }) : t('bez zmian')} {t('w {m}', { m: monthsLabel(months) })}
        </p>
      )}
      {oldest && <p className="center-text small mute" style={{ margin: '4px 0 0' }}>{t('Brak treningów sprzed {m}, więc pokazuję najstarszą sylwetkę: po pierwszym treningu.', { m: monthsLabel(months) })}</p>}

      {p ? (
        <div className="bm-info">
          <div className="row between">
            <b>{group(picked)}</b>
            <span className="row" style={{ gap: 4 }}>
              <Badge level={pThen.level} />→<Badge level={p.level} />
            </span>
          </div>
          <div className="mute small" style={{ marginTop: 4 }}>
            {pThen.best ? t('Wcześniej: {v}× masy ciała', { v: fmt(pThen.ratio, 2) }) : t('Wcześniej: brak danych')}
            {' · '}
            {p.best ? t('teraz: {v}× ({name}, szac. max {e} kg)', { v: fmt(p.ratio, 2), name: exLabel(p.best), e: fmt(p.best.e1rm, 1) }) : t('teraz: brak danych')}
            {p.best && p.nextAt ? ` · ${t('do poziomu {lvl}: {v}×', { lvl: t(LEVELS[p.level + 1].name), v: fmt(p.nextAt, 2) })}` : ''}
          </div>
          {p.best && (
            <div className="lvl-bar">
              <i style={{ width: `${Math.round(p.next * 100)}%`, background: LEVELS[p.level].color }} />
            </div>
          )}
          {Object.keys(p.exs || {}).length > 0 && (
            <div className="bm-exs">
              <div className="mute small" style={{ margin: '10px 0 4px' }}>
                {t('Ćwiczenia na tę partię, od najmocniejszego')}
              </div>
              {Object.values(p.exs)
                .sort((a, b) => b.score - a.score)
                .map((x) => (
                  <div className="bm-ex" key={x.name}>
                    <span style={{ minWidth: 0 }}>
                      <b>{exLabel(x)}</b>
                      <span className="mute small">
                        {' '}
                        · {t('szac. max {v} kg', { v: fmt(x.e1rm, 1) })} · {fmt(x.ratio, 2)}×
                        {!x.counted && ` · ${t('nie liczy się (wolny ciężar ma pierwszeństwo)')}`}
                      </span>
                    </span>
                    <span className="bm-ex-score" style={{ background: LEVELS[x.level].color, color: LEVELS[x.level].ink }}>
                      {Math.min(100, Math.floor(x.score))}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mute small center-text" style={{ margin: '6px 0 0' }}>
          {t('Dotknij partii mięśni, żeby zobaczyć, jak się zmieniła.')}
        </p>
      )}

      <div className="lvl-legend">
        {LEVELS.map((l) => (
          <span key={l.name}>
            <i style={{ background: l.color }} />
            {t(l.name)}
          </span>
        ))}
      </div>
      <Info short={t('Kolor = siła partii względem wagi')} style={{ marginTop: 8 }}>
        {t('Kolor partii pokazuje jej poziom: najlepszy szacowany max w tej partii względem masy ciała (z uwzględnieniem RIR i płci). Sylwetka i wynik 0–100 to średnia ze wszystkich partii. Progi są orientacyjne.')}
      </Info>
    </div>
  );
}
