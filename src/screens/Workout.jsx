import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import Exercises from './Exercises';
import { parseNum, fmt } from '../lib';
import { useI18n } from '../i18n';

const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const REST_SECONDS = 90;
const LETTERS = 'ABCDEFGH';
const RATIOS = [1, 2, 3, 4];

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

// Superseria wymaga minimum dwóch ćwiczeń z tym samym numerem grupy, w przeciwnym razie to zwykłe ćwiczenie.
const normalize = (list) => {
  const count = {};
  for (const it of list) if (it.group != null) count[it.group] = (count[it.group] || 0) + 1;
  return list.map((it) => (it.group != null && count[it.group] < 2 ? { ...it, group: null } : it));
};

export default function Workout({ me, draft, setDraft, onDone }) {
  const { t, tp, exName } = useI18n();
  const [picking, setPicking] = useState(null); // null | 'single' | 'super'
  const [superSel, setSuperSel] = useState([]); // wybrane do superserii, kolejność = kolejność wykonywania
  const [superStep, setSuperStep] = useState(1);
  const [menu, setMenu] = useState(null); // indeks ćwiczenia z otwartym menu ⋯
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(Date.now());
  // przerwa nie trafia do szkicu: to chwilowy stan, nie dane treningu
  const [rest, setRest] = useState(null); // { end, len }

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const items = draft.items;
  const update = (next) => setDraft({ ...draft, items: next });
  const patch = (i, fn) => update(items.map((it, a) => (a === i ? fn(it) : it)));
  const elapsed = Math.max(0, Math.floor((now - draft.startedAt) / 1000));
  const restLeft = rest ? Math.ceil((rest.end - now) / 1000) : 0;
  const ratioOf = (it) => it.ratio || 1;

  // ostatni raz: serie i układ bloczków, żeby nie wpisywać wszystkiego od zera
  async function lastTime(ex) {
    let sets = [{ weight: '', reps: '', warm: false, done: false }];
    let ratio = 1;
    const { data } = await supabase
      .from('workouts')
      .select('started_at,workout_exercises!inner(exercise_id,pulley_ratio,sets(set_number,weight_kg,reps,is_warmup))')
      .eq('user_id', me.id)
      .eq('workout_exercises.exercise_id', ex.id)
      .order('started_at', { ascending: false })
      .limit(1);
    const we = data?.[0]?.workout_exercises?.[0];
    if (we?.sets?.length) {
      ratio = we.pulley_ratio || 1;
      sets = [...we.sets]
        .sort((a, b) => a.set_number - b.set_number)
        .map((s) => ({
          weight: String(s.weight_kg).replace('.', ','),
          reps: String(s.reps),
          warm: s.is_warmup,
          done: false,
        }));
    }
    return { sets, ratio };
  }

  async function addMany(exs, grouped) {
    setPicking(null);
    setSuperSel([]);
    setSuperStep(1);
    const loaded = await Promise.all(exs.map(lastTime));
    const gid = grouped ? Math.max(0, ...items.map((it) => it.group || 0)) + 1 : null;
    update([
      ...items,
      ...exs.map((ex, k) => ({ exercise: ex, sets: loaded[k].sets, ratio: loaded[k].ratio, group: gid })),
    ]);
  }

  const toggleSuper = (ex) =>
    setSuperSel((sel) => (sel.some((e) => e.id === ex.id) ? sel.filter((e) => e.id !== ex.id) : [...sel, ex]));

  const moveSuperSel = (k, dir) =>
    setSuperSel((sel) => {
      const n = [...sel];
      [n[k], n[k + dir]] = [n[k + dir], n[k]];
      return n;
    });

  const setField = (i, j, field, value) =>
    patch(i, (it) => ({ ...it, sets: it.sets.map((s, b) => (b !== j ? s : { ...s, [field]: value })) }));

  // odhaczenie serii uruchamia przerwę (dla serii rozgrzewkowych krótszą).
  // W superserii przerwa startuje dopiero po ostatnim ćwiczeniu rundy.
  function toggleDone(i, j) {
    const s = items[i].sets[j];
    const next = !s.done;
    setField(i, j, 'done', next);
    if (!next) return;
    const g = items[i].group;
    if (g != null && items.some((x, a) => a > i && x.group === g && x.sets[j])) return;
    const len = s.warm ? 45 : REST_SECONDS;
    setRest({ end: Date.now() + len * 1000, len });
    setNow(Date.now());
  }

  const addSet = (i) =>
    patch(i, (it) => {
      const prev = it.sets[it.sets.length - 1] || { weight: '', reps: '' };
      return { ...it, sets: [...it.sets, { weight: prev.weight, reps: prev.reps, warm: false, done: false }] };
    });

  // runda superserii = jedna seria więcej w każdym ćwiczeniu grupy
  const addRound = (idx) => update(items.map((it, a) => {
    if (!idx.includes(a)) return it;
    const prev = it.sets[it.sets.length - 1] || { weight: '', reps: '' };
    return { ...it, sets: [...it.sets, { weight: prev.weight, reps: prev.reps, warm: false, done: false }] };
  }));

  const removeSet = (i, j) => patch(i, (it) => ({ ...it, sets: it.sets.filter((_, b) => b !== j) }));

  const removeExercise = (i) => update(normalize(items.filter((_, a) => a !== i)));

  // przesuwa ćwiczenie w obrębie superserii (zmiana kolejności wykonywania)
  function move(i, dir) {
    const j = i + dir;
    if (!items[j] || items[j].group !== items[i].group || items[i].group == null) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    update(n);
    setMenu(j); // menu zostaje przy tym samym ćwiczeniu po zmianie kolejności
  }

  // wyjmuje ćwiczenie z superserii i stawia je zaraz za nią
  function ungroup(i) {
    const g = items[i].group;
    const rest2 = items.filter((_, a) => a !== i);
    let last = -1;
    rest2.forEach((x, a) => {
      if (x.group === g) last = a;
    });
    rest2.splice(last + 1, 0, { ...items[i], group: null });
    update(normalize(rest2));
    setMenu(null);
  }

  async function finish() {
    const valid = normalize(
      items
        .map((it) => ({ ...it, sets: it.sets.filter((s) => parseNum(s.reps) > 0) }))
        .filter((it) => it.sets.length > 0)
    );
    if (!valid.length) {
      setErr(t('Wpisz przynajmniej jedną serię z powtórzeniami.'));
      return;
    }

    // serie wypełnione, ale bez ptaszka, mogą być tylko podpowiedzią z ostatniego treningu
    const filled = valid.flatMap((it) => it.sets);
    const unticked = filled.filter((s) => !s.done).length;
    if (unticked > 0) {
      const text =
        unticked === filled.length
          ? t('Żadna seria nie jest odhaczona. Zapisać wszystkie wypełnione serie?')
          : t('{n} wypełnionych serii nie ma ptaszka. Zapisać je też?', { n: unticked });
      if (!window.confirm(text)) return;
    }

    setSaving(true);
    setErr('');

    const { data: w, error: e1 } = await supabase
      .from('workouts')
      .insert({
        user_id: me.id,
        started_at: new Date(draft.startedAt).toISOString(),
        duration_min: Math.max(1, Math.round((Date.now() - draft.startedAt) / 60000)),
      })
      .select()
      .single();
    if (e1) return fail(e1);

    const gmap = {};
    let gn = 0;
    const { data: wes, error: e2 } = await supabase
      .from('workout_exercises')
      .insert(
        valid.map((it, pos) => ({
          workout_id: w.id,
          exercise_id: it.exercise.id,
          position: pos,
          pulley_ratio: ratioOf(it),
          superset_group: it.group == null ? null : (gmap[it.group] ??= ++gn),
        }))
      )
      .select();
    if (e2) return fail(e2, w.id);

    const rows = valid.flatMap((it, pos) => {
      const we = wes.find((x) => x.position === pos);
      return it.sets.map((s, n) => ({
        workout_exercise_id: we.id,
        set_number: n + 1,
        weight_kg: parseNum(s.weight),
        reps: Math.round(parseNum(s.reps)),
        is_warmup: s.warm,
      }));
    });
    const { error: e3 } = await supabase.from('sets').insert(rows);
    if (e3) return fail(e3, w.id);

    setSaving(false);
    onDone();
  }

  async function fail(error, workoutId) {
    // sprzątamy niedokończony zapis (serie i ćwiczenia usuną się kaskadowo)
    if (workoutId) await supabase.from('workouts').delete().eq('id', workoutId);
    setSaving(false);
    setErr(t('Nie udało się zapisać:') + ' ' + error.message);
  }

  function cancel() {
    if (window.confirm(t('Porzucić ten trening? Wpisane serie przepadną.'))) onDone();
  }

  // ---------- pojedynczy wiersz serii ----------
  const setRow = (i, j) => {
    const s = items[i].sets[j];
    return (
      <div className={`set-row ${s.done ? 'done' : ''}`} key={j}>
        <button
          className={`setnum ${s.warm ? 'warm' : ''}`}
          onClick={() => setField(i, j, 'warm', !s.warm)}
          aria-label={s.warm ? t('Seria rozgrzewkowa, kliknij by zmienić na zwykłą') : t('Zwykła seria, kliknij by oznaczyć jako rozgrzewkową')}
        >
          {s.warm ? 'R' : j + 1}
        </button>
        <input
          inputMode="decimal"
          value={s.weight}
          onChange={(e) => setField(i, j, 'weight', e.target.value)}
          placeholder="0"
        />
        <input
          inputMode="numeric"
          value={s.reps}
          onChange={(e) => setField(i, j, 'reps', e.target.value)}
          placeholder="0"
        />
        <button
          className={`check ${s.done ? 'on' : ''}`}
          onClick={() => toggleDone(i, j)}
          aria-label={s.done ? t('Cofnij odhaczenie serii') : t('Odhacz serię')}
        >
          <CheckIcon />
        </button>
        <button className="x" onClick={() => removeSet(i, j)} aria-label={t('Usuń serię')}>
          ×
        </button>
      </div>
    );
  };

  const setHead = (ratio) => (
    <div className="set-head">
      <span>{t('Seria')}</span>
      <span>{ratio > 1 ? t('kg (stos)') : 'kg'}</span>
      <span>{t('Powt.')}</span>
      <span />
      <span />
    </div>
  );

  const ratioBadge = (it) => (ratioOf(it) > 1 ? <span className="ratio-badge">{ratioOf(it)}:1</span> : null);

  const dotsBtn = (i) => (
    <button className="x dots-btn" onClick={() => setMenu(i)} aria-label={t('Opcje ćwiczenia')}>
      ⋯
    </button>
  );

  // bloki: pojedyncze ćwiczenia albo superserie (kolejne ćwiczenia z tym samym numerem grupy)
  const blocks = [];
  items.forEach((it, i) => {
    const last = blocks[blocks.length - 1];
    if (it.group != null && last && last.group === it.group) last.idx.push(i);
    else blocks.push({ group: it.group ?? null, idx: [i] });
  });

  const menuItem = menu != null ? items[menu] : null;
  const sampleKg = menuItem ? parseNum(menuItem.sets.find((s) => !s.warm && parseNum(s.weight) > 0)?.weight) || 20 : 20;

  return (
    <>
      <div className="clock">
        <span className="mute">{t('Czas treningu')}</span>
        <span className="timer">{mmss(elapsed)}</span>
      </div>

      {items.length === 0 && (
        <div className="card center-text">
          <p className="mute" style={{ margin: 0 }}>
            {t('Dodaj pierwsze ćwiczenie.')}
          </p>
        </div>
      )}

      {blocks.map((b) => {
        if (b.group == null) {
          const i = b.idx[0];
          const it = items[i];
          return (
            <div className="card" key={i}>
              <div className="ex-head">
                <h3>
                  {exName(it.exercise)} {ratioBadge(it)}
                </h3>
                <div className="row" style={{ gap: 14 }}>
                  {dotsBtn(i)}
                  <button className="x" onClick={() => removeExercise(i)} aria-label={t('Usuń ćwiczenie')}>
                    ×
                  </button>
                </div>
              </div>
              {setHead(ratioOf(it))}
              {it.sets.map((_, j) => setRow(i, j))}
              <button className="btn small" onClick={() => addSet(i)} style={{ marginTop: 4 }}>
                {t('+ Dodaj serię')}
              </button>
            </div>
          );
        }

        const rounds = Math.max(...b.idx.map((i) => items[i].sets.length));
        const anyPulley = b.idx.some((i) => ratioOf(items[i]) > 1);
        return (
          <div className="card super" key={`g${b.group}-${b.idx[0]}`}>
            <div className="ex-head" style={{ marginBottom: 4 }}>
              <h3>{t('Superseria')}</h3>
              <span className="mute small">{b.idx.map((_, k) => LETTERS[k]).join(' → ')}</span>
            </div>
            {setHead(anyPulley ? 2 : 1)}
            {Array.from({ length: rounds }).map((_, r) => (
              <div className="round" key={r}>
                <div className="round-title">{t('Runda {n}', { n: r + 1 })}</div>
                {b.idx.map((i, k) =>
                  items[i].sets[r] ? (
                    <div key={i}>
                      <div className="ss-name">
                        <span className="ss-letter">{LETTERS[k]}</span>
                        <span className="ss-text">{exName(items[i].exercise)}</span>
                        {ratioBadge(items[i])}
                        {r === 0 && dotsBtn(i)}
                      </div>
                      {setRow(i, r)}
                    </div>
                  ) : null
                )}
              </div>
            ))}
            <button className="btn small" onClick={() => addRound(b.idx)} style={{ marginTop: 4 }}>
              {t('+ Dodaj rundę')}
            </button>
          </div>
        );
      })}

      <div className="row" style={{ marginBottom: 10 }}>
        <button className="btn block" onClick={() => setPicking('single')}>
          {t('+ Dodaj ćwiczenie')}
        </button>
        <button
          className="btn block"
          onClick={() => {
            setSuperSel([]);
            setSuperStep(1);
            setPicking('super');
          }}
        >
          {t('+ Superseria')}
        </button>
      </div>

      {err && <p className="err">{err}</p>}

      <button className="btn primary block" onClick={finish} disabled={saving || items.length === 0}>
        {saving ? t('Zapisuję…') : t('Zakończ trening')}
      </button>
      <button className="btn danger block" onClick={cancel} style={{ marginTop: 8 }}>
        {t('Porzuć trening')}
      </button>

      {rest && (
        <div className={`rest ${restLeft <= 0 ? 'over' : ''}`}>
          <div className="row between">
            <div>
              <div className="mute small">{restLeft <= 0 ? t('Przerwa minęła') : t('Przerwa')}</div>
              <div className="time">{restLeft <= 0 ? t('Kolejna seria') : mmss(restLeft)}</div>
            </div>
            <div className="row">
              {restLeft > 0 && (
                <>
                  <button className="btn small" onClick={() => setRest({ ...rest, end: rest.end - 15000 })}>
                    −15 s
                  </button>
                  <button className="btn small" onClick={() => setRest({ ...rest, end: rest.end + 15000 })}>
                    +15 s
                  </button>
                </>
              )}
              <button className="btn small primary" onClick={() => setRest(null)}>
                {restLeft > 0 ? t('Pomiń') : 'OK'}
              </button>
            </div>
          </div>
          <div className="bar">
            <i style={{ width: `${Math.max(0, Math.min(100, (restLeft / rest.len) * 100))}%` }} />
          </div>
        </div>
      )}

      {picking === 'single' && (
        <div className="modal">
          <div className="modal-head">
            <span>{t('Wybierz ćwiczenie')}</span>
            <button className="btn small" onClick={() => setPicking(null)}>
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises me={me} pick onPick={(ex) => addMany([ex], false)} />
          </div>
        </div>
      )}

      {picking === 'super' && (
        <div className="modal">
          <div className="modal-head">
            <span>{superStep === 1 ? t('Superseria: wybierz ćwiczenia') : t('Kolejność w superserii')}</span>
            <button className="btn small" onClick={() => setPicking(null)}>
              {t('Zamknij')}
            </button>
          </div>

          {superStep === 1 ? (
            <>
              <div className="modal-body">
                <p className="mute small" style={{ marginTop: 0 }}>
                  {t('Zaznacz dwa lub więcej ćwiczeń. Kolejność ustawisz w następnym kroku.')}
                </p>
                <Exercises me={me} pick onPick={toggleSuper} selectedIds={superSel.map((e) => e.id)} />
              </div>
              <div className="modal-foot">
                <button className="btn primary block" disabled={superSel.length < 2} onClick={() => setSuperStep(2)}>
                  {superSel.length < 2
                    ? t('Wybierz co najmniej 2')
                    : t('Dalej ({n} {w})', { n: superSel.length, w: tp(superSel.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń') })}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="modal-body">
                <p className="mute small" style={{ marginTop: 0 }}>
                  {t('Tak będziesz wykonywać ćwiczenia w każdej rundzie. Strzałkami zmienisz kolejność.')}
                </p>
                {superSel.map((ex, k) => (
                  <div className="list-item" key={ex.id}>
                    <span className="row">
                      <span className="ss-letter">{LETTERS[k]}</span>
                      <span>{exName(ex)}</span>
                    </span>
                    <span className="row" style={{ gap: 6 }}>
                      <button
                        className="btn small"
                        disabled={k === 0}
                        onClick={() => moveSuperSel(k, -1)}
                        aria-label={t('Przesuń wyżej')}
                      >
                        ▲
                      </button>
                      <button
                        className="btn small"
                        disabled={k === superSel.length - 1}
                        onClick={() => moveSuperSel(k, 1)}
                        aria-label={t('Przesuń niżej')}
                      >
                        ▼
                      </button>
                    </span>
                  </div>
                ))}
              </div>
              <div className="modal-foot row">
                <button className="btn" onClick={() => setSuperStep(1)}>
                  {t('Wstecz')}
                </button>
                <button className="btn primary block" onClick={() => addMany(superSel, true)}>
                  {t('Dodaj superserię')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {menuItem && (
        <div className="sheet-back" onClick={() => setMenu(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={exName(menuItem.exercise)}>
            <div className="row between" style={{ marginBottom: 8 }}>
              <h3>{exName(menuItem.exercise)}</h3>
              <button className="btn small" onClick={() => setMenu(null)}>
                {t('Gotowe')}
              </button>
            </div>

            <div className="sheet-title">{t('Układ bloczków')}</div>
            <div className="chips" style={{ margin: '0 0 8px' }}>
              {RATIOS.map((n) => (
                <button
                  key={n}
                  className={`chip ${ratioOf(menuItem) === n ? 'on' : ''}`}
                  onClick={() => patch(menu, (it) => ({ ...it, ratio: n }))}
                >
                  {n}:1
                </button>
              ))}
            </div>
            <p className="mute small" style={{ margin: '0 0 8px' }}>
              {t('Domyślnie 1:1 (jedna linka). Dotyczy tylko wyciągów i maszyn z bloczkami. W polu kg wpisuj ciężar ze stosu.')}
            </p>

            <table className="pulley">
              <thead>
                <tr>
                  <th>{t('Układ')}</th>
                  <th>{t('Ciężar na stosie')}</th>
                  <th>{t('Siła na uchwycie')}</th>
                </tr>
              </thead>
              <tbody>
                {RATIOS.map((n) => (
                  <tr key={n} className={ratioOf(menuItem) === n ? 'on' : ''}>
                    <td>{n}:1</td>
                    <td>{fmt(sampleKg, 2)} kg</td>
                    <td>{fmt(sampleKg / n, 2)} kgf</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mute small" style={{ margin: '8px 0 14px' }}>
              {t('To wartości idealne, bez strat mechanicznych. Aplikacja nie przelicza ciężaru między różnymi maszynami ani między wyciągiem a wolnym ciężarem, zmienia tylko to, co sam wybierzesz tutaj.')}
            </p>

            {menuItem.group != null && (
              <div className="row" style={{ marginBottom: 8 }}>
                <button className="btn block" disabled={items[menu - 1]?.group !== menuItem.group} onClick={() => move(menu, -1)}>
                  {t('Wykonaj wcześniej')}
                </button>
                <button className="btn block" disabled={items[menu + 1]?.group !== menuItem.group} onClick={() => move(menu, 1)}>
                  {t('Wykonaj później')}
                </button>
              </div>
            )}
            {menuItem.group != null && (
              <button className="btn block" style={{ marginBottom: 8 }} onClick={() => ungroup(menu)}>
                {t('Wyjmij z superserii')}
              </button>
            )}
            <button
              className="btn danger block"
              onClick={() => {
                removeExercise(menu);
                setMenu(null);
              }}
            >
              {t('Usuń ćwiczenie')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
