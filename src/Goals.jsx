import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from './supabase';
import { useI18n } from './i18n';
import { confirmDialog } from './Confirm';
import { shakeLast } from './shake';
import ExThumb from './ExThumb';
import Exercises from './screens/Exercises';
import { fmt, fmtDate, parseNum, isCardio, isBodyweight } from './lib';
import { goalE, goalSessions, forecast, chanceLabel } from './goalMath';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const plusDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Cele siłowe (prywatne): ćwiczenie, ciężar × powtórzenia, termin. Postęp i prognoza z trendu szac. maksa.
// compact = jedna karta (najbliższy termin) na ekran Start.
export default function Goals({ me, compact = false }) {
  const { t, exName } = useI18n();
  const [goals, setGoals] = useState(null);
  const [hist, setHist] = useState([]);
  const [adding, setAdding] = useState(false);

  const load = async () => {
    const { data } = await supabase.from('strength_goals').select('*, exercises(id,name,name_en,muscle_group,equipment)').order('deadline');
    const list = data || [];
    setGoals(list);
    const ids = [...new Set(list.map((g) => g.exercise_id))];
    if (!ids.length) return setHist([]);
    const h = await supabase
      .from('workouts')
      .select('started_at,workout_exercises!inner(exercise_id,sets(weight_kg,reps,rpe,is_warmup))')
      .eq('user_id', me.id)
      .in('workout_exercises.exercise_id', ids)
      .order('started_at')
      .limit(1000);
    setHist(h.data || []);
  };
  useEffect(() => {
    load();
  }, [me.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(
    () => (goals || []).map((g) => ({ g, f: forecast(g, goalSessions(hist, g)) })),
    [goals, hist]
  );

  // pierwszy raz spełniony cel zapisuje datę zdobycia
  useEffect(() => {
    const fresh = rows.filter((r) => !r.g.achieved_at && r.f.achieved);
    if (!fresh.length) return;
    Promise.all(fresh.map((r) => supabase.from('strength_goals').update({ achieved_at: new Date().toISOString() }).eq('id', r.g.id))).then(load);
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  if (goals === null) return null;
  const active = rows.filter((r) => !r.g.achieved_at && !r.f.achieved);
  const done = rows.filter((r) => r.g.achieved_at || r.f.achieved);

  if (compact) {
    const top = active.find((r) => r.f.left > -1) || null;
    if (!top) return null;
    return (
      <>
        <div className="section-title">{t('Cel')}</div>
        <GoalCard r={top} compact />
      </>
    );
  }

  const remove = async (g) => {
    if (!(await confirmDialog(t('Usunąć cel: {name}?', { name: exName(g.exercises) }), { ok: t('Usuń'), danger: true }))) return;
    await supabase.from('strength_goals').delete().eq('id', g.id);
    load();
  };

  return (
    <>
      <div className="section-title">{t('Cele')}</div>
      {active.length === 0 && (
        <div className="card goal-empty">
          <p className="mute" style={{ margin: 0 }}>{t('Ustaw cel, np. 100 kg na wyciskaniu do końca roku. Aplikacja pokaże postęp i szansę na jego osiągnięcie.')}</p>
        </div>
      )}
      {active.map((r) => (
        <GoalCard key={r.g.id} r={r} onRemove={() => remove(r.g)} />
      ))}
      <button className="btn block goal-add" onClick={() => setAdding(true)}>
        {t('+ Dodaj cel')}
      </button>
      {done.length > 0 && (
        <div className="card goal-done">
          <b>{t('Zdobyte cele')}</b>
          {done.map((r) => (
            <div className="goal-done-row" key={r.g.id}>
              <span>
                {exName(r.g.exercises)} · {fmt(r.g.target_kg, 1)} kg × {r.g.target_reps}
              </span>
              <span className="mute">{fmtDate(r.g.achieved_at || (r.f.hitAt ? new Date(r.f.hitAt).toISOString() : r.g.deadline))}</span>
            </div>
          ))}
        </div>
      )}
      {adding && (
        <AddGoal
          me={me}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            load();
          }}
        />
      )}
    </>
  );
}

function GoalCard({ r, compact = false, onRemove }) {
  const { t, exName } = useI18n();
  const { g, f } = r;
  const expired = f.left <= 0;
  const days = Math.ceil(f.left);
  return (
    <div className="card goal">
      <div className="goal-head">
        <ExThumb ex={g.exercises} size={40} />
        <div className="goal-title">
          <b>{exName(g.exercises)}</b>
          <span className="mute small">
            {fmt(g.target_kg, 1)} kg × {g.target_reps} · {t('do')} {fmtDate(g.deadline)}
            {!expired && ` (${days} ${t('dni')})`}
          </span>
        </div>
        {onRemove && (
          <button className="btn small" onClick={onRemove} aria-label={t('Usuń')}>
            {t('Usuń')}
          </button>
        )}
      </div>
      <div className="goal-bar">
        <i style={{ width: `${Math.max(2, f.progress * 100)}%` }} />
      </div>
      <div className="goal-nums">
        <span>
          {t('Szac. max')} <b>{f.cur > 0 ? fmt(f.cur, 1) : '–'}</b> kg
        </span>
        <span className="mute">
          {t('cel')} {fmt(f.target, 1)} kg
        </span>
      </div>
      {expired ? (
        <div className="goal-chance mute">{t('Termin minął, cel niezrealizowany.')}</div>
      ) : f.ok ? (
        <>
          <div className="goal-chance">
            {t('Szansa')}: <b>{Math.round((f.p * 100) / 5) * 5}%</b> <span className="mute">· {t(chanceLabel(f.p))}</span>
          </div>
          {!compact && f.cur >= f.target && <div className="mute small">{t('Szac. max jest już na poziomie celu: sprawdź to w serii z ciężarem celu.')}</div>}
          {!compact && f.cur < f.target && (
            <div className="mute small">
              {t('Tempo')}: {f.slope >= 0 ? '+' : '−'}
              {fmt(Math.abs(f.slope), 1)} kg/{t('tydz.')} · {t('potrzeba')}: +{fmt(Math.max(0, f.need), 1)} kg/{t('tydz.')}
            </div>
          )}
        </>
      ) : (
        <div className="goal-chance mute">{t('Za mało danych na prognozę: potrzeba 3 treningów z tym ćwiczeniem w ciągu 8 tygodni, z odstępem min. 2 tygodni.')}</div>
      )}
    </div>
  );
}

function AddGoal({ me, onClose, onSaved }) {
  const { t, exName } = useI18n();
  const [ex, setEx] = useState(null);
  const [picking, setPicking] = useState(false);
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('1');
  const [day, setDay] = useState(plusDays(56));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const w = parseNum(kg);
    const r = Math.round(parseNum(reps));
    const fail = (m) => {
      shakeLast();
      setErr(m);
    };
    if (!ex) return fail(t('Wybierz ćwiczenie.'));
    if (!(w > 0)) return fail(t('Wpisz ciężar docelowy.'));
    if (!(r >= 1 && r <= 30)) return fail(t('Powtórzenia: od 1 do 30.'));
    if (!day || day < todayStr()) return fail(t('Termin musi być w przyszłości.'));
    setBusy(true);
    const { error } = await supabase.from('strength_goals').insert({ exercise_id: ex.id, target_kg: w, target_reps: r, deadline: day });
    setBusy(false);
    if (error) return fail(error.message);
    onSaved();
  };

  return createPortal(
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet sheet-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Nowy cel')}>
        <div className="row between" style={{ marginBottom: 'var(--sp-5)' }}>
          <h3 style={{ margin: 0 }}>{t('Nowy cel')}</h3>
          <button className="btn small" onClick={onClose}>
            {t('Anuluj')}
          </button>
        </div>
        <div className="sheet-list">
          <button className="btn block goal-pick" onClick={() => setPicking(true)}>
            {ex ? (
              <>
                <ExThumb ex={ex} size={32} /> {exName(ex)}
              </>
            ) : (
              t('Wybierz ćwiczenie')
            )}
          </button>
          <div className="weight-form" style={{ marginTop: 'var(--sp-5)' }}>
            <label className="field">
              {t('Ciężar (kg)')}
              <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="100" />
            </label>
            <label className="field">
              {t('Powtórzenia')}
              <input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
            </label>
          </div>
          <label className="field">
            {t('Termin')}
            <input type="date" value={day} min={todayStr()} onChange={(e) => setDay(e.target.value)} />
          </label>
          <p className="mute small">{t('Ciężar jak wpisujesz w serii. Cel liczy się, gdy zrobisz serię z tym ciężarem i powtórzeniami (z zapasem RIR).')}</p>
          {err && <p className="err">{err}</p>}
        </div>
        <button className="btn primary block" style={{ marginTop: 'var(--sp-5)', flex: 'none' }} disabled={busy} onClick={save}>
          {t('Zapisz cel')}
        </button>
      </div>
      {picking && (
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <span>{t('Wybierz ćwiczenie')}</span>
            <button className="btn small" onClick={() => setPicking(false)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises
              me={me}
              pick
              onPick={(x) => {
                if (isCardio(x) || isBodyweight(x)) {
                  setErr(t('Cele działają dla ćwiczeń z ciężarem (bez cardio i masy ciała).'));
                } else {
                  setEx(x);
                  setErr('');
                }
                setPicking(false);
              }}
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
