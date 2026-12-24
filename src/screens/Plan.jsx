import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase';
import { getLocale, defaultRatio } from '../lib';
import { useI18n } from '../i18n';
import { confirmDialog } from '../Confirm';
import Exercises from './Exercises';
import { lastByExercise, recentByExercise, hintOf, hintedSets } from '../prefill';
import { weekIdxOf, rirVal } from '../rir';
import ExThumb from '../ExThumb.jsx';
import { shakeLast } from '../shake';
import Empty from '../Empty';
import Glyph from '../Glyph';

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

export default function PlanWeek({ me, recent, onStart, onProfileSaved }) {
  const { t, tp, group, exName } = useI18n();
  const [plans, setPlans] = useState(null);
  const [exMap, setExMap] = useState({});
  const [done, setDone] = useState([]); // daty treningów z tego tygodnia
  const [sel, setSel] = useState(() => startOfDay(new Date()).getTime());
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);
  const [err, setErr] = useState('');
  const [rowMenu, setRowMenu] = useState(null); // dzień z listy „Ten tydzień” z otwartym menu
  const [inbox, setInbox] = useState([]); // plany wysłane mi przez znajomych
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
      const { data: sh } = await supabase.from('plan_shares').select('id,from_user,payload,created_at').eq('to_user', me.id).order('created_at', { ascending: false });
      if (sh?.length) {
        const { data: pr } = await supabase.from('profiles').select('id,name').in('id', [...new Set(sh.map((x) => x.from_user))]);
        const nm = Object.fromEntries((pr || []).map((x) => [x.id, x.name]));
        if (alive) setInbox(sh.map((x) => ({ ...x, fromName: nm[x.from_user] || '?' })));
      } else if (alive) setInbox([]);
      setDone((w.data || []).map((x) => ({ ts: startOfDay(new Date(x.started_at)).getTime(), plan: x.plan_id })));
    })();
    return () => {
      alive = false;
    };
  }, [me.id, reload, days]);

  const planFor = (d) => (plans || []).find((p) => (p.weekdays || []).includes(isoDay(d)));
  // partie treningu z planu, od największej liczby serii
  const groupsOf = (p) => {
    const by = {};
    for (const e of p.exercises || []) {
      const g = exMap[e.id]?.muscle_group;
      if (g) by[g] = (by[g] || 0) + (Number(e.sets) || 1);
    }
    return Object.keys(by).sort((a, b) => by[b] - by[a]);
  };

  // start treningu z planu: ćwiczenia z planu, serie z podpowiedziami z ostatniego razu
  async function start(p) {
    const ids = (p.exercises || []).map((e) => e.id);
    // podpowiedzi z ostatniego razu w tym treningu z planu (po nazwie), inaczej z ostatniego razu gdziekolwiek
    const last = await lastByExercise(me.id, ids, { planId: p.id, name: p.name });
    const recent = await recentByExercise(me.id, ids, { planId: p.id });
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
          recent: recent[e.id] || [],
          note: '',
          unilateral: Boolean(exMap[e.id].unilateral),
          ratio: prev?.pulley_ratio || defaultRatio(exMap[e.id]),
          group: null,
          shared: false,
          range: Number(e.max) > 0 ? { min: Number(e.min) || Number(e.max), max: Number(e.max) } : null,
          key: `p${k}${Date.now()}`,
        };
      });
    onStart(items, p.name, p.id);
  }

  // import planu od znajomego: zastępuje mój plan albo dodaje do niego (dni z nowego planu mają pierwszeństwo)
  async function importPlan(sh, replace) {
    const incoming = (sh.payload?.plans || []).filter((p) => p?.name);
    const ids = [...new Set(incoming.flatMap((p) => (p.exercises || []).map((e) => e.id)))];
    const { data: ok } = ids.length ? await supabase.from('exercises').select('id').in('id', ids) : { data: [] };
    const known = new Set((ok || []).map((e) => e.id));
    const skipped = ids.filter((id) => !known.has(id)).length;
    const q = replace
      ? t('Zastąpić twój plan planem od {name}? Twoje obecne treningi z planu zostaną usunięte (zapisane treningi zostają).', { name: sh.fromName })
      : t('Dodać plan od {name} do twojego? Dni z nowego planu zastąpią twoje w te same dni.', { name: sh.fromName });
    if (!(await confirmDialog(q, { ok: t('Importuj') }))) return;
    setErr('');
    const days = new Set(incoming.flatMap((p) => p.weekdays || []));
    if (replace) {
      const { error } = await supabase.from('workout_plans').delete().eq('user_id', me.id);
      if (error) return setErr(t('Nie udało się zapisać:') + ' ' + error.message);
    } else {
      for (const o of plans || [])
        if ((o.weekdays || []).some((d) => days.has(d)))
          await supabase.from('workout_plans').update({ weekdays: o.weekdays.filter((d) => !days.has(d)) }).eq('id', o.id);
    }
    const base = replace ? 0 : (plans || []).length;
    const rows = incoming.map((p, k) => ({
      user_id: me.id,
      name: String(p.name).slice(0, 60),
      color: /^#[0-9a-fA-F]{6}$/.test(p.color || '') ? p.color : COLORS[(base + k) % COLORS.length],
      weekdays: (p.weekdays || []).filter((d) => d >= 1 && d <= 7),
      exercises: (p.exercises || []).filter((e) => known.has(e.id)).map((e) => ({ id: e.id, sets: Math.min(10, Math.max(1, Number(e.sets) || 1)) })),
      position: base + k,
    }));
    if (rows.length) {
      const { error } = await supabase.from('workout_plans').insert(rows);
      if (error) return setErr(t('Nie udało się zapisać:') + ' ' + error.message);
    }
    await supabase.from('plan_shares').delete().eq('id', sh.id);
    if (skipped) setErr(t('Pominięto {n} własnych ćwiczeń nadawcy (nie masz do nich dostępu).', { n: skipped }));
    setReload((n) => n + 1);
  }

  async function dropShare(sh) {
    await supabase.from('plan_shares').delete().eq('id', sh.id);
    setInbox((x) => x.filter((y) => y.id !== sh.id));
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
    <span className={`plan-prog ${allDone ? 'all' : ''}`} title={t('Ten tydzień')} aria-label={`${t('Ten tydzień')}: ${doneCount}/${planned.length}`}>
      {planned.length <= 7 && planned.map((_, k) => <i key={k} className={k < doneCount ? 'on' : ''} />)}
      <b>
        {doneCount}/{planned.length}
      </b>
    </span>
  );

  // lista „Ten tydzień” jest widoczna dopiero po kliknięciu w plan (w oknie planu)
  const weekList = (removeDay) =>
    planned.length > 0 && (
      <div className="card plan-list">
        <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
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
            <div key={ts}>
              <button type="button" className={`pl-row ${ts === today ? 'today' : ''}`} onClick={() => setRowMenu(rowMenu === ts ? null : ts)} aria-expanded={rowMenu === ts}>
                <i style={{ background: p.color }} />
                <span className="pl-name">{p.name}</span>
                <span className="mute small">{st}</span>
              </button>
              {rowMenu === ts && (
                <div className="pl-actions">
                  <button className="btn primary small" onClick={() => start(p)}>
                    {t('Wykonaj')}
                  </button>
                  <button
                    className="btn small danger"
                    onClick={async () => {
                      const day = d.toLocaleDateString(getLocale(), { weekday: 'long' });
                      if (!(await confirmDialog(t('Usunąć „{name}” z dnia: {day}? Trening zostaje w planie na inne dni, zapisane treningi zostają.', { name: p.name, day }), { ok: t('Usuń'), danger: true }))) return;
                      setRowMenu(null);
                      await removeDay(p, isoDay(d));
                    }}
                  >
                    {t('Usuń')}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );

  const inboxEl = inbox.map((sh) => (
    <div className="card plan-inbox" key={sh.id}>
      <div>
        <b>{t('{name} wysłał(a) ci plan', { name: sh.fromName })}</b>
        <div className="mute small">{(sh.payload?.plans || []).map((p) => p.name).join(', ')}</div>
      </div>
      <div className="pl-actions">
        <button className="btn primary small" onClick={() => importPlan(sh, true)}>
          {t('Zastąp mój plan')}
        </button>
        <button className="btn small" onClick={() => importPlan(sh, false)}>
          {t('Dodaj do mojego')}
        </button>
        <button className="btn small" onClick={() => dropShare(sh)}>
          {t('Odrzuć')}
        </button>
      </div>
    </div>
  ));

  return (
    <>
      {inboxEl}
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
                className={`pw-dot ${missed ? 'missed' : ''} ${!p && !did ? 'none' : ''}`}
                style={p || did ? (missed ? { borderColor: p.color } : { background: p?.color || 'var(--lime)' }) : undefined}
              />
            </button>
          );
        })}
      </div>

      {plans.length === 0 ? (
        <div className="card plan-card empty">
          <b>{t('Twój plan')}</b>
          <p className="mute small" style={{ margin: 'var(--sp-2) 0 var(--sp-5)' }}>
            {t('Przypisz treningi do dni tygodnia, a tutaj zobaczysz, co masz zaplanowane na dziś.')}
          </p>
          <button className="btn primary" onClick={() => setEditing(true)}>
            {t('Ustaw plan')}
          </button>
        </div>
      ) : (
        <div
          key={sel}
          className="card plan-card clickable day-in"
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
          <div className="plan-top">
            {selPlan && <i style={{ background: selPlan.color }} />}
            <span>
            {sel === today ? t('Dziś') : selDate.toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}
            {me.suggest && me.rirPlanOn && weekIdxOf(me.rirPlan, selDate) >= 0 && ` · ${t('Tydzień {n}', { n: weekIdxOf(me.rirPlan, selDate) + 1 })}`}
            </span>
            {countEl}
          </div>
          {selPlan ? (
            <>
              <div className="row between plan-head">
                <div className="plan-title">{selPlan.name}</div>
              </div>
              <div className="plan-meta">
                {(() => {
                  const gs = groupsOf(selPlan).map(group);
                  const n = (selPlan.exercises || []).length;
                  // trzy główne partie, reszta jako „+2”: jedna spokojna linijka zamiast listy na dwa wiersze
                  return `${gs.slice(0, 3).join(', ')}${gs.length > 3 ? `\u00A0+${gs.length - 3}` : ''}${gs.length ? '\u00A0· ' : ''}${n}\u00A0${tp(n, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}`;
                })()}
              </div>
              {selDone ? (
                <div className="plan-done">{t('✓ Zrobione')}</div>
              ) : (
                <button
                  className="btn primary block"
                  style={{ marginTop: 'var(--sp-6)' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!(selPlan.exercises || []).length) {
                      shakeLast();
                      return setErr(t('Ten trening nie ma ćwiczeń. Dodaj je w „Edytuj plan”.'));
                    }
                    start(selPlan);
                  }}
                >
                  {sel === today ? t('Zacznij dzisiejszy trening') : t('Zacznij ten trening')}
                </button>
              )}
            </>
          ) : (
            <>
              <div className="row between plan-head">
                <div className="plan-title">{selDone ? t('Trening zrobiony') : t('Dzień wolny')}</div>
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
          onPlans={setPlans}
          onProfileSaved={onProfileSaved}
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
function PlanEditor({ me, plans: initial, exMap, recent, weekList, onPlans, onProfileSaved, onExercises, onClose, t, tp, group, exName }) {
  const [plans, setPlans] = useState(initial);
  const [picking, setPicking] = useState(null); // id treningu, do którego dodajemy ćwiczenie
  const [swapping, setSwapping] = useState(null); // {pid, k}: zamiana ćwiczenia w planie
  // przeciąganie ćwiczeń: przytrzymaj wiersz, przesuń, puść (kolejność zapisuje się po puszczeniu)
  const [drag, setDrag] = useState(null); // {pid, k (obecne miejsce), list}
  const dragRef = useRef(null);
  const holdRef = useRef(null);
  const rowRefs = useRef({});
  useEffect(() => {
    if (!drag) return undefined;
    const stop = (e) => e.preventDefault(); // iPhone: bez przewijania strony w trakcie przeciągania
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [Boolean(drag)]); // eslint-disable-line react-hooks/exhaustive-deps
  function holdStart(e, p, k) {
    if (e.target.closest('button, input')) return;
    const x0 = e.clientX, y0 = e.clientY, id = e.pointerId, el = e.currentTarget;
    clearTimeout(holdRef.current?.timer);
    holdRef.current = {
      x0, y0,
      timer: setTimeout(() => {
        try { el.setPointerCapture?.(id); } catch { /* palec już puścił */ }
        navigator.vibrate?.(15);
        const d = { pid: p.id, k, list: [...(p.exercises || [])] };
        dragRef.current = d;
        setDrag(d);
      }, 350),
    };
  }
  function holdMove(e, p) {
    const h = holdRef.current;
    const d = dragRef.current;
    if (!d) {
      // ruch przed czasem = przewijanie, nie przeciąganie
      if (h && Math.hypot(e.clientX - h.x0, e.clientY - h.y0) > 8) clearTimeout(h.timer);
      return;
    }
    if (d.pid !== p.id) return;
    const y = e.clientY;
    const scroller = e.currentTarget.closest('.modal-body, .content');
    if (scroller) {
      if (y < 110) scroller.scrollTop -= 12;
      else if (y > window.innerHeight - 110) scroller.scrollTop += 12;
    }
    let to = d.list.length - 1;
    for (let j = 0; j < d.list.length; j++) {
      const r = rowRefs.current[`${p.id}:${j}`]?.getBoundingClientRect();
      if (r && y < r.top + r.height / 2) {
        to = j;
        break;
      }
    }
    if (to === d.k) return;
    const list = [...d.list];
    const [x] = list.splice(d.k, 1);
    list.splice(to, 0, x);
    const nd = { ...d, k: to, list };
    dragRef.current = nd;
    setDrag(nd);
  }
  function holdEnd() {
    clearTimeout(holdRef.current?.timer);
    holdRef.current = null;
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    setDrag(null);
    const p = plans.find((x) => x.id === d.pid);
    if (p && d.list.some((x, j) => x !== (p.exercises || [])[j])) save(d.pid, { exercises: d.list });
  }
  const [fromRecent, setFromRecent] = useState(false);
  const [err, setErr] = useState('');
  const DAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
  const [ptab, setPtab] = useState(() => (initial.some((p) => (p.weekdays || []).length) ? 'week' : 'edit')); // zakładki okna planu
  const [sending, setSending] = useState(null); // lista osób, gdy wybieramy odbiorcę planu
  const [sentTo, setSentTo] = useState('');
  // zmiany w edytorze od razu widać w liście „Ten tydzień” i na Start
  useEffect(() => {
    onPlans(plans);
  }, [plans]); // eslint-disable-line react-hooks/exhaustive-deps

  async function openSend() {
    const { data } = await supabase.from('profiles').select('id,name').neq('id', me.id).order('name');
    setSending(data || []);
  }
  async function sendTo(p) {
    const payload = { v: 1, plans: plans.map((x) => ({ name: x.name, color: x.color, weekdays: x.weekdays || [], exercises: x.exercises || [] })) };
    const { error } = await supabase.from('plan_shares').insert({ from_user: me.id, to_user: p.id, payload });
    if (error) return setErr(t('Nie udało się wysłać:') + ' ' + error.message);
    setSending(null);
    setSentTo(p.name);
  }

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
    p = plans.find((x) => x.id === p.id) || p;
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
        <span className="row" style={{ gap: 'var(--sp-4)' }}>
          {t('Mój plan')}
          {plans.length > 0 && (
            <button className="icon-btn share-plan" onClick={openSend} aria-label={t('Wyślij plan znajomemu')} title={t('Wyślij plan znajomemu')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" />
              </svg>
            </button>
          )}
        </span>
        <button className="btn small" onClick={onClose}>
          {t('Gotowe')}
        </button>
      </div>
      <div className="modal-body">
        {err && <p className="err">{err}</p>}
        <div className="seg" style={{ marginBottom: 'var(--sp-6)' }}>
          {[
            ['week', t('Tydzień')],
            ['edit', t('Edycja')],
          ].map(([k, l]) => (
            <button key={k} className={ptab === k ? 'on' : ''} onClick={() => setPtab(k)}>
              {l}
            </button>
          ))}
        </div>
        {ptab === 'week' && (
          <>
        {weekList((p, d) => toggleDay(p, d)) || <Empty icon="cal" text={t('Brak treningów w tym tygodniu. Przypisz dni w zakładce Edycja.')} />}
        {sentTo && <p className="mute small">{t('Wysłano do: {name}', { name: sentTo })}</p>}
        {sending && (
          <div className="card">
            <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
              <b>{t('Komu wysłać plan?')}</b>
              <button className="btn small" onClick={() => setSending(null)}>
                {t('Anuluj')}
              </button>
            </div>
            {sending.map((p) => (
              <button key={p.id} className="list-item" onClick={() => sendTo(p)}>
                {p.name || '?'}
              </button>
            ))}
          </div>
        )}
        {me.suggest && me.rirPlanOn && <RirPlan me={me} onSaved={onProfileSaved} t={t} />}
          </>
        )}
        {ptab === 'edit' && (
          <>
        {plans.length === 0 && <p className="mute">{t('Dodaj pierwszy trening do planu: od zera albo z ostatniego treningu.')}</p>}
        {plans.map((p) => (
          <div className="card pe-card" key={p.id} style={{ '--plan': p.color }}>
            <div className="row" style={{ gap: 'var(--sp-4)' }}>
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
            {(drag?.pid === p.id ? drag.list : p.exercises || []).map((e, k) => (
              <div
                key={`${e.id}${k}`}
                ref={(el) => (rowRefs.current[`${p.id}:${k}`] = el)}
                className={`pe-row ${drag?.pid === p.id && drag.k === k ? 'pe-dragging' : ''}`}
                onPointerDown={(ev) => holdStart(ev, p, k)}
                onPointerMove={(ev) => holdMove(ev, p)}
                onPointerUp={holdEnd}
                onPointerCancel={holdEnd}
                onContextMenu={(ev) => ev.preventDefault()}
              >
              <div className="pe-ex">
                <span className="ex-row-t"><ExThumb ex={exMap[e.id]} size={32} />{exMap[e.id] ? exName(exMap[e.id]) : '…'}</span>
                <span className="pe-sets">
                  <button className="btn small pe-swap" aria-label={t('Zamień ćwiczenie')} title={t('Zamień ćwiczenie')} onClick={() => setSwapping({ pid: p.id, k })}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h12l-3-3M17 17H5l3 3" /></svg>
                  </button>
                  <button className="btn small danger" aria-label={t('Usuń ćwiczenie')} onClick={() => save(p.id, { exercises: p.exercises.filter((_, j) => j !== k) })}>
                    <Glyph name="x" />
                  </button>
                </span>
              </div>
              <div className="pe-row2">
                <span className="pe-sets">
                  <button className="btn small" aria-label={t('Mniej serii')} onClick={() => save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, sets: Math.max(1, (x.sets || 1) - 1) } : x)) })}>
                    <Glyph name="minus" />
                  </button>
                  <span className="small">
                    {e.sets || 1} {tp(e.sets || 1, 'seria', 'serie', 'serii')}
                  </span>
                  <button className="btn small" aria-label={t('Więcej serii')} onClick={() => save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, sets: Math.min(10, (x.sets || 1) + 1) } : x)) })}>
                    <Glyph name="plus" />
                  </button>
                </span>
              {me.suggest && (
                <div className="pe-range">
                  <input
                    inputMode="numeric"
                    defaultValue={e.min || ''}
                    placeholder="8"
                    aria-label={t('Od')}
                    onBlur={(ev) => {
                      const v = Math.min(50, Number(ev.target.value.replace(/\D/g, '')) || 0) || null;
                      save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, min: v } : x)) });
                    }}
                  />
                  <span>–</span>
                  <input
                    inputMode="numeric"
                    defaultValue={e.max || ''}
                    placeholder="12"
                    aria-label={t('Do')}
                    onBlur={(ev) => {
                      const v = Math.min(50, Number(ev.target.value.replace(/\D/g, '')) || 0) || null;
                      save(p.id, { exercises: p.exercises.map((x, j) => (j === k ? { ...x, max: v } : x)) });
                    }}
                  />
                  <span className="mute small">{t('powt.')}</span>
                </div>
              )}
              </div>
              </div>
            ))}
            <div className="row" style={{ gap: 'var(--sp-4)', marginTop: 'var(--sp-5)' }}>
              <button className="btn small" onClick={() => setPicking(p.id)}>
                {t('+ Ćwiczenie')}
              </button>
              <button className="btn small danger" onClick={() => removePlan(p)}>
                {t('Usuń z planu')}
              </button>
            </div>
          </div>
        ))}

        <div className="row" style={{ gap: 'var(--sp-4)', marginTop: 'var(--sp-3)' }}>
          <button className="btn primary" style={{ flex: 1 }} onClick={() => create(`${t('Trening')} ${String.fromCharCode(65 + plans.length)}`, [])}>
            {t('+ Nowy trening')}
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => setFromRecent(!fromRecent)} disabled={!recent.length}>
            {t('Z ostatniego treningu')}
          </button>
        </div>
        {fromRecent && (
          <div className="card" style={{ marginTop: 'var(--sp-5)' }}>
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
        <p className="mute small">{t('Przytrzymaj ćwiczenie i przeciągnij, żeby zmienić kolejność. Strzałki obok zamieniają ćwiczenie na inne.')}</p>
          </>
        )}
      </div>

      {swapping && (
        <div className="modal">
          <div className="modal-head">
            <span>{t('Zamień ćwiczenie')}</span>
            <button className="btn small" onClick={() => setSwapping(null)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises
              me={me}
              pick
              onPick={(ex) => {
                const p = plans.find((x) => x.id === swapping.pid);
                onExercises([ex]);
                // serie i zakres zostają, zmienia się tylko ćwiczenie
                if (p) save(p.id, { exercises: p.exercises.map((x, j) => (j === swapping.k ? { ...x, id: ex.id } : x)) });
                setSwapping(null);
              }}
            />
          </div>
        </div>
      )}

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

// Planowany RIR na kolejne tygodnie cyklu (profiles.rir_plan). Cykl zaczyna się w poniedziałek wybranego tygodnia
// i powtarza się. Podpowiedź ciężaru liczy ciężar pod RIR z bieżącego tygodnia.
function RirPlan({ me, onSaved, t }) {
  const thisMon = () => {
    const x = new Date();
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const [plan, setPlan] = useState(() => me.rirPlan?.weeks?.length ? me.rirPlan : { start: thisMon(), weeks: [3, 2, 1, null] });
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  const curIdx = weekIdxOf(plan);
  async function put(next) {
    setPlan(next);
    const { error } = await supabase.from('profiles').update({ rir_plan: next }).eq('id', me.id);
    if (error) setErr(t('Nie udało się zapisać:') + ' ' + error.message);
    else onSaved?.();
  }
  useEffect(() => {
    if (!me.rirPlan?.weeks?.length) put(plan); // domyślny cykl zapisany od razu
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (v) => {
    const r = rirVal(v);
    if (!r) return '–';
    const one = (x) => (me.effortMode === 'rir' ? x : 10 - x);
    return r.last !== r.all ? `${one(r.all)}/${one(r.last)}` : String(one(r.all));
  };
  // ustawia, który tydzień cyklu jest teraz (przesuwa początek cyklu)
  const setCurrent = (k) => {
    const x = new Date();
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7) - 7 * k);
    put({ ...plan, start: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` });
  };
  const OPTS = [null, 4, '4/3', 3, '3/2', 2, '2/1', 1, '1/0', 0];
  // szybkie ustawianie: po wyborze celu od razu otwiera się następny tydzień
  const [quick, setQuick] = useState(() => {
    try {
      return localStorage.getItem('silownia_rir_quick') === '1';
    } catch {
      return false;
    }
  });
  const toggleQuick = () => {
    const v = !quick;
    setQuick(v);
    try {
      localStorage.setItem('silownia_rir_quick', v ? '1' : '0');
    } catch {}
    if (v && open === null) setOpen(0);
  };
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
        <b>{me.effortMode === 'rir' ? t('Planowany RIR') : t('Planowane RPE')}</b>
        <button className={`chip ${quick ? 'on' : ''}`} onClick={toggleQuick} aria-pressed={quick} title={t('Po wyborze celu od razu przechodzi do następnego tygodnia')}>
          {t('Szybkie ustawianie')}
        </button>
        <span className="mute small">{curIdx < 0 ? t('ten tydzień: bez celu') : t('teraz: tydzień {n} · {v}', { n: curIdx + 1, v: show(plan.weeks[curIdx]) })}</span>
      </div>
      {err && <p className="err">{err}</p>}
      {plan.weeks.map((v, k) => (
        <div className={`rir-week ${k === curIdx ? 'now' : ''}`} key={k}>
          <button className="rir-label" onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}>
            <span className="small">{t('Tydzień {n}', { n: k + 1 })}</span>
            <b>{show(v)}</b>
            {k === curIdx && <span className="mute small">{t('teraz')}</span>}
          </button>
          {open === k && (
            <>
              <div className="rir-chips">
                {OPTS.map((r) => (
                  <button key={String(r)} className={`chip ${String(v ?? '') === String(r ?? '') ? 'on' : ''}`} onClick={() => {
                      put({ ...plan, weeks: plan.weeks.map((x, j) => (j === k ? r : x)) });
                      if (quick) setOpen(k + 1 < plan.weeks.length ? k + 1 : null);
                    }}
                  >
                    {show(r)}
                  </button>
                ))}
              </div>
              {k !== curIdx && (
                <button className="btn small" style={{ marginTop: 'var(--sp-3)' }} onClick={() => setCurrent(k)}>
                  {t('Ustaw jako bieżący tydzień')}
                </button>
              )}
            </>
          )}
        </div>
      ))}
      <div className="pl-actions" style={{ paddingBottom: 0 }}>
        {plan.weeks.length < 26 && (
          <button className="btn small" onClick={() => put({ ...plan, weeks: [...plan.weeks, null] })}>
            + {t('Tydzień')}
          </button>
        )}
        {plan.weeks.length > 1 && (
          <button className="btn small" onClick={() => put({ ...plan, weeks: plan.weeks.slice(0, -1) })}>
            − {t('Tydzień')}
          </button>
        )}
      </div>
      <span className="mute small">{t('Kliknij tydzień, żeby zmienić cel albo ustawić go jako bieżący. „3/2” oznacza 3 we wszystkich seriach i 2 w ostatniej, a „–” to tydzień bez celu. Cykl ma do 26 tygodni (ok. 6 miesięcy) i się powtarza.')}</span>
    </div>
  );
}
