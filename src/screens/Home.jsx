import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong } from '../lib';
import Recovery from './Recovery';

// zamienia zapisany trening na listę ćwiczeń do nowej sesji (z ciężarami z ostatniego razu)
const toItems = (w) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      exercise: we.exercises,
      sets: [...(we.sets || [])]
        .sort((a, b) => a.set_number - b.set_number)
        .map((s) => ({
          weight: String(s.weight_kg).replace('.', ','),
          reps: String(s.reps),
          warm: s.is_warmup,
        })),
    }));

export default function Home({ me, draft, onResume, onRepeat }) {
  const [list, setList] = useState(null);

  useEffect(() => {
    supabase
      .from('workouts')
      .select(
        'id,started_at,duration_min,workout_exercises(position,exercise_id,exercises(id,name,muscle_group),sets(set_number,weight_kg,reps,is_warmup))'
      )
      .eq('user_id', me.id)
      .order('started_at', { ascending: false })
      .limit(8)
      .then(({ data, error }) => setList(error ? [] : data));
  }, [me.id]);

  return (
    <>
      {draft && (
        <div className="card hot">
          <div className="row between">
            <div>
              <b>Trwa trening</b>
              <div className="mute small">{draft.items.length} ćwiczeń w sesji</div>
            </div>
            <button className="btn primary" onClick={onResume}>
              Wróć
            </button>
          </div>
        </div>
      )}

      <Recovery me={me} />

      <div className="section-title">Ostatnie treningi</div>

      {list === null && <p className="mute">Ładuję…</p>}
      {list && list.length === 0 && (
        <div className="card">
          <p className="mute" style={{ margin: 0 }}>
            Jeszcze nic tu nie ma. Kliknij zielony plus na dole i zacznij pierwszy trening.
          </p>
        </div>
      )}

      {list?.map((w) => {
        const groups = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group))].filter(Boolean);
        let volume = 0;
        let sets = 0;
        for (const we of w.workout_exercises || []) {
          for (const s of we.sets || []) {
            if (!s.is_warmup) {
              volume += Number(s.weight_kg) * s.reps;
              sets += 1;
            }
          }
        }
        return (
          <div className="card" key={w.id}>
            <div className="row between">
              <div>
                <b>{groups.join(', ') || 'Trening'}</b>
                <div className="mute small">
                  {fmtDateLong(w.started_at)}
                  {w.duration_min ? ` · ${w.duration_min} min` : ''}
                </div>
              </div>
              <button className="btn small" onClick={() => onRepeat(toItems(w))}>
                Powtórz
              </button>
            </div>
            <div className="mute small" style={{ marginTop: 6 }}>
              {(w.workout_exercises || []).length} ćwiczeń · {sets} serii · objętość {fmt(volume, 0)} kg
            </div>
          </div>
        );
      })}
    </>
  );
}
