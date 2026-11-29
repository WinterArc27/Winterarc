import { useEffect, useMemo, useState } from 'react';
import { fetchAll, sessions, volumeOf } from '../data';
import { fmt, fmtDateLong } from '../lib';

// Aktywność ekipy: kto trenował i kto pobił rekord (szacowany max na jedno powtórzenie).
export default function Crew({ me }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetchAll().then(setData);
  }, []);

  const prsByWorkout = useMemo(() => {
    if (!data) return {};
    const best = {}; // `${user}|${ćwiczenie}` -> dotychczasowy najlepszy wynik
    const out = {};
    for (const s of sessions(data.workouts)) {
      const key = `${s.user_id}|${s.exercise_id}`;
      const prev = best[key];
      if (prev && s.best.e1rm > prev + 0.01) {
        (out[s.workout_id] ||= []).push(s);
      }
      best[key] = Math.max(prev || 0, s.best.e1rm);
    }
    return out;
  }, [data]);

  if (!data) return <p className="mute">Ładuję…</p>;
  if (data.error) return <p className="err">Błąd: {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));
  const feed = [...data.workouts].reverse().slice(0, 30);

  if (!feed.length) {
    return <p className="mute">Nikt jeszcze nic nie zapisał. Pierwszy trening wpada tutaj.</p>;
  }

  return (
    <>
      {feed.map((w) => {
        const exNames = (w.workout_exercises || []).map((we) => we.exercises?.name).filter(Boolean);
        const prs = prsByWorkout[w.id] || [];
        return (
          <div className={`card ${w.user_id === me.id ? 'hot' : ''}`} key={w.id}>
            <div className="row between">
              <b>{w.user_id === me.id ? 'Ty' : names[w.user_id] || '?'}</b>
              <span className="mute small">{fmtDateLong(w.started_at)}</span>
            </div>
            <div className="mute small" style={{ margin: '4px 0' }}>
              {exNames.slice(0, 4).join(', ')}
              {exNames.length > 4 ? ` +${exNames.length - 4}` : ''}
            </div>
            <div className="mute small">
              {w.duration_min ? `${w.duration_min} min · ` : ''}objętość {fmt(volumeOf(w), 0)} kg
            </div>
            {prs.map((s, i) => (
              <div key={i} className="small" style={{ marginTop: 6 }}>
                <span className="badge">REKORD</span>
                {s.name}: {fmt(s.best.w)} kg × {s.best.r}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
