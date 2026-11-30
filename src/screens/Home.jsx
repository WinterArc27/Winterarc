import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong } from '../lib';
import Recovery from './Recovery';
import { confirmDialog } from '../Confirm';
import WorkoutView from './WorkoutView';

// zamienia zapisany trening na listę ćwiczeń do nowej sesji (z ciężarami z ostatniego razu)
// edit = true: wczytuje trening do edycji (z RPE, serie oznaczone jako zrobione)
const toItems = (w, edit = false) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      exercise: we.exercises,
      sets: [...(we.sets || [])]
        .sort((a, b) => a.set_number - b.set_number)
        .map((s) => {
          const v = {
            weight: String(s.weight_kg).replace('.', ','),
            reps: String(s.reps),
            rpe: s.rpe !== null && s.rpe !== undefined ? String(Number(s.rpe)) : '',
          };
          // Powtórz: wartości jako przygaszona podpowiedź; edycja: prawdziwe wartości
          return edit ? { ...v, warm: s.is_warmup, done: true } : { weight: '', reps: '', rpe: '', hint: v, warm: s.is_warmup, done: false };
        }),
      note: edit ? we.note || '' : '',
      unilateral: we.unilateral ?? Boolean(we.exercises?.unilateral),
      ratio: we.pulley_ratio || 1,
      group: we.superset_group ?? null,
      shared: edit ? Boolean(we.shared_to_crew) : false,
      photo_path: edit ? we.photo_path || '' : '',
      key: `k${we.position}${Date.now()}`,
    }));

export default function Home({ me, draft, onResume, onRepeat, onEdit }) {
  const [list, setList] = useState(null);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState('');
  const [viewing, setViewing] = useState(null); // id treningu otwartego ze szczegółami

  async function remove(w) {
    if (!(await confirmDialog(`Usunąć trening z ${fmtDateLong(w.started_at)}? Tego nie da się cofnąć.`, { ok: 'Usuń', danger: true }))) return;
    setErr('');
    const { error } = await supabase.from('workouts').delete().eq('id', w.id);
    if (error) setErr('Nie udało się usunąć: ' + error.message);
    else setReload((n) => n + 1);
  }

  useEffect(() => {
    supabase
      .from('workouts')
      .select(
        'id,name,started_at,duration_min,visibility,photo_path,workout_shares(user_id),workout_exercises(position,exercise_id,note,shared_to_crew,photo_path,unilateral,superset_group,pulley_ratio,exercises(id,name,name_en,muscle_group,equipment,unilateral),sets(set_number,weight_kg,reps,rpe,is_warmup))'
      )
      .eq('user_id', me.id)
      .order('started_at', { ascending: false })
      .limit(8)
      .then(({ data, error }) => setList(error ? [] : data));
  }, [me.id, reload]);

  if (viewing) return <WorkoutView me={me} workoutId={viewing} onBack={() => setViewing(null)} />;

  return (
    <>
      {draft && (
        <div className="card hot">
          <div className="row between">
            <div>
              <b>{draft.editingId ? 'Trwa edycja treningu' : 'Trwa trening'}</b>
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
      {err && <p className="err">{err}</p>}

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
              <button className="wo-open" onClick={() => setViewing(w.id)} aria-label="Pokaż szczegóły treningu">
                <b>{w.name || groups.join(', ') || 'Trening'}</b>
                <div className="mute small">
                  {fmtDateLong(w.started_at)}
                  {w.duration_min ? ` · ${w.duration_min} min` : ''}
                </div>
              </button>
              <button className="btn small" onClick={() => onRepeat(toItems(w))}>
                Powtórz
              </button>
            </div>
            <div className="mute small" style={{ marginTop: 6 }}>
              {(w.workout_exercises || []).length} ćwiczeń · {sets} serii · objętość {fmt(volume, 0)} kg
            </div>
            <div className="row" style={{ marginTop: 10, gap: 8 }}>
              <button
                className="btn small"
                onClick={() =>
                  onEdit({
                    editingId: w.id,
                    startedAt: new Date(w.started_at).getTime(),
                    items: toItems(w, true),
                    photo_path: w.photo_path || null,
                    name: w.name || '',
                    hadPhoto: Boolean(w.photo_path),
                    share: {
                      on: (w.visibility || 'crew') !== 'private',
                      visibility: w.visibility === 'selected' ? 'selected' : 'crew',
                      users: (w.workout_shares || []).map((x) => x.user_id),
                    },
                  })
                }
              >
                Edytuj
              </button>
              <button className="btn small danger" onClick={() => remove(w)}>
                Usuń
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
