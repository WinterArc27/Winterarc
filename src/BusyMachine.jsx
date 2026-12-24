import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import ExThumb from './ExThumb';
import { isCardio, e1rm, fmt } from './lib';

const MAX = 5;

// „Zajęte? Zamiennik”: ćwiczenia na tę samą partię (najpierw te, które już robiłeś, najchętniej na innym sprzęcie).
// Wybór wraca do zwykłej zamiany ćwiczenia (onPick). Wyniki zamiennika nie są przeliczane na oryginał.
export default function BusyMachine({ me, current, taken, onPick, onClose }) {
  const { t, exName, equip } = useI18n();
  const [rows, setRows] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [ex, hist] = await Promise.all([
        supabase.from('exercises').select('*').eq('muscle_group', current.muscle_group),
        supabase
          .from('workouts')
          .select('started_at,workout_exercises(exercise_id,sets(weight_kg,reps,rpe,is_warmup))')
          .eq('user_id', me.id)
          .order('started_at', { ascending: false })
          .limit(300),
      ]);
      if (!alive) return;
      const used = new Map(); // exercise_id -> { n, last: { w, r } }
      for (const w of hist.data || []) {
        for (const we of w.workout_exercises || []) {
          const u = used.get(we.exercise_id) || { n: 0, last: null };
          u.n += 1;
          if (!u.last) {
            let best = null;
            for (const s of we.sets || []) {
              if (s.is_warmup) continue;
              const e = e1rm(s.weight_kg, s.reps, s.rpe);
              if (e > 0 && (!best || e > best.e)) best = { e, w: Number(s.weight_kg), r: s.reps };
            }
            if (best) u.last = best;
          }
          used.set(we.exercise_id, u);
        }
      }
      const list = (ex.data || [])
        .filter((x) => x.id !== current.id && !isCardio(x) && !taken.includes(x.id))
        .map((x) => ({ ex: x, u: used.get(x.id) || { n: 0, last: null }, other: x.equipment !== current.equipment }))
        // najpierw robione (więcej razy = wyżej), potem inny sprzęt, potem alfabetycznie
        .sort((a, b) => Number(b.u.n > 0) - Number(a.u.n > 0) || b.u.n - a.u.n || Number(b.other) - Number(a.other) || a.ex.name.localeCompare(b.ex.name, 'pl'));
      setRows(list.slice(0, MAX));
    })();
    return () => {
      alive = false;
    };
  }, [current.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet sheet-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Zamiennik')}>
        <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
          <h3 style={{ margin: 0 }}>{t('Zajęte? Zamiennik')}</h3>
          <button className="btn small" onClick={onClose}>
            {t('Anuluj')}
          </button>
        </div>
        <p className="mute small" style={{ margin: '0 0 var(--sp-5)' }}>
          {t('Ćwiczenia na tę samą partię, najpierw te, które już robiłeś. Zamiennik to osobne ćwiczenie: jego wyniki nie wchodzą do progresu „{name}”.', { name: exName(current) })}
        </p>
        <div className="sheet-list">
          {rows === null && <div className="card bm-wait" aria-busy="true" />}
          {rows && rows.length === 0 && <p className="mute">{t('Brak innych ćwiczeń na tę partię.')}</p>}
          {rows &&
            rows.map(({ ex, u }) => (
              <button key={ex.id} className="pick-row bm-row" onClick={() => onPick(ex)}>
                <ExThumb ex={ex} size={40} />
                <span className="bm-txt">
                  <span>{exName(ex)}</span>
                  <span className="mute small">
                    {equip(ex.equipment)}
                    {u.last ? ` · ${t('ostatnio')} ${fmt(u.last.w, 1)}\u00A0kg\u00A0×\u00A0${u.last.r}` : ` · ${t('jeszcze nie robione')}`}
                  </span>
                </span>
              </button>
            ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
