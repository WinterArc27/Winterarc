import { useEffect, useState } from 'react';
import { useI18n } from './i18n';
import { e1rm, fmt, isBodyweight, parseNum } from './lib';
import { U } from './Num';
import ExThumb from './ExThumb';
import DumbbellHint from './DumbbellHint';

// Kalkulator maksa (jak „One Rep Max Calculator”): z jednej serii (ciężar × powtórzenia, RIR) szacowany max
// i ciężar na 1, 2, 3 … 15 powtórzeń do upadku (Epley, ten sam wzór co w całej aplikacji).
// Przy ćwiczeniach z masą ciała liczymy z masą ciała + dodatkiem, a pokazujemy dodatek (np. +12,5 kg).
// Przy wyciągu/maszynie wszystko w kg ze stosu (tak jak się ustawia), bez przeliczania bloczków.
const REPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15];
const stepOf = (ex) => (ex?.equipment === 'maszyna' ? 5 : 2.5);

export default function MaxCalc({ ex, best = null, bw = 0 }) {
  const { t } = useI18n();
  const bodyW = isBodyweight(ex);
  const [w, setW] = useState('');
  const [r, setR] = useState('');
  const [rir, setRir] = useState('');
  // wartości startowe: najlepsza seria z ostatnich 3 miesięcy (można nadpisać)
  useEffect(() => {
    if (!best) return;
    setW(String(best.w).replace('.', ','));
    setR(String(best.r));
    setRir(best.rpe === null || best.rpe === undefined || best.rpe === '' ? '' : String(Math.max(0, 10 - Number(best.rpe))).replace('.', ','));
  }, [best?.w, best?.r, best?.rpe]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = parseNum(w);
  const load = bodyW ? (Number(bw) || 0) + add : add;
  const rirN = rir === '' ? null : parseNum(rir);
  const max = e1rm(load, parseNum(r), rirN === null ? null : 10 - rirN);
  const step = stepOf(ex);
  const show = (kg) => {
    const v = Math.round(kg / step) * step;
    if (!bodyW) return { v, txt: fmt(v, 1) };
    const d = Math.round((kg - bw) / step) * step;
    return { v: d, txt: d > 0 ? `+${fmt(d, 1)}` : d === 0 ? '0' : fmt(d, 1) };
  };

  return (
    <div className="card max-calc">
      <div className="mc-pic">
        <ExThumb ex={ex} size={160} />
      </div>
      <div className="mc-in">
        <label>
          <span className="mute small">{bodyW ? t('Dodatek kg') : t('Ciężar kg')}</span>
          <input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="0" />
        </label>
        <label>
          <span className="mute small">{t('Powt.')}</span>
          <input inputMode="numeric" value={r} onChange={(e) => setR(e.target.value)} placeholder="0" />
        </label>
        <label>
          <span className="mute small">RIR</span>
          <input inputMode="decimal" value={rir} onChange={(e) => setRir(e.target.value)} placeholder="0" />
        </label>
      </div>
      <DumbbellHint ex={ex} />
      {bodyW && !bw && <p className="mute small">{t('Wpisz masę ciała w Profilu, żeby policzyć ćwiczenie z masą ciała.')}</p>}
      {max > 0 ? (
        <>
          <div className="mc-max">
            <span className="mute small">{t('Szacowany max (1 powt.)')}</span>
            <b>
              {show(max).txt}
              <U>kg</U>
            </b>
          </div>
          <div className="mc-table">
            {REPS.map((n) => {
              const kg = n === 1 ? max : max / (1 + n / 30);
              return (
                <div className="mc-row" key={n}>
                  <span>
                    {n} {t('powt.')}
                  </span>
                  <b>
                    {show(kg).txt}
                    <U>kg</U>
                  </b>
                  <span className="mute small">{Math.round((kg / max) * 100)}%</span>
                </div>
              );
            })}
          </div>
          <p className="mute small" style={{ margin: 'var(--sp-4) 0 0' }}>
            {t('Ciężar na tyle powtórzeń do upadku (RIR 0), zaokrąglony do {s} kg. Wzór Epley, jak w całej aplikacji.', { s: fmt(step, 1) })}
          </p>
        </>
      ) : (
        <p className="mute small" style={{ margin: 'var(--sp-4) 0 0' }}>
          {t('Wpisz ciężar i powtórzenia z jednej serii.')}
        </p>
      )}
    </div>
  );
}
