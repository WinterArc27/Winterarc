import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { fmt, fmtDateLong } from '../lib';
import Recovery from './Recovery';
import { useI18n } from '../i18n';

// zamienia zapisany trening na listę ćwiczeń do nowej sesji (z ciężarami z ostatniego razu)
const toItems = (w) =>
  [...(w.workout_exercises || [])]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      exercise: we.exercises,
      ratio: we.pulley_ratio || 1,
      group: we.superset_group ?? null,
      sets: [...(we.sets || [])]
        .sort((a, b) => a.set_number - b.set_number)
        .map((s) => ({
          weight: String(s.weight_kg).replace('.', ','),
          reps: String(s.reps),
          warm: s.is_warmup,
        })),
    }));

export default function Home({ me, draft, onResume, onRepeat }) {
  const { t, tp, group } = useI18n();
  const [list, setList] = useState(null);

  useEffect(() => {
    supabase
      .from('workouts')
      .select(
        'id,started_at,duration_min,workout_exercises(position,exercise_id,superset_group,pulley_ratio,exercises(id,name,name_en,muscle_group),sets(set_number,weight_kg,reps,is_warmup))'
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
              <b>{t('Trwa trening')}</b>
              <div className="mute small">{draft.items.length} {tp(draft.items.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')} {t('w sesji')}</div>
            </div>
            <button className="btn primary" onClick={onResume}>
              {t('Wróć')}
            </button>
          </div>
        </div>
      )}

      <Recovery me={me} />

      <div className="section-title">{t('Ostatnie treningi')}</div>

      {list === null && <p className="mute">{t('Ładuję…')}</p>}
      {list && list.length === 0 && (
        <div className="card">
          <p className="mute" style={{ margin: 0 }}>
            {t('Jeszcze nic tu nie ma. Kliknij zielony plus na dole i zacznij pierwszy trening.')}
          </p>
        </div>
      )}

      {list?.map((w) => {
        const groups = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group))].filter(Boolean).map(group);
        let volume = 0;
        let sets = 0;
        for (const we of w.workout_exercises || []) {
          for (const s of we.sets || []) {
            if (!s.is_warmup) {
              volume += (Number(s.weight_kg) / (we.pulley_ratio || 1)) * s.reps;
              sets += 1;
            }
          }
        }
        return (
          <div className="card" key={w.id}>
            <div className="row between">
              <div>
                <b>{groups.join(', ') || t('Trening')}</b>
                <div className="mute small">
                  {fmtDateLong(w.started_at)}
                  {w.duration_min ? ` · ${w.duration_min} min` : ''}
                </div>
              </div>
              <button className="btn small" onClick={() => onRepeat(toItems(w))}>
                {t('Powtórz')}
              </button>
            </div>
            <div className="mute small" style={{ marginTop: 6 }}>
              {(w.workout_exercises || []).length} {tp((w.workout_exercises || []).length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')} · {sets} {tp(sets, 'seria', 'serie', 'serii')} · {t('objętość')} {fmt(volume, 0)} kg
            </div>
          </div>
        );
      })}
    </>
  );
}
