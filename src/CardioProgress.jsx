import { useMemo } from 'react';
import { fmt, isCardio, getLocale } from './lib';
import { useI18n } from './i18n';
import Spark from './Spark';
import Info from './Info';

// Progres cardio (Wyniki → Progres, pod siłą):
// 1) Wydolność z tętna: metry na jedno uderzenie serca = dystans ÷ (minuty × średnie tętno).
//    To samo tempo przy niższym tętnie albo szybciej przy tym samym = wyższa liczba. Seria musi mieć dystans, czas i tętno.
//    Porównanie: pierwsza i ostatnia sesja danego ćwiczenia z 3 miesięcy.
// 2) Opcjonalnie (Profil, `profiles.cardio_goal_min`): minuty cardio w bieżącym tygodniu (od poniedziałku) vs cel + 8 tygodni.
const DAY = 864e5;
const monday = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return new Date(x.getTime() - ((x.getDay() + 6) % 7) * DAY);
};

export default function CardioProgress({ workouts, uid, goal }) {
  const { t, exName } = useI18n();
  const { list, weeks } = useMemo(() => {
    const since = Date.now() - 92 * DAY;
    const by = {};
    const w0 = monday(new Date()).getTime();
    const weeks = Array(8).fill(0); // [0] = bieżący tydzień
    for (const w of workouts) {
      if (w.user_id !== uid) continue;
      const at = new Date(w.started_at).getTime();
      for (const we of w.workout_exercises || []) {
        if (!isCardio(we.exercises)) continue;
        for (const s of we.sets || []) {
          if (!s.duration_sec) continue;
          const k = Math.floor((w0 - monday(new Date(at)).getTime()) / (7 * DAY) + 0.01);
          if (k >= 0 && k < 8) weeks[k] += s.duration_sec / 60;
          if (at < since || !s.distance_km || !s.avg_hr) continue;
          const eff = (Number(s.distance_km) * 1000) / ((s.duration_sec / 60) * s.avg_hr);
          const name = we.exercises.name;
          (by[name] ||= { ex: we.exercises, rows: [] }).rows.push({ at, eff, s });
        }
      }
    }
    const list = Object.values(by)
      .map((x) => {
        const rows = x.rows.sort((a, b) => a.at - b.at);
        const first = rows[0].eff;
        const last = rows[rows.length - 1].eff;
        return { ...x, rows, first, last, pct: rows.length > 1 ? ((last - first) / first) * 100 : null };
      })
      .sort((a, b) => b.rows[b.rows.length - 1].at - a.rows[a.rows.length - 1].at);
    return { list, weeks };
  }, [workouts, uid]);

  if (!list.length && !goal) return null;
  const now = Math.round(weeks[0]);
  return (
    <>
      <div className="section-title">{t('Progres cardio · 3 mies.')}</div>
      {goal ? (
        <div className="card cardio-goal">
          <div className="row between">
            <span>{t('Cardio w tym tygodniu')}</span>
            <b>
              {now} / {goal}&nbsp;min
            </b>
          </div>
          <div className="goal-bar">
            <i style={{ width: `${Math.min(100, (now / goal) * 100)}%` }} />
          </div>
          <div className="row between mute small">
            <span>{now >= goal ? t('Cel osiągnięty') : t('Zostało {n} min', { n: goal - now })}</span>
            <Spark values={[...weeks].reverse()} />
          </div>
        </div>
      ) : null}
      {list.length > 0 && (
        <Info short={t('Wydolność: ile metrów pokonujesz na jedno uderzenie serca. Rośnie, gdy przy tym samym tętnie jesteś szybszy.')}>
          {t('Wydolność = dystans ÷ (minuty × średnie tętno), czyli ile metrów pokonujesz na jedno uderzenie serca. Porównanie pierwszej i ostatniej sesji z 3 miesięcy (liczą się serie z dystansem, czasem i tętnem). Ten sam wysiłek przy niższym tętnie oznacza lepszą formę.')}
        </Info>
      )}
      {list.length === 0 && goal && <p className="mute small">{t('Wpisuj w cardio dystans i średnie tętno, a zobaczysz tu progres wydolności.')}</p>}
      {list.map((x) => {
        const dir = x.pct === null ? '' : x.pct > 0.5 ? 'up' : x.pct < -0.5 ? 'down' : '';
        const lastS = x.rows[x.rows.length - 1];
        return (
          <div className="list-item prog-row" key={x.ex.name}>
            <span className="prog-main">
              <b>{exName(x.ex)}</b>
              <span className="mute small">
                {new Date(lastS.at).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })} · {Math.round(lastS.s.duration_sec / 60)}&nbsp;min · {fmt(Number(lastS.s.distance_km), 2)}&nbsp;km · {lastS.s.avg_hr} bpm
              </span>
            </span>
            <span className="prog-side">
              <span className="prog-val">
                <b>{fmt(x.last, 2)}</b> <span className="mute small">{t('m/uderzenie')}</span>
              </span>
              <span className="prog-spark">
                {x.pct === null ? (
                  <span className="mute small">{t('nowe')}</span>
                ) : (
                  <span className={`small ${dir || 'mute'}`}>
                    {dir === 'down' ? '▼' : dir === 'up' ? '▲' : '→'} {fmt(Math.abs(x.pct), 1)}%
                  </span>
                )}
                <Spark values={x.rows.map((r) => r.eff)} className={dir} />
              </span>
            </span>
          </div>
        );
      })}
    </>
  );
}
