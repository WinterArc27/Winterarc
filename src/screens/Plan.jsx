import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabase';
import { getLocale } from '../lib';
import { useI18n } from '../i18n';
import { confirmDialog } from '../Confirm';
import Exercises from './Exercises';
import { lastByExercise, hintOf, hintedSets } from '../prefill';

// Własny plan (Start, u góry): kalendarz bieżącego tygodnia z kropkami w kolorach treningów z planu,
// karta wybranego dnia („Zacznij”) i lista tygodnia. Plan: tabela workout_plans (v18),
// każdy trening ma nazwę, kolor, dni tygodnia (1 = pon … 7 = nd) i ćwiczenia [{ id, sets }].
// Trening można stworzyć od zera albo z ostatniego treningu.

const COLORS = ['#F5A04A', '#5ED3A2', '#B07CF2', '#4FB3F6', '#F0627A', '#E8D45A', '#7AD3E0'];
const DAY = 864e5;
const isoDay = (d) => ((d.getDay() + 6) % 7) + 1; // 1 = poniedziałek
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function weekDays() {
  const today = startOfDay(new Date());
  const mon = new Date(today.getTime() - (isoDay(today) - 1) * DAY);
  return Array.from({ length: 7 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
}

export default function PlanWeek({ me, recent, onStart }) {
  const { t, tp, group, exName } = useI18n();
  const [plans, setPlans] = useState(null);
  const [exMap, setExMap] = useState({});
  const [done, setDone] = useState([]); // daty treningów z tego tygodnia
  const [sel, setSel] = useState(() => startOfDay(new Date()).getTime());
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState('');
  const days = useMemo(weekDays, []);
  const today = startOfDay(new Date()).getTime();

  useEffect(() => {
    let alive = true;
    (async () => {
      const [p, w] = await Promise.all([
        supabase.from('workout_plans').select('*').eq('user_id', me.id).order('position').order('created_at'),
        supabase.from('workouts').select('started_at,plan_id').eq('user_id', me.id).gte('started_at', days[0].toISOString()),
      ]);
      if (!alive) return;
      if (p.error) setErr(p.error.message);
      const list = p.data || [];
      const ids = [...new Set(list.flatMap((x) => (x.exercises || []).map((e) => e.id)))];
      if (ids.length) {
        const { data } = await supabase.from('exercises').select('id,name,name_en,muscle_group,equipment,unilateral').in('id', ids);
        if (!alive) return;
        setExMap((m) => ({ ...m, ...Object.fromEntries((data || []).map((e) => [e.id, e])) }));
      }
      setPlans(list);
      setDone((w.data || []).map((x) => ({ ts: startOfDay(new Date(x.started_at)).getTime(), plan: x.plan_id })));
    })();
    return () => {
      alive = false;
    };
  }, [me.id, reload, days]);

  const planFor = (d) => (plans || []).find((p) => (p.weekdays || []).includes(isoDay(d)));
  const groupsOf = (p) => [...new Set((p.exercises || []).map((e) => exMap[e.id]?.muscle_group).filter(Boolean))];

  // start treningu z planu: ćwiczenia z planu, serie z podpowiedziami z ostatniego razu
  async function start(p) {
    const ids = (p.exercises || []).map((e) => e.id);
    // podpowiedzi z ostatniego razu w tym treningu z planu (po nazwie), inaczej z ostatniego razu gdziekolwiek
    const last = await lastByExercise(me.id, ids, { planId: p.id, name: p.name });
    const items = (p.exercises || [])
      .filter((e) => exMap[e.id])
      .map((e, k) => {
        const prev = last[e.id];
        const ps = prev?.sets || [];
        const n = Math.max(1, Number(e.sets) || ps.length || 1);
        return {
          exercise: exMap[e.id],
          sets: hintedSets(n, ps),
          lastSets: ps.map((s) => ({ warm: s.is_warmup, hint: hintOf(s) })),
          note: '',
          unilateral: Boolean(exMap[e.id].unilateral),
          ratio: prev?.pulley_ratio || 1,
          group: null,
          shared: false,
          key: `p${k}${Date.now()}`,
        };
      });
    onStart(items, p.name, p.id);
  }

  if (plans === null) return null;

  const selDate = new Date(sel);
  const selPlan = planFor(selDate);
  // Zaliczone dni tygodnia. Dzień z planu jest zrobiony, gdy tego dnia był trening bez planu albo z tego treningu planu.
  // Trening z planu zrobiony w inny dzień (nadrobiony albo wcześniej) zalicza najwcześniejszy niezaliczony dzień tego treningu.
  // Dzień bez planu: zrobiony, gdy był jakikolwiek trening.
  const doneDays = new Set();
  {
    const used = new Set();
    for (const d of days) {
      const p = planFor(d);
      const ts = d.getTime();
      // dzień bez planu: tylko kropka, nie zabiera treningu z planu innym dniom
      if (!p) {
        if (done.some((x) => x.ts === ts)) doneDays.add(ts);
        continue;
      }
      const k = done.findIndex((x, j) => !used.has(j) && x.ts === ts && (!x.plan || x.plan === p.id));
      if (k >= 0) {
        used.add(k);
        doneDays.add(ts);
      }
    }
    for (const d of days) {
      const p = planFor(d);
      const ts = d.getTime();
      if (!p || doneDays.has(ts)) continue;
      const k = done.findIndex((x, j) => !used.has(j) && x.plan === p.id);
      if (k >= 0) {
        used.add(k);
        doneDays.add(ts);
      }
    }
  }
  const isDone = (ts) => doneDays.has(ts);
  const selDone = isDone(sel);
  const planned = days.filter((d) => planFor(d));
  const doneCount = planned.filter((d) => isDone(d.getTime())).length;
  const allDone = planned.length > 0 && doneCount === planned.length; // cały tydzień z planu zrobiony = złota karta

  const countEl = planned.length > 0 && (
    <span className="plan-count" title={t('Ten tydzień')} aria-label={`${t('Ten tydzień')}: ${doneCount}/${planned.length}`}>
      {doneCount}/{planned.length}
    </span>
  );

  // lista „Ten tydzień” jest widoczna dopiero po kliknięciu w plan (w oknie planu)
  const weekList = planned.length > 0 && (
    <div className="card plan-list">
      <div className="row between" style={{ marginBottom: 6 }}>
        <b>{t('Ten tydzień')}</b>
        <span className="plan-count">
          {doneCount}/{planned.length}
        </span>
      </div>
      {planned.map((d) => {
        const p = planFor(d);
        const ts = d.getTime();
        const st = isDone(ts) ? t('Zrobione') : ts === today ? t('Dziś') : ts < today ? t('Pominięty') : d.toLocaleDateString(getLocale(), { weekday: 'short' }).replace('.', '');
        return (
          <div key={ts} className={`pl-row ${ts === today ? 'today' : ''}`}>
            <i style={{ background: p.color }} />
            <span className="pl-name">{p.name}</span>
            <span className="mute small">{st}</span>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="plan-week" role="tablist" aria-label={t('Ten tydzień')}>
        {days.map((d) => {
          const p = planFor(d);
          const ts = d.getTime();
          const did = isDone(ts);
          const missed = p && !did && ts < today;
          return (
            <button key={ts} role="tab" aria-selected={sel === ts} className={`pw-day ${sel === ts ? 'on' : ''} ${ts === today ? 'today' : ''}`} onClick={() => setSel(ts)}>
              <span className="pw-name">{d.toLocaleDateString(getLocale(), { weekday: 'short' }).replace('.', '')}</span>
              <span className="pw-num">{d.getDate()}</span>
              <i
                className={`pw-dot ${missed ? 'ring' : ''} ${!p && !did ? 'none' : ''}`}
                style={p || did ? (missed ? { borderColor: p.color } : { background: p?.color || 'var(--lime)' }) : undefined}
              />
            </button>
          );
        })}
      </div>

      {plans.length === 0 ? (
        <div className="card plan-card empty">
          <b>{t('Twój plan')}</b>
          <p className="mute small" style={{ margin: '4px 0 10px' }}>
            {t('Przypisz treningi do dni tygodnia, a tutaj zobaczysz, co masz dziś.')}
          </p>
          <button className="btn primary" onClick={() => setEditing(true)}>
            {t('Ustaw plan')}
          </button>
        </div>
      ) : (
        <div
          className="card plan-card clickable"
          // kolor karty (ten sam gradient): cały tydzień z planu zrobiony = złoty; zrobiony = zielony, zaplanowany i niezrobiony (dziś albo pominięty) = czerwony,
          // dzień wolny = kolor akcentu, przyszły zaplanowany = kolor treningu z planu
          style={{ '--plan': allDone ? 'var(--gold)' : selDone ? 'var(--done)' : selPlan ? (sel <= today ? 'var(--danger)' : selPlan.color) : 'var(--lime)' }}
          role="button"
          tabIndex={0}
          aria-label={t('Mój plan')}
          onClick={() => setEditing(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setEditing(true);
            }
          }}
        >
          <span className="mute small">
            {sel === today ? t('Dziś') : selDate.toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}
          </span>
          {selPlan ? (
            <>
              <div className="row between plan-head">
                <div className="plan-title">{selPlan.name}</div>
                {countEl}
              </div>
              <div className="plan-meta">
                {[...groupsOf(selPlan).map(group), `${(selPlan.exercises || []).length} ${tp((selPlan.exercises || []).length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}`].join(' · ')}
              </div>
              {selDone ? (
                <div className="plan-done">{t('✓ Zrobione')}</div>
              ) : (
                <button
                  className="btn primary block"
                  style={{ marginTop: 12 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    start(selPlan);
                  }}
                  disabled={!(selPlan.exercises || []).length}
                >
                  {sel === today ? t('Zacznij dzisiejszy trening') : t('Zacznij ten trening')}
                </button>
              )}
            </>
          ) : (
            <>
              <div className="row between plan-head">
                <div className="plan-title">{selDone ? t('Trening zrobiony') : t('Dzień wolny')}</div>
                {countEl}
              </div>
              <div className="plan-meta">{t('Nic zaplanowanego na ten dzień.')}</div>
            </>
          )}
        </div>
      )}

      {err && <p className="err">{err}</p>}

      {editing && (
        <PlanEditor
          me={me}
          plans={plans}
          exMap={exMap}
          recent={recent}
          weekList={weekList}
          onExercises={(list) => setExMap((m) => ({ ...m, ...Object.fromEntries(list.map((e) => [e.id, e])) }))}
          onClose={() => {
            setEditing(false);
            setReload((n) => n + 1);
          }}
          t={t}
          tp={tp}
          group={group}
          exName={exName}
        />
      )}
    </>
  );
}

// Edycja planu: treningi z planu (nazwa, dni tygodnia, ćwiczenia), nowy od zera albo z ostatniego treningu.
// Każda zmiana zapisuje się od razu.
function PlanEditor({ me, plans: initial, exMap, recent, weekList, onExercises, onClose, t, tp, group, exName }) {
  const [plans, setPlans] = useState(initial);
  const [picking, setPicking] = useState(null); // id treningu, do którego dodajemy ćwiczenie
  const [fromRecent, setFromRecent] = useState(false);
  const [err, setErr] = useState('');
  const DAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

  async function save(id, patch) {
    setPlans((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    const { error } = await supabase.from('workout_plans').update(patch).eq('id', id);
    if (error) setErr(t('Nie udało się zapisać:') + ' ' + error.message);
  }

  async function create(name, exercises) {
    setErr('');
    const color = COLORS[plans.length % COLORS.length];
    const { data, error } = await supabase
      .from('workout_plans')
      .insert({ user_id: me.id, name: name.slice(0, 60) || t('Trening'), color, exercises, position: plans.length })
      .select()
      .single();
    if (error) return setErr(t('Nie udało się zapisać:') + ' ' + error.message);
    setPlans((ps) => [...ps, data]);
  }

  // dzień może mieć tylko jeden trening z planu: wybranie dnia zabiera go innemu
  async function toggleDay(p, d) {
    const on = (p.weekdays || []).includes(d);
    if (!on)
      for (const o of plans) if (o.id !== p.id && (o.weekdays || []).includes(d)) await save(o.id, { weekdays: o.weekdays.filter((x) => x !== d) });
    await save(p.id, { weekdays: on ? p.weekdays.filter((x) => x !== d) : [...(p.weekdays || []), d].sort() });
  }

  async function removePlan(p) {
    if (!(await confirmDialog(t('Usunąć „{name}” z planu? Zapisane treningi zostają.', { name: p.name }), { ok: t('Usuń'), danger: true }))) return;
    const { error } = await supabase.from('workout_plans').delete().eq('id', p.id);
    if (error) return setErr(t('Nie udało się usunąć:') + ' ' + error.message);
    setPlans((ps) => ps.filter((x) => x.id !== p.id));
  }

  function fromWorkout(w) {
    const items = [...(w.workout_exercises || [])].sort((a, b) => a.position - b.position);
    onExercises(items.map((x) => x.exercises).filter((e) => e?.id));
    const groups = [...new Set(items.map((x) => x.exercises?.muscle_group).filter(Boolean))].map(group);
    create(
      w.name || groups.join(', ') || t('Trening'),
      items.filter((x) => x.exercise_id).map((x) => ({ id: x.exercise_id, sets: (x.sets || []).filter((s) => !s.is_warmup).length || 1 }))
    );
    setFromRecent(false);
  }

  return (
    <div className="modal">
      <div className="modal-head">
        <span>{t('Mój plan')}</span>
        <button className="btn small" onClick={onClose}>
          {t('Gotowe')}
        </button>
      </div>
      <div className="modal-body">
        {err && <p className="err">{err}</p>}
        {weekList}
        {plans.length === 0 && <p className="mute">{t('Dodaj pierwszy trening do planu: od zera albo z ostatniego treningu.')}</p>}
        {plans.map((p) => (
          <div className="card pe-card" key={p.id} style={{ '--plan': p.color }}>
            <div className="row" style={{ gap: 8 }}>
              <i className="pe-dot" />
              <input
                className="pe-name"
                defaultValue={p.name}
                maxLength={60}
                aria-label={t('Nazwa treningu')}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== p.name) save(p.id, { name: v });
                }}
              />
            </div>
            <div className="chips pe-days">
              {DAYS.map((label, k) => (
                <button key={label} className={`chip ${(p.weekdays || []).includes(k + 1) ? 'on' : ''}`} onClick={() => toggleDay(p, k + 1)}>
                  {t(label)}
                </button>
              ))}
            </div>
            {(p.exercises || []).map((e, k) => (
              <div className="pe-ex" key={`${e.id}${k}`}>
                <span>{exMap[e.id] ? exName(exMap[e.id]) : '…'}</span>
                <span className="pe-sets">
                  <button className="btn small" aria-label={t('Mniej serii')} onClick={() => save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, sets: Math.max(1, (x.sets || 1) - 1) } : x)) })}>
                    −
                  </button>
                  <span className="small">
                    {e.sets || 1} {tp(e.sets || 1, 'seria', 'serie', 'serii')}
                  </span>
                  <button className="btn small" aria-label={t('Więcej serii')} onClick={() => save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, sets: Math.min(10, (x.sets || 1) + 1) } : x)) })}>
                    +
                  </button>
                  <button className="btn small danger" aria-label={t('Usuń ćwiczenie')} onClick={() => save(p.id, { exercises: p.exercises.filter((_, j) => j !== k) })}>
                    ×
                  </button>
                </span>
              </div>
            ))}
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <button className="btn small" onClick={() => setPicking(p.id)}>
                {t('+ Ćwiczenie')}
              </button>
              <button className="btn small danger" onClick={() => removePlan(p)}>
                {t('Usuń z planu')}
              </button>
            </div>
          </div>
        ))}

        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <button className="btn primary" style={{ flex: 1 }} onClick={() => create(`${t('Trening')} ${String.fromCharCode(65 + plans.length)}`, [])}>
            {t('+ Nowy trening')}
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => setFromRecent(!fromRecent)} disabled={!recent.length}>
            {t('Z ostatniego treningu')}
          </button>
        </div>
        {fromRecent && (
          <div className="card" style={{ marginTop: 10 }}>
            {recent.map((w) => {
              const groups = [...new Set((w.workout_exercises || []).map((x) => x.exercises?.muscle_group).filter(Boolean))].map(group);
              return (
                <button key={w.id} className="pl-row" onClick={() => fromWorkout(w)}>
                  <span className="pl-name">{w.name || groups.join(', ') || t('Trening')}</span>
                  <span className="mute small">{new Date(w.started_at).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' })}</span>
                </button>
              );
            })}
          </div>
        )}
        <p className="mute small">{t('Kliknij dni tygodnia, żeby przypisać trening. Jeden dzień = jeden trening z planu.')}</p>
      </div>

      {picking && (
        <div className="modal">
          <div className="modal-head">
            <span>{t('Wybierz ćwiczenie')}</span>
            <button className="btn small" onClick={() => setPicking(null)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises
              me={me}
              pick
              onPick={(ex) => {
                const p = plans.find((x) => x.id === picking);
                onExercises([ex]);
                if (p) save(p.id, { exercises: [...(p.exercises || []), { id: ex.id, sets: 3 }] });
                setPicking(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
