import { useMemo } from 'react';
import { useI18n } from './i18n';

const DAY = 86400000;
const WIN = 28; // okno liczenia udziału (dni)
const SAMPLES = 12; // ile tygodniowych próbek „zwykłego udziału”

// Udział partii w seriach roboczych (bez rozgrzewki i cardio) w oknie [from, to).
function shares(rows, from, to) {
  const c = {};
  let sum = 0;
  for (const r of rows) {
    if (r.at < from || r.at >= to) continue;
    c[r.g] = (c[r.g] || 0) + r.n;
    sum += r.n;
  }
  return sum >= 6 ? Object.fromEntries(Object.entries(c).map(([g, n]) => [g, (n / sum) * 100])) : null;
}

// „Podział treningu”: kropka = udział partii w ostatnich 4 tygodniach, pasek = zwykły udział (zakres z ostatnich 12 tygodni).
export default function TrainingSplit({ workouts, uid }) {
  const { t, group } = useI18n();
  const data = useMemo(() => {
    const rows = [];
    for (const w of workouts) {
      if (w.user_id !== uid) continue;
      const at = new Date(w.started_at).getTime();
      for (const we of w.workout_exercises || []) {
        const g = we.exercises?.muscle_group;
        if (!g || g === 'Cardio') continue;
        const n = (we.sets || []).filter((s) => !s.is_warmup).length;
        if (n) rows.push({ at, g, n });
      }
    }
    const now = Date.now() + DAY;
    const cur = shares(rows, now - WIN * DAY, now);
    if (!cur) return null;
    const past = [];
    for (let i = 1; i <= SAMPLES; i++) {
      const s = shares(rows, now - (WIN + i * 7) * DAY, now - i * 7 * DAY);
      if (s) past.push(s);
    }
    const list = Object.entries(cur)
      .sort((a, b) => b[1] - a[1])
      // wszystkie trenowane partie (razem 100%)
      .map(([g, v]) => {
        const xs = past.map((s) => s[g] || 0).sort((a, b) => a - b);
        const lo = xs.length >= 3 ? xs[Math.floor(xs.length * 0.2)] : null;
        const hi = xs.length >= 3 ? xs[Math.ceil(xs.length * 0.8) - 1] : null;
        return { g, v, lo, hi };
      });
    // procenty w pełnych liczbach, które razem dają dokładnie 100 (metoda największych reszt)
    const floors = list.map((x) => Math.floor(x.v));
    let left = 100 - floors.reduce((a, b) => a + b, 0);
    list
      .map((x, i) => [i, x.v - floors[i]])
      .sort((a, b) => b[1] - a[1])
      .forEach(([i]) => {
        if (left > 0) {
          floors[i] += 1;
          left -= 1;
        }
      });
    list.forEach((x, i) => (x.pct = floors[i]));
    const top = Math.max(...list.map((x) => Math.max(x.v, x.hi || 0)));
    return { list, max: Math.ceil((top * 1.15) / 5) * 5, usual: past.length >= 3 };
  }, [workouts, uid]);

  if (!data) return null;
  return (
    <>
      <div className="section-title">{t('Podział treningu')}</div>
      <div className="card tsplit">
        {data.list.map((x) => (
          <div className="ts-row" key={x.g}>
            <span className="ts-name">{group(x.g)}</span>
            <span className="ts-track">
              {x.lo !== null && (
                <span className="ts-band" style={{ left: `${(x.lo / data.max) * 100}%`, width: `${Math.max(((x.hi - x.lo) / data.max) * 100, 3)}%` }} />
              )}
              <span className="ts-dot" style={{ left: `${(x.v / data.max) * 100}%` }} />
            </span>
            <b className="ts-pct">{x.pct}%</b>
          </div>
        ))}
        {data.usual && (
          <div className="ts-legend mute">
            <span className="ts-band ts-key" />
            {t('Twój zwykły udział')}
          </div>
        )}
        <div className="mute small" style={{ marginTop: 'var(--sp-3)' }}>{t('Udział serii roboczych z ostatnich 4 tygodni.')}</div>
      </div>
    </>
  );
}
