import { e1rm, fmt, fmtDateLong, fmtTime, fmtInt, plural } from '../lib';
import { statsOf } from '../data';

// Pełnoekranowy podgląd jednego treningu: ćwiczenia, serie, ciężary i czas.
export default function WorkoutDetail({ w, name, mine, onClose }) {
  const exs = [...(w.workout_exercises || [])].sort((a, b) => a.position - b.position);
  const st = statsOf(w);

  return (
    <div className="modal">
      <div className="modal-head">
        <span>{mine ? 'Twój trening' : name}</span>
        <button className="btn small" onClick={onClose}>
          Zamknij
        </button>
      </div>
      <div className="modal-body">
        <div className="card hot">
          <div className="stat" style={{ fontSize: 24 }}>
            {fmtDateLong(w.started_at)}, {fmtTime(w.started_at)}
          </div>
          <div className="row" style={{ marginTop: 10, gap: 18, flexWrap: 'wrap' }}>
            <div>
              <div className="stat">{w.duration_min ? `${w.duration_min} min` : 'brak'}</div>
              <div className="mute small">czas treningu</div>
            </div>
            <div>
              <div className="stat">{st.exercises}</div>
              <div className="mute small">{plural(st.exercises, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}</div>
            </div>
            <div>
              <div className="stat">{st.sets}</div>
              <div className="mute small">{plural(st.sets, 'seria', 'serie', 'serii')}</div>
            </div>
            <div>
              <div className="stat">{fmtInt(st.volume)} kg</div>
              <div className="mute small">objętość</div>
            </div>
          </div>
        </div>

        {exs.map((we, i) => {
          const sets = [...(we.sets || [])].sort((a, b) => a.set_number - b.set_number);
          let bestIdx = -1;
          let bestVal = 0;
          sets.forEach((s, j) => {
            const v = s.is_warmup ? 0 : e1rm(s.weight_kg, s.reps);
            if (v > bestVal) {
              bestVal = v;
              bestIdx = j;
            }
          });
          return (
            <div className="card" key={i}>
              <h3>{we.exercises?.name || 'Ćwiczenie'}</h3>
              <div className="mute small" style={{ marginBottom: 6 }}>
                {we.exercises?.muscle_group}
              </div>
              {sets.map((s, j) => (
                <div className="sr" key={j}>
                  <span className="mute">{s.is_warmup ? 'rozgrzewka' : `seria ${j + 1}`}</span>
                  <span className={j === bestIdx ? 'best' : ''}>
                    {fmt(s.weight_kg)} kg × {s.reps}
                    {j === bestIdx && <span className="mute small"> · najlepsza</span>}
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
