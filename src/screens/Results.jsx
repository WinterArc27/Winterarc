import { useEffect, useMemo, useState } from 'react';
import { fetchAll, fetchWeights, sessions } from '../data';
import { MUSCLES, MAIN_LIFTS, LIFT_SHORT, fmt, fmtDate, rpeLabel, setText, sexFactor, e1rm, parseNum , setLoad, getLocale } from '../lib';
import { supabase } from '../supabase';
import BodyMap, { RANGES, sinceMonths, weightAt, ExerciseByName } from '../BodyMap';
import Avatar from '../Avatar';
import Select from '../Select';
import { confirmDialog } from '../Confirm';
import Info from '../Info';
import Chart from '../Chart';
import { Calendar, YearsGrid } from '../SocialUI';
import Spark from '../Spark';
import CardioProgress from '../CardioProgress';
import ProgressPhotos, { addProgressPhoto } from '../ProgressPhotos';
import { useI18n } from '../i18n';
import { LEVELS, groupLevels, rankScore, levelOfScore, RANK_MIN } from '../levels';
import ExThumb from '../ExThumb.jsx';
import TrainingSplit from '../TrainingSplit.jsx';
import WeeklyVolume from '../WeeklyVolume.jsx';
import Goals from '../Goals.jsx';
import Trophies from '../Trophies.jsx';
import { shakeLast } from '../shake';
import Chevron from '../Chevron';
import Skeleton from '../Skeleton';
import Empty from '../Empty';
import { crewData, fetchCrews, onCrewsChange, selectCrew, selectedCrew } from '../crews';

// ostatnio wczytane wpisy wagi: powrót do Wyników pokazuje wynik od razu (i tak odświeżamy w tle)
let weightsMemo = null;

export default function Results({ me, onProfileSaved, reopen = null, onReopened }) {
  const { t } = useI18n();
  const [all, setData] = useState(null);
  const [view, setView] = useState('progres');
  // ranking i rekordy ekipy: wybrana ekipa (ta sama co w zakładce Ekipa)
  const [crews, setCrews] = useState(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    const load = () => fetchCrews().then((c) => (setCrews(c), setTick((n) => n + 1)));
    load();
    return onCrewsChange(load);
  }, []);

  useEffect(() => {
    fetchAll().then(setData);
    fetchWeights(); // równolegle, żeby sylwetka nie czekała po wczytaniu reszty
  }, []);

  const crew = crews ? selectedCrew(crews) : null;
  const data = useMemo(() => (all && crews ? crewData(all, crew) : null), [all, crews, crew?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const sess = useMemo(() => (data ? sessions(data.workouts) : []), [data]);

  if (!data) return <Skeleton />;
  if (data.error) return <p className="err">{t('Błąd:')} {data.error.message}</p>;

  const names = Object.fromEntries(data.profiles.map((p) => [p.id, p.name]));

  return (
    <>
      <div className="tabs">
        {[
          ['progres', 'Progres'],
          ['ranking', 'Ranking'],
          ['rekordy', 'Rekordy'],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${view === k ? 'on' : ''}`} onClick={() => setView(k)}>
            {t(label)}
          </button>
        ))}
      </div>

      {crews?.length > 1 && view !== 'progres' && (
        <div className="tabs scroll crew-switch" style={{ marginTop: 'calc(-1 * var(--sp-3))' }}>
          {crews.map((c) => (
            <button key={c.id} className={`chip ${c.id === crew?.id ? 'on' : ''}`} onClick={() => selectCrew(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="tab-in" key={view}>
      {view === 'rekordy' && <Records sess={sess} names={names} me={me} />}
      {view === 'ranking' && <Ranking sess={sess} workouts={data.workouts} profiles={data.profiles} me={me} />}
      {view === 'progres' && <Progress workouts={data.workouts} profiles={data.profiles} me={me} onProfileSaved={onProfileSaved} reopen={reopen} onReopened={onReopened} />}
      </div>
    </>
  );
}

// ---------- Rekordy ekipy po partiach mięśni ----------
function Records({ sess, names, me }) {
  const { t, group, exName } = useI18n();
  const byEx = {};
  for (const s of sess) {
    if (!s.name) continue;
    const o = (byEx[s.name] ||= { name: s.name, name_en: s.name_en, group: s.group, equipment: s.equipment, top: null, mine: null });
    if (!o.top || s.best.e1rm > o.top.best.e1rm) o.top = s;
    if (s.user_id === me.id && (!o.mine || s.best.e1rm > o.mine.best.e1rm)) o.mine = s;
  }

  const sections = MUSCLES.map((g) => {
    const rows = Object.values(byEx)
      .filter((o) => o.group === g)
      .sort((a, b) => exName(a).localeCompare(exName(b), getLocale()));
    if (!rows.length) return null;
    return (
      <section key={g}>
        <div className="section-title">{group(g)}</div>
        {rows.map((o) => (
          <div className="list-item rec-row" key={o.name}>
            <ExThumb ex={o} size={36} />
            <div className="rec-main">
              <b>{exName(o)}</b>
              <div className="mute small">{o.top.user_id === me.id ? t('Ty') : names[o.top.user_id] || '?'}</div>
              {o.mine && o.mine.user_id !== o.top.user_id && (
                <div className="mute small">
                  {t('Twój:')} {setText(o.mine.best.w, o.mine.best.r, o, t)}{rpeLabel(o.mine.best.rpe, me.effortMode)}
                </div>
              )}
            </div>
            <div className="rec-val">
              <b>{setText(o.top.best.w, o.top.best.r, o, t)}</b>
              <div className="mute small">{rpeLabel(o.top.best.rpe, me.effortMode).replace(/^[\s·]+/, '')}</div>
            </div>
          </div>
        ))}
      </section>
    );
  });

  if (sections.every((x) => x === null)) {
    return <Empty icon="chart" text={t('Brak wyników. Zapisz pierwszy trening, a rekordy pojawią się tutaj.')} />;
  }
  return <>{sections}</>;
}

// ---------- Ranking: ogólna siła (domyślnie), trójbój, jeden bój, cardio ----------
// Tryby: trójbój (domyślnie), jeden z trzech bojów, albo ogólna siła = wynik 0–100 z ludzika
// (wszystkie ćwiczenia, te same zasady co ludzik).
function Ranking({ sess, workouts, profiles, me }) {
  const { t } = useI18n();
  const [mode, setMode] = useState('ogolna');
  const [lift, setLift] = useState(MAIN_LIFTS[0]); // ostatnio wybrany bój
  const [period, setPeriod] = useState('month'); // cardio: day / week / month / year
  // false = siła względem masy ciała (domyślnie), true = surowa siła (same kg, bez dzielenia przez masę ciała)
  const [raw, setRaw] = useState(false);
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;

  // szacowany max z mnożnikiem płci (dla kobiet), żeby można było rywalizować razem
  const bests = (uid, before, sex) => {
    const out = {};
    for (const lift of MAIN_LIFTS) {
      let best = 0;
      for (const s of sess) {
        if (s.user_id !== uid || s.name !== lift) continue;
        if (before && new Date(s.date).getTime() >= before) continue;
        best = Math.max(best, s.best.e1rm);
      }
      out[lift] = best * sexFactor(sex, lift);
    }
    return out;
  };

  const general = mode === 'ogolna';
  // okres rankingu cardio: dziś / ten tydzień (od pon.) / ten miesiąc / ten rok; strzałka vs poprzedni taki okres
  const PERIODS = { day: 'Dzień', week: 'Tydzień', month: 'Miesiąc', year: 'Rok' };
  const d0 = new Date();
  const today = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate());
  const [pStart, pPrev] = {
    day: [today.getTime(), today.getTime() - 864e5],
    week: (() => {
      const m = new Date(today.getTime() - ((today.getDay() + 6) % 7) * 864e5).getTime();
      return [m, m - 7 * 864e5];
    })(),
    month: [new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), new Date(d0.getFullYear(), d0.getMonth() - 1, 1).getTime()],
    year: [new Date(d0.getFullYear(), 0, 1).getTime(), new Date(d0.getFullYear() - 1, 0, 1).getTime()],
  }[period];
  const cardio = mode === 'cardio';
  // cardio: minuty z 30 dni vs poprzednie 30 dni
  const cardioMin = (uid, from, to) => {
    let m = 0;
    let n = 0;
    for (const w of workouts) {
      if (w.user_id !== uid) continue;
      const at = new Date(w.started_at).getTime();
      if (at < from || at >= to) continue;
      let any = false;
      for (const we of w.workout_exercises || [])
        for (const st of we.sets || [])
          if (st.duration_sec) {
            m += st.duration_sec / 60;
            any = true;
          }
      if (any) n += 1;
    }
    return { m, n };
  };
  const lifts = MAIN_LIFTS.includes(mode) ? [mode] : MAIN_LIFTS;
  const sumOf = (o) => lifts.reduce((a, l) => a + o[l], 0);

  const all = profiles.map((p) => {
    const bw = Number(p.body_weight_kg) || 0;
    if (cardio) {
      const nowC = cardioMin(p.id, pStart, Infinity);
      const oldC = cardioMin(p.id, pPrev, pStart);
      return { p, bw, now: {}, sessions: nowC.n, sum: nowC.m, ratio: nowC.m, oldRatio: oldC.m, cardioRow: true };
    }
    if (general) {
      // surowa siła: te same normy, ale każdy liczony jak przy masie ciała 80 kg (normy są dla 80 kg)
      const kg = raw ? 80 : bw;
      const sNow = kg ? rankScore(groupLevels(workouts, p.id, kg, p.sex, -Infinity, Infinity, raw)) : null;
      const sOld = kg ? rankScore(groupLevels(workouts, p.id, kg, p.sex, -Infinity, cutoff, raw)) : null;
      return { p, bw, now: {}, sum: sNow ?? 0, ratio: sNow ?? 0, oldRatio: sOld ?? 0, tooLittle: kg && sNow === null };
    }
    const now = bests(p.id, null, p.sex);
    const old = bests(p.id, cutoff, p.sex);
    if (raw) return { p, now, bw, sum: sumOf(now), ratio: sumOf(now), oldRatio: sumOf(old) };
    return { p, now, bw, sum: sumOf(now), ratio: bw ? sumOf(now) / bw : 0, oldRatio: bw ? sumOf(old) / bw : 0 };
  });

  const rows = all.filter((r) => r.ratio > 0).sort((a, b) => b.ratio - a.ratio);
  const noWeight = cardio || raw ? [] : all.filter((r) => (general ? workouts.some((w) => w.user_id === r.p.id) : r.sum > 0) && !r.bw);
  const kgMode = raw && !general && !cardio;
  const shown = (v) => (cardio ? `${Math.round(v)}\u00A0min` : general ? `${Math.round(v)}/100` : kgMode ? `${fmt(v, 0)}\u00A0kg` : `${fmt(v, 2)}×`);
  const deltaTxt = (d) =>
    cardio ? `${Math.round(Math.abs(d))}\u00A0min` : general ? `${Math.round(Math.abs(d))}` : kgMode ? `${fmt(Math.abs(d), 1)}\u00A0kg` : fmt(Math.abs(d), 2);

  return (
    <>
      <div className="rank-top">
      <div className="card rank-modes">
      <div className="chips" style={{ margin: 0 }}>
        <button className={`chip ${general ? 'on' : ''}`} onClick={() => setMode('ogolna')}>
          {t('Ogólna siła')}
        </button>
        <button className={`chip ${mode === 'trojboj' ? 'on' : ''}`} onClick={() => setMode('trojboj')}>
          {t('Trójbój')}
        </button>
        <button className={`chip ${MAIN_LIFTS.includes(mode) ? 'on' : ''}`} onClick={() => setMode(lift)}>
          {t('Bój')}
        </button>
        <button className={`chip ${cardio ? 'on' : ''}`} onClick={() => setMode('cardio')}>
          {t('Cardio')}
        </button>
      </div>
      </div>
      <button
        className={`card rank-toggle ${raw ? 'on' : ''}`}
        disabled={cardio}
        onClick={() => setRaw(!raw)}
        aria-pressed={raw}
        aria-label={t('Przełącz: siła względem wagi / surowa siła')}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />
        </svg>
        <span>{cardio ? '–' : raw ? t('kg') : t('÷ waga')}</span>
      </button>
      </div>
      {MAIN_LIFTS.includes(mode) && (
        <div className="seg" role="tablist" aria-label={t('Bój')}>
          {MAIN_LIFTS.map((l) => (
            <button
              key={l}
              role="tab"
              aria-selected={mode === l}
              className={mode === l ? 'on' : ''}
              onClick={() => {
                setLift(l);
                setMode(l);
              }}
            >
              {t(LIFT_SHORT[l])}
            </button>
          ))}
        </div>
      )}
      {cardio ? (
        <>
          <div className="seg" role="tablist" aria-label={t('Okres')}>
            {Object.entries(PERIODS).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={period === k} className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>
                {t(label)}
              </button>
            ))}
          </div>
          <Info short={t('Minuty cardio w wybranym okresie')} style={{ marginBottom: 'var(--sp-5)' }}>
            {t('Suma minut ze wszystkich serii cardio: dziś, w tym tygodniu (od poniedziałku), w tym miesiącu albo w tym roku. Każdy rodzaj cardio liczy się tak samo. Strzałka porównuje z poprzednim takim okresem.')}
          </Info>
        </>
      ) : raw && general ? (
        <Info short={t('Surowa siła 0–100: same kg, pierwszeństwo wolnych ciężarów')} style={{ marginBottom: 'var(--sp-5)' }}>
          {t('Te same normy co w poziomie zaawansowania, ale każdy jest liczony tak, jakby ważył 80 kg, i w partii liczą się wolne ciężary (wyciągi i maszyny tylko wtedy, gdy w tej partii nie ma żadnych wolnych ciężarów). Wygrywa ten, kto podnosi najwięcej, niezależnie od swojej wagi. Liczy się 6 najlepszych partii, od 4 partii z wynikiem. Wyrównanie płci zostaje. Ikoną obok kategorii wrócisz do siły względem wagi. Strzałka porównuje z wynikiem sprzed 30 dni.')}
        </Info>
      ) : kgMode ? (
        <Info short={lifts.length === 1 ? t('{lift}: szacowany max w kg', { lift: t(LIFT_SHORT[lifts[0]]) }) : t('Trójbój: suma szacowanych maksów w kg')} style={{ marginBottom: 'var(--sp-5)' }}>
          {t('Surowa siła: szacowany max w kilogramach, bez dzielenia przez masę ciała (z zapasem powtórzeń i wyrównaniem płci). Ikoną obok kategorii wrócisz do siły względem wagi. Strzałka porównuje z wynikiem sprzed 30 dni.')}
        </Info>
      ) : general ? (
        <Info short={t('Wynik 0–100 z poziomu zaawansowania')} style={{ marginBottom: 'var(--sp-5)' }}>
          {t('Średni wynik 0–100 z 6 najlepszych partii mięśni (słabsze partie nie obniżają wyniku): w każdej partii najlepsze ćwiczenie porównane z normami siły (Strength Level) względem masy ciała, z wyrównaniem płci. Ranking od 4 partii z wynikiem. Strzałka porównuje z wynikiem sprzed 30 dni.')}
        </Info>
      ) : lifts.length === 1 ? (
        <Info short={t('{lift} ÷ masa ciała', { lift: t(LIFT_SHORT[lifts[0]]) })} style={{ marginBottom: 'var(--sp-5)' }}>
          {t('Szacowany max z tego boju podzielony przez masę ciała, z zapasem powtórzeń (RIR) i wyrównaniem płci jak w trójboju. Strzałka porównuje z wynikiem sprzed 30 dni.')}
        </Info>
      ) : (
      <Info short={t('Trójbój ÷ masa ciała')} style={{ marginBottom: 'var(--sp-5)' }}>
        {t('Suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu, podzielona przez masę ciała. Max uwzględnia zapas powtórzeń (RIR), więc wynik jest taki sam niezależnie od tego, czy wpisujesz RPE, czy RIR. Wyniki kobiet są mnożone (wyciskanie ×1,85, przysiad ×1,5, martwy ×1,48), bo przy tej samej masie ciała trudniej im zbudować siłę. Strzałka porównuje z wynikiem sprzed 30 dni.')}
      </Info>
      )}

      {rows.length === 0 && (
        <p className="mute">
          {cardio ? t('Nikt nie ma jeszcze cardio w tym okresie.') : t('Brak danych. Potrzebna jest waga w profilu i trening z którymś z trzech bojów.')}
        </p>
      )}

      {rows.map((r, i) => {
        const delta = r.ratio - r.oldRatio;
        let trend = null;
        if (r.oldRatio === 0) trend = <span className="mute small">{t('nowy')}</span>;
        else if (Math.abs(delta) < (cardio ? 1 : general ? 0.5 : 0.005)) trend = <span className="mute small">=</span>;
        else if (delta > 0) trend = <span className="up small">▲ {deltaTxt(delta)}</span>;
        else trend = <span className="down small">▼ {deltaTxt(delta)}</span>;

        return (
          <div className={`card ${r.p.id === me.id ? 'hot' : ''} ${i < 3 ? `rank-${i + 1}` : ''}`} key={r.p.id}>
            <div className="row">
              <span className="rank-num">{i + 1}</span>
              <Avatar profile={r.p} size={32} />
              <div style={{ flex: 1 }}>
                <b>{r.p.name}</b>
                <div className="mute small">
                  {r.cardioRow
                    ? t('{n} treningów z cardio', { n: r.sessions })
                    : general
                    ? t(LEVELS[levelOfScore(r.ratio)].name)
                    : lifts.length === 1
                      ? ''
                      : MAIN_LIFTS.map((l) => `${t(LIFT_SHORT[l])} ${r.now[l] ? (kgMode ? fmt(r.now[l], 0) + ' kg' : fmt(r.now[l] / r.bw, 2) + '×') : '–'}`).join(' · ')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="rank-score">{shown(r.ratio)}</div>
                {trend}
              </div>
            </div>
          </div>
        );
      })}

      {general && all.some((r) => r.tooLittle) && (
        <p className="mute small">
          {t('Za mało danych (potrzebne wyniki w {n} partiach): {names}.', { n: RANK_MIN, names: all.filter((r) => r.tooLittle).map((r) => r.p.name).join(', ') })}
        </p>
      )}

      {noWeight.length > 0 && (
        <p className="mute small">
          {t('Bez wagi w profilu (nie ma ich w rankingu): {names}.', { names: noWeight.map((r) => r.p.name).join(', ') })}
        </p>
      )}
    </>
  );
}

// ---------- Progres: ludzik z poziomami, ćwiczenia i masa ciała ----------
function Progress({ workouts, profiles, me, onProfileSaved, reopen = null, onReopened }) {
  const { t } = useI18n();
  const [uid, setUid] = useState(me.id);
  const [tab, setTab] = useState('cwiczenia');
  // własne wpisy wagi (tylko dla mnie); null = jeszcze się wczytują. Wynik liczymy dopiero z nimi,
  // inaczej najpierw pokazywał się wynik z wagą z profilu (np. 80), a po chwili poprawny (79).
  const [weightsRaw, setWeightsRaw] = useState(weightsMemo);
  const weights = weightsRaw || [];
  const person = profiles.find((p) => p.id === uid);
  const isMe = uid === me.id;

  const loadWeights = () =>
    fetchWeights().then((data) => {
      weightsMemo = data;
      setWeightsRaw(weightsMemo);
    });
  useEffect(() => {
    loadWeights();
  }, []);


  return (
    <>
      {/* bez podpisu „Osoba”: imię w polu mówi samo za siebie */}
      <div className="field">
        <Select
          value={uid}
          onChange={(v) => {
            setUid(v);
            setTab('cwiczenia');
          }}
          label={t('Osoba')}
          options={profiles.map((p) => ({ value: p.id, label: `${p.name}${p.id === me.id ? t(' (Ty)') : ''}` }))}
        />
      </div>

      {isMe && !weightsRaw ? (
        <div className="card bm-wait" aria-busy="true" />
      ) : (
        <BodyMap me={me} workouts={workouts} uid={uid} person={person} weights={isMe ? weights : []} isMe={isMe} reopen={isMe ? reopen : null} onReopened={onReopened} />
      )}

      <TrainingSplit workouts={workouts} uid={uid} />

      <WeeklyVolume workouts={workouts} uid={uid} />

      {isMe && <Goals me={me} />}

      {isMe && (
        <div className="tabs" style={{ marginTop: 'var(--sp-2)' }}>
          {[
            ['cwiczenia', 'Ćwiczenia'],
            ['waga', 'Masa ciała'],
          ].map(([k, label]) => (
            <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>
              {t(label)}
            </button>
          ))}
        </div>
      )}

      {tab === 'waga' && isMe ? (
        <WeightLog me={me} person={person} workouts={workouts} weights={weights} reload={loadWeights} onProfileSaved={onProfileSaved} />
      ) : (
        <>
          <ExerciseProgress key={uid} profiles={profiles} workouts={workouts} uid={uid} me={me} person={person} weights={isMe ? weights : []} reopen={isMe && reopen?.src === 'list' ? reopen : null} onReopened={onReopened} />
        </>
      )}
    </>
  );
}

// każdy trening z danym ćwiczeniem: najlepsza seria (szac. max) i notatka
function exerciseRows(workouts, uid) {
  const out = [];
  for (const w of workouts) {
    if (w.user_id !== uid) continue;
    for (const we of w.workout_exercises || []) {
      let best = null;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        const e = e1rm(setLoad(s, we.exercises, w._bw), s.reps, s.rpe);
        if (e > 0 && (!best || e > best.e1rm)) best = { e1rm: e, w: Number(s.weight_kg), r: s.reps, rpe: s.rpe, ratio: Number(we.pulley_ratio) || 1 };
      }
      if (we.exercises?.name && (best || we.note))
        out.push({ name: we.exercises.name, name_en: we.exercises.name_en, date: w.started_at, best, note: we.note, sets: (we.sets || []).filter((s) => !s.is_warmup).length });
    }
  }
  return out;
}

// Plateau (włączane w Profilu): szacowany max nie wzrósł od ok. 6 tygodni.
// W ostatnich 42 dniach co najmniej 4 treningi tego ćwiczenia, a pierwszy z nich min. 28 dni temu;
// żaden późniejszy nie przebił najlepszego wyniku do tego pierwszego włącznie (o więcej niż 0,5%).
const PLATEAU_DAYS = 42;
function plateauOf(rs) {
  const start = Date.now() - PLATEAU_DAYS * 864e5;
  const sorted = [...rs].sort((a, b) => new Date(a.date) - new Date(b.date));
  const inWin = sorted.filter((r) => new Date(r.date).getTime() >= start);
  if (inWin.length < 4 || new Date(inWin[0].date).getTime() > Date.now() - 28 * 864e5) return false;
  const firstT = new Date(inWin[0].date).getTime();
  const prior = Math.max(...sorted.filter((r) => new Date(r.date).getTime() <= firstT).map((r) => r.best.e1rm));
  return !inWin.slice(1).some((r) => r.best.e1rm > prior * 1.005);
}

// Lista ćwiczeń z ostatnich 3 miesięcy, od największego progresu do regresu.
function ExerciseProgress({ profiles, workouts, uid, me, person, weights, reopen = null, onReopened }) {
  const { t, lang, exName, ago } = useI18n();
  const [open, setOpen] = useState(() => reopen?.name || null); // reopen = powrót z edycji treningu
  useEffect(() => {
    if (reopen) onReopened?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [more, setMore] = useState(false); // pokazane wszystkie ćwiczenia, a nie tylko 3 pierwsze
  const [sort, setSort] = useState('progres');
  const [day, setDay] = useState(null); // dzień kliknięty w kalendarzu
  const [years, setYears] = useState(false); // widok lat
  const [tips, setTips] = useState(null); // ćwiczenie z otwartymi propozycjami na plateau
  const showPlateau = me?.plateau !== false && uid === me?.id;
  const rowsAll = useMemo(() => exerciseRows(workouts, uid), [workouts, uid]);

  // ćwiczenia z ostatnich 3 miesięcy: start (pierwszy trening), teraz (ostatni), zmiana i przebieg do mini-wykresu
  const list = useMemo(() => {
    const from = sinceMonths(3);
    const by = {};
    for (const r of rowsAll) {
      if (!r.best || new Date(r.date).getTime() < from) continue;
      (by[r.name] ||= []).push(r);
    }
    return Object.entries(by).map(([name, rs]) => {
      rs.sort((a, b) => new Date(a.date) - new Date(b.date));
      const first = rs[0].best.e1rm;
      const last = rs[rs.length - 1].best.e1rm;
      return {
        name,
        name_en: rs[0].name_en,
        n: rs.length,
        first,
        last,
        pct: rs.length >= 2 ? ((last - first) / first) * 100 : null,
        base: rs[0].best,
        lastDate: rs[rs.length - 1].date,
        ratio: rs[rs.length - 1].best.ratio,
        series: rs.map((r) => r.best.e1rm),
        plateau: plateauOf(rowsAll.filter((r) => r.best && r.name === name)),
      };
    });
  }, [rowsAll]);

  const sorted = useMemo(() => {
    const byName = (a, b) => exName(a).localeCompare(exName(b), lang === 'en' ? 'en' : 'pl');
    const l = [...list];
    if (sort === 'recent') l.sort((a, b) => new Date(b.lastDate) - new Date(a.lastDate) || byName(a, b));
    else if (sort === 'strongest') l.sort((a, b) => b.last - a.last || byName(a, b));
    else if (sort === 'az') l.sort(byName);
    else l.sort((a, b) => (b.pct ?? -1e9) - (a.pct ?? -1e9) || byName(a, b));
    return l;
  }, [list, sort, lang]);

  if (open) {
    // ten sam ekran ćwiczenia co z partii (progi, historia, edycja treningu); bez wyniku 0–100 dawny wykres
    return (
      <ExerciseByName
        me={me}
        workouts={workouts}
        uid={uid}
        person={person}
        weights={weights}
        name={open}
        onClose={() => setOpen(null)}
        backTo={{ src: 'list', name: open }}
        fallback={<ExerciseDetail name={open} rowsAll={rowsAll} me={me} person={person} weights={weights} onBack={() => setOpen(null)} />}
      />
    );
  }

  return (
    <>
      <div className="section-title">{t('Progres ćwiczeń · 3 mies.')}</div>
      <Info short={t('Zmiana maksa w 3 mies.')} style={{ marginBottom: 'var(--sp-5)' }}>
        {t('Zmiana szacowanego maksa od pierwszego do ostatniego treningu z ostatnich 3 miesięcy. Kliknij ćwiczenie, żeby zobaczyć wykres.')}
      </Info>
      <div className="tabs">
        {[
          ['progres', 'Progres'],
          ['recent', 'Ostatnie'],
          ['strongest', 'Najsilniejsze'],
          ['az', 'A–Z'],
        ].map(([id, label]) => (
          <button key={id} className={`chip ${sort === id ? 'on' : ''}`} onClick={() => setSort(id)}>
            {t(label)}
          </button>
        ))}
      </div>
      {list.length === 0 && <Empty icon="chart" text={t('Brak treningów z ciężarem w ostatnich 3 miesiącach.')} />}
      {(more ? sorted : sorted.slice(0, 3)).map((x) => {
        const dir = x.pct === null ? '' : x.pct > 0.05 ? 'up' : x.pct < -0.05 ? 'down' : '';
        return (
          <button className="list-item prog-row" key={x.name} onClick={() => setOpen(x.name)}>
            <ExThumb ex={x} size={40} />
            <span className="prog-main">
              <b>
                {exName(x)}
                {x.ratio > 1 && <span className="ratio-badge">{x.ratio}:1</span>}
                {showPlateau && x.plateau && (
                  <span
                    className="plateau-tag"
                    role="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTips(x);
                    }}
                  >
                    {t('stoi w miejscu od 6 tyg.')}
                  </span>
                )}
              </b>
              <span className="mute small">
                {t('Start: {v}', { v: `${fmt(x.base.w)}\u00A0kg\u00A0×\u00A0${x.base.r}` })} · {ago(x.lastDate) || fmtDate(x.lastDate)}
              </span>
            </span>
            <span className="prog-side">
              <span className="prog-val">
                <b>{fmt(x.last, 1)}{'\u00A0'}<small>kg</small></b>
                <span className="mute prog-cap">{t('szac. max')}</span>
              </span>
              <span className="prog-spark">
                {x.pct === null ? (
                  <span className="mute small">{t('nowe')}</span>
                ) : (
                  <span className={`small ${dir || 'mute'}`}>
                    {dir === 'down' ? '▼' : dir === 'up' ? '▲' : '→'} {fmt(Math.abs(x.last - x.first), 1)}&nbsp;kg
                  </span>
                )}
                <Spark values={x.series} className={dir} />
              </span>
            </span>
          </button>
        );
      })}
      {list.length > 3 && (
        <button className="btn small block" onClick={() => setMore(!more)} style={{ marginTop: 'var(--sp-2)' }}>
          {more ? t('Pokaż mniej') : `${t('Pokaż więcej')} (${list.length - 3})`}
        </button>
      )}

      {tips && (
        <div className="dialog-back" onClick={() => setTips(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Plateau')}>
            <div className="row between" style={{ marginBottom: 'var(--sp-4)' }}>
              <b>{exName(tips)}</b>
              <button className="btn small" onClick={() => setTips(null)}>
                {t('Gotowe')}
              </button>
            </div>
            <p className="mute small" style={{ marginTop: 0 }}>
              {t('Szacowany max nie wzrósł od ok. 6 tygodni. Co możesz spróbować:')}
            </p>
            <ul className="small" style={{ paddingLeft: 'var(--sp-8)', margin: 0, lineHeight: 1.5 }}>
              <li>{t('Zmień zakres powtórzeń, np. z 8–10 na 4–6 albo odwrotnie, na 3–4 tygodnie.')}</li>
              <li>{t('Zrób lżejszy tydzień (deload): ok. 60% ciężaru albo połowa serii, potem wróć.')}</li>
              <li>{t('Zmień wariant ćwiczenia, np. hantle zamiast sztangi, inny kąt albo chwyt.')}</li>
              <li>{t('Sprawdź sen, jedzenie i przerwy między treningami tej partii.')}</li>
            </ul>
          </div>
        </div>
      )}

      <Trophies workouts={workouts} profiles={profiles} uid={uid} me={me} person={person} />

      <CardioProgress workouts={workouts} uid={uid} goal={uid === me?.id ? me.cardioGoal : null} />

      <div className="section-title">{t('Kalendarz treningów')}</div>
      <Calendar
        workouts={workouts}
        profiles={person ? [person] : []}
        me={me}
        onlyUser={uid}
        compact
        onYears={() => setYears(true)}
        onDay={(d, l) => setDay(day && day.d.getTime() === d.getTime() ? null : { d, l })}
      />
      {years && <YearsGrid workouts={workouts} onlyUser={uid} onClose={() => setYears(false)} />}
      {day && (
        <div className="card">
          <b className="cap-first">{day.d.toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</b>
          {day.l.map((w) => (
            <div key={w.id} className="mute small" style={{ marginTop: 'var(--sp-2)' }}>
              {w.name || [...new Set((w.workout_exercises || []).map((e) => e.exercises?.muscle_group).filter(Boolean))].join(', ') || t('Trening')}
              {w.duration_min ? ` · ${w.duration_min} ${t('min')}` : ''}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function ExerciseDetail({ name, rowsAll, me, person, weights, onBack }) {
  const { t, tp, exName } = useI18n();
  const [range, setRange] = useState(3);
  const [mode, setMode] = useState('kg'); // 'kg' sucha siła, 'bw' względem masy ciała
  const from = sinceMonths(range);
  const rows = rowsAll.filter((r) => r.name === name && new Date(r.date).getTime() >= from);
  const canBw = mode === 'bw';
  const val = (r) => {
    if (!r.best) return null;
    if (!canBw) return r.best.e1rm;
    const bw = weightAt(weights, new Date(r.date).getTime(), person?.body_weight_kg);
    return bw ? r.best.e1rm / bw : null;
  };
  const pts = rows.filter((r) => val(r) !== null).map((r) => ({ x: new Date(r.date).getTime(), y: val(r) }));
  const first = pts[0]?.y;
  const last = pts[pts.length - 1]?.y;
  const noBw = canBw && !person?.body_weight_kg && !weights.some((x) => x.weight_kg);

  return (
    <>
      <div className="row between" style={{ margin: 'var(--sp-7) 0 var(--sp-4)' }}>
        <b style={{ fontSize: 'var(--fs-lg)' }}>{exName(rowsAll.find((r) => r.name === name) || { name })}</b>
        <button className="btn small" onClick={onBack}>
          <Chevron dir="left" /> {t('Lista')}
        </button>
      </div>

      <div className="tabs">
        {RANGES.map(([m, label]) => (
          <button key={m} className={`chip ${range === m ? 'on' : ''}`} onClick={() => setRange(m)}>
            {t(label)}
          </button>
        ))}
      </div>
      <div className="tabs">
        <button className={`chip ${mode === 'kg' ? 'on' : ''}`} onClick={() => setMode('kg')}>
          {t('Sucha siła (kg)')}
        </button>
        <button className={`chip ${mode === 'bw' ? 'on' : ''}`} onClick={() => setMode('bw')}>
          {t('Względem masy ciała')}
        </button>
      </div>

      <div className="card">
        <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
          <span className="mute small">{canBw ? t('Szacowany max ÷ masa ciała') : t('Szacowany max na jedno powtórzenie')}</span>
          {pts.length >= 2 && (
            <span className={`small ${last >= first ? 'up' : 'down'}`}>
              {last >= first ? '▲' : '▼'} {fmt(Math.abs(last - first), canBw ? 2 : 1)}
              {canBw ? '×' : ' kg'} ({last >= first ? '+' : '−'}
              {fmt(Math.abs(((last - first) / first) * 100), 1)}%)
            </span>
          )}
        </div>
        {noBw ? <p className="mute">{t('Brak masy ciała. Wpisz ją w zakładce Masa ciała albo w Profilu.')}</p> : <Chart pts={pts} unit={canBw ? t('× masy') : 'kg'} />}
      </div>

      <div className="section-title">{t('Dni z tym ćwiczeniem')}</div>
      {rows.length === 0 && <p className="mute">{t('Brak wpisów w tym okresie.')}</p>}
      {[...rows].reverse().map((r, i) => (
        <div className="card day-entry" key={i}>
          <div className="row between">
            <b>{fmtDate(r.date)}</b>
            <span className="small">
              {r.best ? (
                <>
                  {setText(r.best.w, r.best.r, { equipment: canBw ? 'masa ciała' : '' }, t)}
                  <span className="mute">{rpeLabel(r.best.rpe, me.effortMode)}</span>
                </>
              ) : (
                <span className="mute">{t('bez ciężaru')}</span>
              )}
            </span>
          </div>
          <div className="mute small">
            {r.sets} {tp(r.sets, 'seria', 'serie', 'serii')}
            {r.best ? ` · ${t('szac. max {v} kg', { v: fmt(r.best.e1rm, 1) })}` : ''}
          </div>
          {r.note && <p className="note-view">{r.note}</p>}
        </div>
      ))}
    </>
  );
}

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function WeightLog({ me, person, workouts, weights, reload, onProfileSaved }) {
  const { t } = useI18n();
  const [day, setDay] = useState(todayStr());
  const [kg, setKg] = useState('');
  const [note, setNote] = useState('');
  const [range, setRange] = useState(3);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null); // zdjęcie sylwetki zapisywane razem z wpisem
  const [refresh, setRefresh] = useState(0);
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  // po wyborze dnia, który już ma wpis, wczytaj go do edycji
  useEffect(() => {
    const x = weights.find((w) => w.day === day);
    setKg(x?.weight_kg ? String(x.weight_kg).replace('.', ',') : '');
    setNote(x?.note || '');
  }, [day, weights]);

  async function save(e) {
    e.preventDefault();
    const v = parseNum(kg);
    if (!v && !note.trim() && !photo) {
      shakeLast();
      return setMsg(t('Wpisz wagę albo notatkę.'));
    }
    if (v && (v <= 20 || v >= 400)) {
      shakeLast();
      return setMsg(t('Podaj wagę w kilogramach, np. 82,5.'));
    }
    setBusy(true);
    setMsg('');
    if (v || note.trim()) {
      const { error } = await supabase
        .from('body_weights')
        .upsert({ user_id: me.id, day, weight_kg: v || null, note: note.trim() || null }, { onConflict: 'user_id,day' });
      if (error) {
        setBusy(false);
        return setMsg(t('Błąd:') + ' ' + error.message);
      }
    }
    if (photo) {
      try {
        await addProgressPhoto(me.id, day, note.trim(), photo);
        setPhoto(null);
        setRefresh((r) => r + 1);
      } catch (er) {
        setBusy(false);
        return setMsg(t('Błąd:') + ' ' + (er.message || er));
      }
    }
    // najnowsza waga trafia do profilu (ranking siły)
    const latest = [...weights.filter((w) => w.day !== day && w.weight_kg), ...(v ? [{ day, weight_kg: v }] : [])].sort((a, b) =>
      a.day.localeCompare(b.day)
    ).pop();
    if (latest) {
      await supabase.from('profiles').update({ body_weight_kg: latest.weight_kg }).eq('id', me.id);
      onProfileSaved && onProfileSaved();
    }
    await reload();
    setBusy(false);
    setMsg(t('Zapisano.'));
  }

  async function remove(x) {
    if (!(await confirmDialog(t('Usunąć wpis z {day}?', { day: x.day }), { ok: t('Usuń'), danger: true }))) return;
    const { error } = await supabase.from('body_weights').delete().eq('id', x.id);
    if (error) return setMsg(t('Błąd:') + ' ' + error.message);
    reload();
  }

  const from = sinceMonths(range);
  const inRange = weights.filter((w) => new Date(w.day).getTime() >= from);
  // zmiana względem poprzedniego (wcześniejszego) wpisu z wagą, także sprzed wybranego okresu
  const deltaOf = {};
  {
    let prev = null;
    for (const w of [...weights].sort((a, b) => String(a.day).localeCompare(String(b.day)))) {
      if (!w.weight_kg) continue;
      if (prev !== null) deltaOf[w.id] = Number(w.weight_kg) - prev;
      prev = Number(w.weight_kg);
    }
  }
  const pts = inRange.filter((w) => w.weight_kg).map((w) => ({ x: new Date(w.day).getTime(), y: Number(w.weight_kg) }));
  const first = pts[0]?.y;
  const last = pts[pts.length - 1]?.y;
  // tempo zmian: nachylenie prostej dopasowanej do wpisów (najmniejsze kwadraty), w kg na tydzień
  let perWeek = null;
  // tempo dopiero przy wpisach z co najmniej 2 tygodni (z dwóch dni obok siebie wychodzą bzdury typu +7 kg/tydz.)
  if (pts.length >= 2 && pts[pts.length - 1].x - pts[0].x >= 14 * 864e5) {
    const xs = pts.map((p) => p.x / (7 * 864e5));
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (sxx > 0) perWeek = xs.reduce((a, x, i) => a + (x - mx) * (pts[i].y - my), 0) / sxx;
  }
  const monthsLabel = (m) => (m === 1 ? t('miesiąc') : t('{m} mies.', { m }));

  return (
    <>
      <form className="card" onSubmit={save}>
        <div className="weight-form">
          <label className="field">
            {t('Dzień')}
            <input type="date" value={day} max={todayStr()} onChange={(e) => setDay(e.target.value)} />
          </label>
          <label className="field">
            {t('Waga (kg)')}
            <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder={t('np. 82,5')} />
          </label>
        </div>
        <label className="field">
          {t('Notatka z dnia')}
          <span className="note-cam-wrap">
            <textarea className="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('np. po wolnym, słabo spałem')} maxLength={500} />
            <label className={`note-cam ${photo ? 'on' : ''}`} aria-label={t('Dodaj zdjęcie sylwetki')}>
              {photo ? (
                <img src={photoUrl} alt="" />
              ) : (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              )}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  setPhoto(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
            </label>
          </span>
        </label>
        {photo && (
          <p className="mute small" style={{ margin: 'calc(-1 * var(--sp-2)) 0 var(--sp-4)' }}>
            {t('Zdjęcie zapisze się razem z wpisem.')}{' '}
            <button type="button" className="link" onClick={() => setPhoto(null)}>
              {t('Usuń')}
            </button>
          </p>
        )}
        {msg && <p className={msg.startsWith(t('Błąd:')) || msg === t('Wpisz wagę albo notatkę.') || msg === t('Podaj wagę w kilogramach, np. 82,5.') ? 'err' : 'mute'}>{msg}</p>}
        <button className="btn primary block" disabled={busy}>
          {busy ? t('Zapisuję…') : t('Zapisz')}
        </button>
        <p className="mute small" style={{ margin: 'var(--sp-4) 0 0' }}>
          {t('Waga jest widoczna tylko dla ciebie. Najnowszy wpis służy do wyliczania poziomu i rankingu.')}
        </p>
      </form>

      <div className="card">
        <label className="field" style={{ marginBottom: 'var(--sp-3)' }}>
          {t('Okres:')} <b style={{ color: 'var(--text)' }}>{range === 1 ? t('ostatni miesiąc') : t('ostatnie {m}', { m: monthsLabel(range) })}</b>
          <input
            type="range"
            className="slider"
            min={1}
            max={12}
            step={1}
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            aria-label={t('Okres w miesiącach')}
          />
          <span className="slider-ends">
            <span>{t('1 mies.')}</span>
            <span>{t('12 mies.')}</span>
          </span>
        </label>

        <div className="tempo">
          <div>
            <div className="mute small">{t('Tempo zmian')}</div>
            <div className={`stat ${perWeek === null ? '' : Math.abs(perWeek) < 0.05 ? '' : perWeek > 0 ? 'up' : 'down'}`}>
              {perWeek === null ? '–' : `${perWeek > 0 ? '+' : perWeek < 0 ? '−' : ''}${fmt(Math.abs(perWeek), 2)}`}
              <span className="small mute"> {t('kg/tydz.')}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="mute small">{t('Zmiana w okresie')}</div>
            <div className="stat">
              {pts.length >= 2 ? `${last >= first ? '+' : '−'}${fmt(Math.abs(last - first), 1)}` : '–'}
              <span className="small mute"> kg</span>
            </div>
          </div>
        </div>
        {perWeek !== null && (
          <p className="mute small" style={{ margin: 'var(--sp-2) 0 var(--sp-4)' }}>
            {Math.abs(perWeek) < 0.05
              ? t('Waga stabilna.')
              : t(perWeek > 0 ? 'Przybierasz średnio {v} kg na tydzień (liczone z linii trendu wszystkich wpisów w okresie).' : 'Chudniesz średnio {v} kg na tydzień (liczone z linii trendu wszystkich wpisów w okresie).', { v: fmt(Math.abs(perWeek), 2) })}
          </p>
        )}
        <Chart pts={pts} unit="kg" />
      </div>

      <div className="section-title">{t('Wpisy')}</div>
      {inRange.length === 0 && <p className="mute">{t('Brak wpisów w tym okresie.')}</p>}
      {[...inRange].reverse().map((x) => (
        <div className="card day-entry" key={x.id}>
          <div className="row between">
            <button className="linklike" onClick={() => setDay(x.day)}>
              <b>{fmtDate(x.day)}</b>
            </button>
            <span className="row">
              <span className="w-entry">
                <span className="stat small-stat">{x.weight_kg ? `${fmt(x.weight_kg, 1)}\u00A0kg` : '–'}</span>
                {deltaOf[x.id] !== undefined && (
                  <span className="w-delta">
                    {Math.abs(deltaOf[x.id]) < 0.05 ? '±0' : `${deltaOf[x.id] > 0 ? '+' : '−'}${fmt(Math.abs(deltaOf[x.id]), 1)}`}&nbsp;kg
                  </span>
                )}
              </span>
              <button className="x" onClick={() => remove(x)} aria-label={t('Usuń wpis')}>
                ×
              </button>
            </span>
          </div>
          {x.note && <p className="note-view">{x.note}</p>}
        </div>
      ))}
      <ProgressPhotos me={me} person={person} workouts={workouts} weights={weights} refresh={refresh} />
    </>
  );
}
