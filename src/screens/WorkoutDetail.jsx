import { e1rm, effKg, fmt, fmtDateLong, fmtTime, fmtInt } from '../lib';
import { statsOf } from '../data';
import { useI18n } from '../i18n';

const LETTERS = 'ABCDEFGH';

// Pełnoekranowy podgląd jednego treningu: ćwiczenia, serie, ciężary i czas.
export default function WorkoutDetail({ w, name, mine, onClose }) {
  const { t, tp, exName, group } = useI18n();
  const exs = [...(w.workout_exercises || [])].sort((a, b) => a.position - b.position);
  const st = statsOf(w);

  // pozycja w superserii (A, B, C) liczona po numerze grupy
  const seen = {};
  const letterOf = (we) => {
    if (we.superset_group == null) return null;
    seen[we.superset_group] = (seen[we.superset_group] ?? -1) + 1;
    return LETTERS[seen[we.superset_group]];
  };

  return (
    <div className="modal">
      <div className="modal-head">
        <span>{mine ? t('Twój trening') : name}</span>
        <button className="btn small" onClick={onClose}>
          {t('Zamknij')}
        </button>
      </div>
      <div className="modal-body">
        <div className="card hot">
          <div className="stat" style={{ fontSize: 24 }}>
            {fmtDateLong(w.started_at)}, {fmtTime(w.started_at)}
          </div>
          <div className="row" style={{ marginTop: 10, gap: 18, flexWrap: 'wrap' }}>
            <div>
              <div className="stat">{w.duration_min ? `${w.duration_min} min` : t('brak')}</div>
              <div className="mute small">{t('czas treningu')}</div>
            </div>
            <div>
              <div className="stat">{st.exercises}</div>
              <div className="mute small">{tp(st.exercises, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</div>
            </div>
            <div>
              <div className="stat">{st.sets}</div>
              <div className="mute small">{tp(st.sets, 'seria', 'serie', 'serii')}</div>
            </div>
            <div>
              <div className="stat">{fmtInt(st.volume)} kg</div>
              <div className="mute small">{t('objętość')}</div>
            </div>
          </div>
        </div>

        {exs.map((we, i) => {
          const sets = [...(we.sets || [])].sort((a, b) => a.set_number - b.set_number);
          const ratio = we.pulley_ratio || 1;
          const letter = letterOf(we);
          let bestIdx = -1;
          let bestVal = 0;
          sets.forEach((s, j) => {
            const v = s.is_warmup ? 0 : e1rm(effKg(s.weight_kg, ratio), s.reps);
            if (v > bestVal) {
              bestVal = v;
              bestIdx = j;
            }
          });
          return (
            <div className="card" key={i}>
              <h3>
                {letter && <span className="ss-letter">{letter}</span>}
                {we.exercises ? exName(we.exercises) : t('Ćwiczenie')}
                {ratio > 1 && <span className="ratio-badge">{ratio}:1</span>}
              </h3>
              <div className="mute small" style={{ marginBottom: 6 }}>
                {letter ? `${t('Superseria')} · ` : ''}
                {group(we.exercises?.muscle_group)}
              </div>
              {sets.map((s, j) => (
                <div className="sr" key={j}>
                  <span className="mute">{s.is_warmup ? t('rozgrzewka') : `${t('seria')} ${j + 1}`}</span>
                  <span className={j === bestIdx ? 'best' : ''}>
                    {fmt(s.weight_kg)} kg × {s.reps}
                    {ratio > 1 && (
                      <span className="mute small"> → {fmt(effKg(s.weight_kg, ratio), 2)} kgf</span>
                    )}
                    {j === bestIdx && <span className="mute small"> · {t('najlepsza')}</span>}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
