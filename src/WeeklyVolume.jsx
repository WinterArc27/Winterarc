import { useMemo, useState } from 'react';
import { useI18n } from './i18n';
import Select from './Select';
import { MUSCLES, fmt, fmtDate, volKg } from './lib';
import { weekStart, addDays } from './socialData';

const WEEKS = 12;
const AVG_OF = 8; // średnia z ostatnich pełnych tygodni

const fmtTon = (kg) => (kg >= 1000 ? `${fmt(kg / 1000, 1)}\u00A0t` : `${fmt(kg, 0)}\u00A0kg`);

// „Objętość tygodniowa”: słupki tygodni (pon.–niedz.) dla wybranej partii; serie robocze albo tonaż (prawdziwe kg).
export default function WeeklyVolume({ workouts, uid }) {
  const { t, group, exName } = useI18n();
  const [g, setG] = useState('all');
  const [mode, setMode] = useState('sets'); // sets | ton
  const [sel, setSel] = useState(WEEKS - 1);

  const data = useMemo(() => {
    const start0 = addDays(weekStart(Date.now()), -(WEEKS - 1) * 7).getTime();
    const weeks = Array.from({ length: WEEKS }, (_, i) => ({ from: addDays(start0, i * 7), by: {}, ex: {} }));
    const present = new Set();
    for (const w of workouts) {
      if (w.user_id !== uid) continue;
      const at = new Date(w.started_at).getTime();
      const i = Math.floor((weekStart(at).getTime() - start0) / (7 * 86400000));
      if (i < 0 || i >= WEEKS) continue;
      for (const we of w.workout_exercises || []) {
        const grp = we.exercises?.muscle_group;
        if (!grp || grp === 'Cardio') continue;
        let n = 0;
        let ton = 0;
        for (const s of we.sets || []) {
          if (s.is_warmup) continue;
          n += 1;
          ton += volKg(s, we) * (Number(s.reps) || 0);
        }
        if (!n) continue;
        present.add(grp);
        const b = (weeks[i].by[grp] = weeks[i].by[grp] || { n: 0, ton: 0 });
        b.n += n;
        b.ton += ton;
        const key = we.exercises.name;
        const e = (weeks[i].ex[key] = weeks[i].ex[key] || { ex: we.exercises, grp, n: 0, ton: 0 });
        e.n += n;
        e.ton += ton;
      }
    }
    return { weeks, groups: MUSCLES.filter((m) => present.has(m)) };
  }, [workouts, uid]);

  if (!data.groups.length) return null;
  const grp = g === 'all' || data.groups.includes(g) ? g : 'all';
  const val = (wk) => {
    const parts = grp === 'all' ? Object.values(wk.by) : wk.by[grp] ? [wk.by[grp]] : [];
    return parts.reduce((a, b) => a + (mode === 'sets' ? b.n : b.ton), 0);
  };
  const vals = data.weeks.map(val);
  const max = Math.max(...vals, 1);
  const prev = vals.slice(0, WEEKS - 1).filter((v) => v > 0).slice(-AVG_OF);
  const avg = prev.length >= 3 ? prev.reduce((a, b) => a + b, 0) / prev.length : null;
  const show = (v) => (mode === 'sets' ? `${fmt(v, 0)}` : fmtTon(v));
  const cur = vals[sel];
  const wk = data.weeks[sel];
  const list = Object.values(wk.ex)
    .filter((e) => grp === 'all' || e.grp === grp)
    .sort((a, b) => (mode === 'sets' ? b.n - a.n : b.ton - a.ton));
  const dLabel = (d) => fmtDate(d.toISOString());
  const diff = avg !== null && sel === WEEKS - 1 ? cur - avg : null;

  return (
    <>
      <div className="section-title">{t('Objętość tygodniowa')}</div>
      <div className="card wvol">
        <div className="wv-top">
          <Select
            value={grp}
            onChange={(v) => setG(v)}
            label={t('Partia')}
            options={[{ value: 'all', label: t('Wszystkie partie') }, ...data.groups.map((m) => ({ value: m, label: group(m) }))]}
          />
          <div className="seg wv-seg" role="tablist" aria-label={t('Rodzaj')}>
            {[
              ['sets', 'Serie'],
              ['ton', 'Tonaż'],
            ].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>
                {t(label)}
              </button>
            ))}
          </div>
        </div>

        <div className="wv-chart" role="img" aria-label={t('Objętość tygodniowa')}>
          {avg !== null && <span className="wv-avg" style={{ bottom: `${(avg / max) * 100}%` }} />}
          {vals.map((v, i) => (
            <button
              key={i}
              className={`wv-col ${i === sel ? 'on' : ''} ${i === WEEKS - 1 ? 'now' : ''}`}
              onClick={() => setSel(i)}
              aria-label={`${dLabel(data.weeks[i].from)}: ${show(v)}`}
            >
              <i style={{ height: `${Math.max((v / max) * 100, v > 0 ? 3 : 0)}%` }} />
            </button>
          ))}
        </div>
        <div className="wv-axis mute">
          <span>{dLabel(data.weeks[0].from)}</span>
          <span>{t('teraz')}</span>
        </div>

        <div className="wv-sum">
          <b>{show(cur)}</b> <span className="mute">{mode === 'sets' ? t('serii') : ''}</span>
          <span className="mute"> · {t('tydzień od')} {dLabel(wk.from)}{sel === WEEKS - 1 ? ` (${t('w trakcie')})` : ''}</span>
        </div>
        {diff !== null && (
          <div className="wv-diff mute small">
            {diff === 0 ? t('Tyle co zwykle') : `${diff > 0 ? '+' : '−'}${show(Math.abs(diff))} ${t('względem zwykłego tygodnia')}`}
          </div>
        )}
        {list.length > 0 && (
          <div className="wv-list">
            {list.map((e) => (
              <div className="wv-row" key={e.ex.name}>
                <span>{exName(e.ex)}</span>
                <b>{mode === 'sets' ? `${e.n}` : fmtTon(e.ton)}</b>
              </div>
            ))}
          </div>
        )}
        <div className="mute small" style={{ marginTop: 'var(--sp-3)' }}>
          {mode === 'sets' ? t('Serie robocze, bez rozgrzewki i cardio.') : t('Ciężar × powtórzenia w prawdziwych kg (bez rozgrzewki i cardio).')}
          {avg !== null ? ` ${t('Linia przerywana = średnia z poprzednich tygodni.')}` : ''}
        </div>
      </div>
    </>
  );
}
