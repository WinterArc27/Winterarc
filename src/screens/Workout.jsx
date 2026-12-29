import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../supabase';
import Exercises from './Exercises';
import { ShareBox } from '../SocialUI';
import Select from '../Select';
import Info from '../Info';
import { confirmDialog, askSwap } from '../Confirm';
import { saveSharing, uploadPhoto } from '../socialData';
import { fitJpeg } from '../Avatar';
import { hintOf, strongFirst } from '../prefill';
import { fmt, parseNum, isCardio, cardioRow, fmtDateLong, RPE_VALUES, RATIOS, hasPulley, effortText, effortName, isBodyweight, defaultRatio, e1rm, effKg } from '../lib';
import { useI18n, exLabel } from '../i18n';
import ExThumb from '../ExThumb.jsx';
import BusyMachine from '../BusyMachine.jsx';
import DumbbellHint from '../DumbbellHint';
import { autoGrow } from '../autoGrow';
import { shake, shakeLast } from '../shake';

const pad = (n) => String(n).padStart(2, '0');
const mmss = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const REST_SECONDS = 90;

// w szkicu trzymamy RPE (także gdy ktoś wybiera RIR); puste = brak
// ręczne wpisanie: liczba w skali użytkownika → RPE (zaokrąglone do 0,5, w zakresie 6-10)
const parseEffort = (text, mode) => {
  const t = String(text ?? '').trim().replace(',', '.');
  if (!t) return '';
  const n = Number(t);
  if (!Number.isFinite(n)) return '';
  const rpe = mode === 'rir' ? 10 - n : n;
  return String(Math.min(10, Math.max(6, Math.round(rpe * 2) / 2)));
};

const rpeValue = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return String(v ?? '').trim() && n >= 6 && n <= 10 ? n : null;
};

// unilateralnie: ustawienie z tego treningu, a jak go nie ma, domyślne ćwiczenia
const isUni = (it) => Boolean(it.unilateral ?? it.exercise?.unilateral ?? false);
// ćwiczenie ze wszystkimi seriami odhaczonymi jest zwinięte, dopóki ktoś go nie rozwinie
const allDone = (it) => it.sets.length > 0 && it.sets.every((s) => s.done);
const isCollapsed = (it) => allDone(it) && !it.open;

// Superserie: ćwiczenia z tym samym numerem `group` są połączone i idą jedno po drugim.
// Po każdej zmianie kolejności członkowie grupy lądują obok siebie (w miejscu pierwszego z nich).
const gatherGroups = (arr) => {
  const out = [];
  const done = new Set();
  for (const it of arr) {
    if (it.group == null) out.push(it);
    else if (!done.has(it.group)) {
      done.add(it.group);
      out.push(...arr.filter((x) => x.group === it.group));
    }
  }
  return out;
};
// grupa z jednym ćwiczeniem to już nie superseria
const cleanGroups = (arr) => {
  const cnt = {};
  for (const it of arr) if (it.group != null) cnt[it.group] = (cnt[it.group] || 0) + 1;
  return arr.map((it) => (it.group != null && cnt[it.group] < 2 ? { ...it, group: null } : it));
};
// numery superserii przy zapisie: 1, 2, 3… (null dla ćwiczeń bez superserii)
const superNumbers = (list) => {
  const cnt = {};
  for (const it of list) if (it.group != null) cnt[it.group] = (cnt[it.group] || 0) + 1;
  const map = {};
  let n = 0;
  return list.map((it) => (it.group != null && cnt[it.group] > 1 ? (map[it.group] ??= ++n) : null));
};

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

// Podpowiedź ciężaru na dziś z ostatniego razu (włączana w Profilu).
// Bierze najcięższy ciężar roboczy z ostatniego treningu tego ćwiczenia (tak jak wpisany, przy wyciągu ze stosu).
// Wszystkie serie na nim z RPE 8 lub mniej → „Spróbuj” ciężar + skok; inaczej (RPE powyżej 8, brak RPE = 10,
// albo powtórzenia spadły o 2+ w kolejnych seriach) → „Zostań przy”.
// skok ciężaru: hantle, sztanga, wyciąg i dodatek przy masie ciała 2,5 (talerzyki 1,25 na stronę), maszyna 5
function weightStep(ex) {
  if (ex.equipment === 'wyciąg') return 2.5;
  if (ex.equipment === 'maszyna') return 5;
  return 2.5;
}
// małe talerzyki (profiles.plate_step = 1): na siłowni jest para 0,5 kg i para 1 kg, więc do siatki co 2,5 kg
// dochodzi +1 albo +2 kg (0,5 albo 1 na stronę, bez łączenia); tylko sztanga i dodatek przy ćwiczeniach z masą ciała
// małe ciężary (0,5 i 1 kg) działają tylko przy sztandze i hantlach (nie wyciągi, maszyny, masa ciała)
const usesPlates = (ex) => !['wyciąg', 'maszyna', 'masa ciała'].includes(ex.equipment);
function weightGrid(step, micro) {
  const cands = (x) => {
    const b = Math.floor(x / 2.5) * 2.5;
    const out = [];
    for (const base of [b - 2.5, b, b + 2.5]) for (const j of [0, 1, 2]) if (base + j >= 0) out.push(base + j);
    return out;
  };
  return {
    snap: (x) => (micro ? cands(x).reduce((a, v) => (Math.abs(v - x) < Math.abs(a - x) ? v : a)) : Math.round(x / step) * step),
    up: (x) => (micro ? Math.min(...cands(x).filter((v) => v > x + 1e-9)) : x + step),
    min: micro ? 1 : step,
  };
}
// Jedna seria „ostatnio +1 powtórzenie” dopasowana do planowanego RIR (rt) i zakresu powtórzeń.
// w = wpisany ciężar (przy masie ciała: dodatek), bwKg = masa ciała (tylko ćwiczenia z masą ciała, inaczej 0).
// Brak wpisanego RIR: w treningu z planu = zgodnie z planem (rt), poza planem = RIR 0.
// Zmiana ciężaru liczona z siły „ostatnio +1 powtórzenie” (Epley), zaokrąglona do skoku sprzętu.
// grid = sztanga albo hantle przy standardowych talerzykach (siatka co 2,5 kg, hantle 12,5 → 15): ciężar spoza siatki (np. 78,5 przy skoku 2,5) da się założyć tylko
// po zaokrągleniu, więc podpowiedź schodzi w dół (77,5), a brakującą siłę oddaje powtórzeniami, choćby ponad zakres
// (decyzja 22.12: RIR zostaje jak w planie, większy ciężar poniżej zakresu odpada).
export function progressSet({ w, r, rpe, bwKg = 0, step, micro = false, range, rt = null, inPlan = false, grid = false }) {
  const g = weightGrid(step, micro);
  const lastRir = rpe === null || rpe === undefined || rpe === '' ? (inPlan && rt !== null ? rt : 0) : Math.max(0, 10 - Number(rpe));
  const rir = rt ?? lastRir;
  // Progres o 1 powtórzenie (decyzja właściciela 15.12): zapas większy niż w planie nie dokłada więcej powtórzeń
  // (77×4 przy RIR 4 zamiast 3 → 77×5 RIR 3; 70×5 RIR 2,5 → 70×6 RIR 2). Gdy docelowy RIR jest łatwiejszy niż
  // ostatnio (lżejszy tydzień), powtórzeń ubywa o różnicę zapasu (70×5 RIR 1 → przy RIR 3: 70×4).
  let reps = rt !== null ? Math.min(r + 1, Math.floor(r + lastRir - rt + 1e-9) + 1) : r + 1;
  let kg = w;
  const canLoad = bwKg > 0 || w > 0;
  const e1p = (w + bwKg) * (1 + (r + 1 + lastRir) / 30);
  const kgFor = (n) => {
    const v = g.snap(e1p / (1 + (n + rir) / 30) - bwKg);
    return bwKg > 0 ? Math.max(0, v) : Math.max(g.min, v);
  };
  if (range && reps > range.max) {
    // górna granica zakresu przekroczona → ciężar o JEDEN skok z ustawień (nigdy kilka naraz, nawet gdy
    // z kalkulatora wychodziłoby więcej), powtórzenia od dolnej granicy
    if (canLoad) kg = g.up(w);
    reps = range.min;
  } else if (range && reps < range.min) {
    if (canLoad) kg = Math.min(w, kgFor(range.min));
    reps = range.min;
  } else if (reps < 1) {
    if (canLoad) kg = Math.min(w, kgFor(1));
    reps = 1;
  }
  // po zaokrągleniu szacowany max podpowiedzi musi być wyższy niż ostatnio (zaokrąglenie nie może zjeść progresu)
  if (canLoad && kg < w) {
    const lastE1 = (w + bwKg) * (1 + (r + lastRir) / 30);
    for (let k = 0; k < 20 && (kg + bwKg) * (1 + (reps + rir) / 30) <= lastE1; k++) kg = g.up(kg);
  }
  if (grid && canLoad && !micro) {
    const onGrid = (x) => Math.abs(x / step - Math.round(x / step)) < 1e-6;
    if (kg > w && !onGrid(w)) kg = Math.floor(w / step + 1e-9) * step + step; // 78,5 → 80, nie 81
    if (!onGrid(kg)) {
      const target = (kg + bwKg) * (1 + (reps + rir) / 30);
      const down = Math.floor(kg / step + 1e-9) * step;
      let n = reps;
      while ((down + bwKg) * (1 + (n + rir) / 30) < target - 1e-9 && n < reps + 5) n++;
      kg = down;
      reps = n;
    }
  }
  return { kg: Math.round(kg * 100) / 100, reps, lastRir };
}

const rpeOf = (s) => (s.rpe === null || s.rpe === undefined || s.rpe === '' ? 10 : Number(s.rpe));
// opt.range = { min, max } z planu (gdy włączony zakres powtórzeń), opt.rir = planowany RIR w tym tygodniu (albo null).
// Ciężar liczony z szacowanego maksa (Epley) najlepszej serii na najcięższym ciężarze:
// ciężar = max ÷ (1 + (powtórzenia + RIR) / 30), zaokrąglony do skoku sprzętu.
function weightTip(lastSets, ex, opt = {}) {
  const work = (lastSets || []).filter((s) => !s.is_warmup && Number(s.reps) > 0);
  if (!work.length) return null;
  const top = Math.max(...work.map((s) => Number(s.weight_kg) || 0));
  const bw = ex.equipment === 'masa ciała';
  if (top <= 0 && !bw) return null;
  const atTop = work.filter((s) => (Number(s.weight_kg) || 0) === top);
  const step = weightStep(ex);
  const micro = Number(opt.plate) === 1 && usesPlates(ex);
  const g = weightGrid(step, micro);
  const weakest = atTop.reduce((m, s) => (Number(s.reps) < Number(m.reps) ? s : m), atTop[0]);
  const repsMin = Number(weakest.reps);
  const range = opt.range && Number(opt.range.max) > 0 ? { min: Number(opt.range.min) || Number(opt.range.max), max: Number(opt.range.max) } : null;
  const rt = opt.rir ? opt.rir.all : null;
  const bwKg = bw ? Number(opt.bodyWeight) || 0 : 0;
  const base = { w: top, r: repsMin, rpe: weakest.rpe, bwKg, step, micro, rt, inPlan: opt.inPlan, grid: ['sztanga', 'hantle'].includes(ex.equipment) };
  const out = (kg, extra) => ({ kg, up: kg > top, down: kg < top, rir: opt.rir || null, ...extra });
  if (range) {
    // to samo liczenie co podpowiedzi serii (progresja podwójna, jeden skok ciężaru), żeby się nie różniły
    const p = progressSet({ ...base, range });
    return out(p.kg, { why: 'range', reps: p.reps });
  }
  if (rt !== null && (top > 0 || bwKg > 0)) {
    const p = progressSet({ ...base, range: null });
    return out(p.reps === repsMin + 1 ? top : top, { why: 'rir', reps: p.reps });
  }
  const repsDropped = atTop.length > 1 && Number(atTop[0].reps) - repsMin >= 2;
  const easy = atTop.every((s) => rpeOf(s) <= 8) && !repsDropped;
  if (!easy && top <= 0) return null; // „zostań przy 0 kg” przy masie ciała nic nie mówi
  return easy ? { up: true, kg: g.up(top), why: 'easy' } : { up: false, kg: top, why: 'hard' };
}

// planowany RIR w bieżącym tygodniu cyklu (profiles.rir_plan: { start: poniedziałek 1. tygodnia, weeks: [...] })
export function weekRirOf(plan, date = new Date()) {
  const n = weekIdxOf(plan, date);
  if (n < 0) return null;
  return rirVal(plan.weeks[n]);
}
// wartość tygodnia: liczba (RIR we wszystkich seriach) albo „3/2” (wszystkie serie / ostatnia seria)
export { rirVal, weekIdxOf } from '../rir';
import { rirVal, weekIdxOf } from '../rir';
import Icon from '../Icon';
import { restDone, tick, unlockAudio } from '../beep';
import { platesFor } from '../plates';
import Chevron from '../Chevron';
import { fetchCrews, lastShareCrews, rememberShareCrews } from '../crews';

// seria do zapisu: cardio = wpisany czas, reszta = powtórzenia
const filledSet = (it, s) => (isCardio(it.exercise) ? parseNum(s.dur) > 0 : parseNum(s.reps) > 0);

export default function Workout({ me, draft, setDraft, onDone, onSaved }) {
  const [picking, setPicking] = useState(false);
  const [busyFor, setBusyFor] = useState(null); // indeks ćwiczenia, dla którego szukamy zamiennika („zajęte”)
  const [swapFor, setSwapFor] = useState(null); // indeks ćwiczenia do zamiany (picker w trybie zamiany)
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(Date.now());
  // przerwa nie trafia do szkicu: to chwilowy stan, nie dane treningu
  const [rest, setRest] = useState(null); // { end, len }
  // rekord w trakcie treningu: najlepszy szac. max z wcześniejszych treningów (ćwiczenie → kg) i okienko „Rekord!”
  const bestRef = useRef({});
  const finishRef = useRef(null);
  const [pr, setPr] = useState(null); // { name, kg }
  useEffect(() => {
    if (!pr) return undefined;
    const id = setTimeout(() => setPr(null), 2600);
    return () => clearTimeout(id);
  }, [pr]);
  const [profiles, setProfiles] = useState([]);
  const [menu, setMenu] = useState(null); // indeks ćwiczenia z otwartym menu ⋯
  const [dragging, setDragging] = useState(null); // indeks przeciąganego ćwiczenia
  const { t, tp, exName } = useI18n();
  const ssOrder = (list) => [...new Set(list.map((x) => x.group).filter((g) => g != null))];
  const [pulleyFor, setPulleyFor] = useState(null); // indeks ćwiczenia z otwartym oknem układu bloczków
  const [superErr, setSuperErr] = useState(false);
  const [pickSuper, setPickSuper] = useState(null); // null albo kolejność wybranych ćwiczeń do superserii (indeksy)
  const cardRefs = useRef([]);
  // nowe zdjęcia do wgrania po zapisie: klucz 'workout' albo klucz ćwiczenia → { blob, url }
  const [photos, setPhotos] = useState({});

  // starsze szkice nie mają kluczy ćwiczeń: nadaj je raz
  useEffect(() => {
    if (draft.items.some((it) => !it.key))
      setDraft({ ...draft, items: draft.items.map((it, n) => (it.key ? it : { ...it, key: `k${n}${Date.now()}` })) });
  }, []);

  async function pickPhoto(key, file) {
    if (!file) return;
    const blob = await fitJpeg(file);
    setPhotos((p) => {
      if (p[key]) URL.revokeObjectURL(p[key].url);
      return { ...p, [key]: { blob, url: URL.createObjectURL(blob) } };
    });
  }
  const dropPhoto = (key) =>
    setPhotos((p) => {
      const n = { ...p };
      if (n[key]) URL.revokeObjectURL(n[key].url);
      delete n[key];
      return n;
    });

  // po zapisie treningu: wgraj zdjęcia i dopisz ich ścieżki (błąd zdjęcia nie psuje zapisu serii)
  async function uploadPhotos(wid, wes) {
    const stamp = Date.now();
    if (photos.workout) {
      const path = `w/${wid}/t${stamp}.jpg`;
      if (!(await uploadPhoto(path, photos.workout.blob))) {
        await supabase.from('workouts').update({ photo_path: path }).eq('id', wid);
        // udostępnione zdjęcie treningu trafia też do zdjęć sylwetki (Wyniki → Progres) z dniem treningu
        if (share.on) {
          const day = new Date(draft.startedAt || Date.now()).toLocaleDateString('sv');
          await supabase.from('progress_photos').insert({ user_id: me.id, day, photo_path: path, note: draft.name || null });
        }
      }
    }
    const valid = items.filter((it) => it.sets.some((s) => filledSet(it, s)));
    let rows = wes;
    if (!rows && valid.some((it) => photos[it.key])) {
      const { data } = await supabase.from('workout_exercises').select('id,position').eq('workout_id', wid);
      rows = data || [];
    }
    for (let pos = 0; pos < valid.length; pos++) {
      const ph = photos[valid[pos].key];
      if (!ph) continue;
      const row = rows?.find((x) => x.position === pos);
      if (!row) continue;
      const path = `w/${wid}/e${stamp}_${pos}.jpg`;
      if (!(await uploadPhoto(path, ph.blob))) await supabase.from('workout_exercises').update({ photo_path: path }).eq('id', row.id);
    }
  }

  useEffect(() => {
    supabase
      .from('profiles')
      .select('id,name')
      .order('name')
      .then(({ data }) => setProfiles(data || []));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const items = draft.items;
  const editing = Boolean(draft.editingId);
  // domyślnie trening nie jest udostępniany; odhaczenie pola „Udostępnij trening” go udostępnia
  // nowy trening domyślnie udostępniony całej ekipie (można odkliknąć)
  // ekipy użytkownika: przy kilku wybór, którym udostępnić (domyślnie te z ostatniego razu), każda z własnym opisem
  const [crews, setCrews] = useState([]);
  useEffect(() => {
    fetchCrews().then(setCrews);
  }, []);
  const share = { on: true, visibility: 'crew', users: [], ...(draft.share || {}) };
  // brak zaznaczonej ekipy (np. trening zaczęty przed wczytaniem ekip): te z ostatniego razu
  if (!(share.crews || []).some((id) => crews.some((c) => c.id === id)) && crews.length) share.crews = lastShareCrews(crews);
  const setShare = (v) => setDraft({ ...draft, share: v });
  const visibility = share.on ? share.visibility : 'private';
  const mode = me.effortMode || 'rpe';
  const manual = me.effortInput === 'manual';
  const update = (next) => setDraft({ ...draft, items: next });
  const elapsed = Math.max(0, Math.floor((now - draft.startedAt) / 1000));
  const restLeft = rest ? Math.ceil((rest.end - now) / 1000) : 0;
  // sygnał przerwy: ciche tyknięcia na 3, 2, 1 i dwa tony na koniec (raz)
  const lastTick = useRef(null);
  useEffect(() => {
    if (!rest || me.restSound === false) return;
    if (restLeft > 0 && restLeft <= 3 && lastTick.current !== restLeft) {
      lastTick.current = restLeft;
      tick();
    }
    if (restLeft <= 0 && !rest.beeped) {
      restDone();
      setRest((r) => (r ? { ...r, beeped: true } : r));
    }
  }, [rest, restLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  // dodaje ćwiczenie z jedną serią; kolejne serie (przycisk + Seria) biorą podpowiedź
  // z serii o tym samym numerze z ostatniego razu. Gdy ostatnio było mniej serii, szukamy tej serii
  // w treningach z ostatniego miesiąca (od najnowszego); jak nigdzie jej nie było, seria jest pusta.
  async function addExercise(ex) {
    setPicking(false);
    const { lastSets, recent } = await historyFor(ex);
    const first = lastSets[0];
    const sets = [{ weight: '', reps: '', rpe: '', warm: first?.warm || false, done: false, hint: first?.hint }];
    // układ bloczków zawsze zaczyna się od 1:1 (jedna linka)
    update([...items, { exercise: ex, sets, lastSets, recent, ratio: defaultRatio(ex), group: null, unilateral: Boolean(ex.unilateral), note: '', shared: false, key: `k${Date.now()}${Math.random().toString(36).slice(2, 6)}` }]);
  }

  // zamiana ćwiczenia (menu ⋯): z ciężarem = wpisane serie zostają, puste pola = tyle samo pustych serii;
  // podpowiedzi zawsze z historii nowego ćwiczenia
  async function swapExercise(i, ex) {
    setPicking(false);
    setSwapFor(null);
    const it = items[i];
    if (!it) return;
    // nic nie wpisane: nie ma czego przenosić, więc bez pytania (puste pola)
    const filled = it.sets.some((s) => [s.weight, s.reps, s.rpe, s.dur, s.km, s.kcal, s.hr].some((v) => String(v ?? '').trim() !== ''));
    const how = filled ? await askSwap(exName(it.exercise), exName(ex)) : 'alt';
    if (!how) return;
    const { lastSets, recent } = await historyFor(ex);
    const sets = it.sets.map((s, k) =>
      how === 'alt'
        ? { weight: '', reps: '', rpe: '', warm: s.warm, done: false, hint: lastSets[k]?.hint || lastSets[lastSets.length - 1]?.hint }
        : { ...s, hint: lastSets[k]?.hint || lastSets[lastSets.length - 1]?.hint }
    );
    update(items.map((x, a) => (a === i ? { ...x, exercise: ex, sets, lastSets, recent, ratio: defaultRatio(ex), unilateral: Boolean(ex.unilateral), showLast: false } : x)));
  }

  async function historyFor(ex) {
    const { data } = await supabase
      .from('workouts')
      .select('started_at,workout_exercises!inner(exercise_id,pulley_ratio,sets(set_number,weight_kg,reps,rpe,is_warmup,duration_sec,distance_km,kcal,avg_hr))')
      .eq('user_id', me.id)
      .eq('workout_exercises.exercise_id', ex.id)
      .order('started_at', { ascending: false })
      .limit(30);
    // podpowiedzi tylko z ostatniego treningu z tym ćwiczeniem
    const past = (data || []).slice(0, 1).map((w) => strongFirst(w.workout_exercises?.[0]?.sets || []));
    const longest = Math.max(0, ...past.map((p) => p.length));
    // podpowiedź: pola są puste, w środku przygaszony ciężar/powtórzenia/RPE.
    // Wpisanie czegoś zastępuje podpowiedź, a ptaszek przy pustym polu przepisuje ją do serii.
    const lastSets = Array.from({ length: longest }, (_, n) => {
      const s = past.find((p) => p[n])?.[n];
      return {
        warm: s.is_warmup,
        hint: {
          weight: String(s.weight_kg).replace('.', ','),
          reps: String(s.reps),
          rpe: s.rpe !== null && s.rpe !== undefined ? String(Number(s.rpe)) : '',
        },
      };
    });
    // serie robocze z treningów z ostatnich 14 dni (dla dodatkowych serii)
    const cut14 = Date.now() - 14 * 864e5;
    const recent = (data || [])
      .filter((w) => new Date(w.started_at).getTime() >= cut14)
        .map((w) => strongFirst(w.workout_exercises?.[0]?.sets || []).filter((x) => !x.is_warmup && Number(x.reps) > 0).map(hintOf))
      .filter((hs) => hs.length);
    return { lastSets, recent };
  }

  // musi stać PRZED loadOf/prSets: liczą się od razu przy rysowaniu (inaczej czarny ekran przy wyciągu i maszynie)
  const ratioOf = (it) => it.ratio || 1;
  // ptaszek przy serii lepszej niż wszystko wcześniej z tym ćwiczeniem = okienko „Rekord!” od razu, w trakcie treningu
  const loadOf = (it, w) => {
    const ex = it.exercise;
    return isBodyweight(ex) ? (Number(me.bodyWeight) || 0) + w : effKg(w, hasPulley(ex) ? ratioOf(it) : 1);
  };
  // Najlepszy szac. max sprzed tego treningu (id ćwiczenia → kg), dociągany przy pierwszym odhaczeniu.
  // Puchary liczą się z niego na bieżąco: poprawka w odhaczonej serii od razu dodaje albo zabiera puchar.
  const [bests, setBests] = useState({});
  const recordKeys = (list, best) => {
    const keys = new Set();
    const run = {}; // najlepszy wynik do tej pory: historia + wcześniejsze serie tego treningu
    list.forEach((it, a) => {
      const id = it.exercise?.id;
      if (!id || best[id] === undefined || isCardio(it.exercise)) return;
      run[id] = run[id] ?? best[id];
      it.sets.forEach((x, b) => {
        if (!x.done || x.warm) return;
        const kg = setMax(it, x);
        if (kg > run[id] * 1.001) {
          run[id] = kg;
          keys.add(`${a}:${b}`);
        }
      });
    });
    return keys;
  };
  const setMax = (it, x) => e1rm(loadOf(it, parseNum(x.weight)), parseNum(x.reps), x.rpe === '' ? null : x.rpe) || 0;
  const prSets = recordKeys(items, bests);
  const [plateAt, setPlateAt] = useState(null); // pole kg sztangi w edycji → kalkulator talerzy pod serią
  async function checkRecord(list, i, j) {
    const it = list[i];
    const ex = it.exercise;
    if (!ex?.id) return;
    if (bestRef.current[ex.id] === undefined) {
      let q = supabase
        .from('workouts')
        .select('id,workout_exercises!inner(exercise_id,pulley_ratio,sets(weight_kg,reps,rpe,is_warmup))')
        .eq('user_id', me.id)
        .eq('workout_exercises.exercise_id', ex.id);
      if (draft.editingId) q = q.neq('id', draft.editingId);
      const { data, error } = await q;
      if (error) return;
      let best = 0;
      for (const w of data || [])
        for (const we of w.workout_exercises || [])
          for (const x of we.sets || []) {
            if (x.is_warmup) continue;
            const load = isBodyweight(ex) ? (Number(me.bodyWeight) || 0) + (Number(x.weight_kg) || 0) : effKg(Number(x.weight_kg) || 0, hasPulley(ex) ? we.pulley_ratio : 1);
            best = Math.max(best, e1rm(load, x.reps, x.rpe));
          }
      // pierwszy raz z tym ćwiczeniem = bez rekordu (nie ma czego bić)
      bestRef.current[ex.id] = (data || []).length ? best : Infinity;
      setBests({ ...bestRef.current });
    }
    if (recordKeys(list, bestRef.current).has(`${i}:${j}`)) {
      setPr({ name: exName(ex), kg: setMax(it, it.sets[j]) });
      navigator.vibrate?.([30, 40, 30]);
    }
  }

  const setSetFields = (i, j, patch) =>
    update(items.map((it, a) => (a !== i ? it : { ...it, sets: it.sets.map((s, b) => (b !== j ? s : { ...s, ...patch })) })));

  const setField = (i, j, field, value) => setSetFields(i, j, { [field]: value });

  // odhaczenie serii uruchamia przerwę (dla serii rozgrzewkowych krótszą);
  // puste pola biorą wtedy wartości z podpowiedzi
  function toggleDone(i, j) {
    const s = items[i].sets[j];
    const next = !s.done;
    const h = shownHint(items[i], j, s) || {};
    // krótka wibracja przy odhaczeniu (tam, gdzie telefon ją obsługuje)
    if (next) navigator.vibrate?.(10);
    const patch = next
      ? { done: true, weight: s.weight || h.weight || '', reps: s.reps || h.reps || '', rpe: s.rpe === '' || s.rpe == null ? h.rpe || '' : s.rpe }
      : { done: false };
    const list = items.map((it, a) => {
      if (a !== i) return it;
      const sets = it.sets.map((x, b) => (b !== j ? x : { ...x, ...patch }));
      // ostatnia odhaczona seria zwija ćwiczenie
      return { ...it, sets, open: next && sets.every((x) => x.done) ? false : it.open };
    });
    update(list);
    if (next && !s.warm && !isCardio(items[i].exercise)) checkRecord(list, i, j);
    if (next && me.showRest !== false) {
      unlockAudio(); // dotknięcie = zgoda iPhone'a na dźwięk końca przerwy
      const len = s.warm ? 45 : REST_SECONDS;
      setRest({ end: Date.now() + len * 1000, len });
      setNow(Date.now());
    }
  }

  const addSet = (i) =>
    update(
      items.map((it, a) => {
        if (a !== i) return it;
        // seria nr N: podpowiedź z serii nr N z ostatniego razu, a jak jej nie było, z ostatniej serii;
        // bez historii seria zostaje pusta
        const fromLast = it.lastSets?.[it.sets.length] || (it.lastSets?.length ? { ...it.lastSets[it.lastSets.length - 1], warm: false } : null);
        return {
          ...it,
          sets: [...it.sets, { weight: '', reps: '', rpe: '', warm: fromLast?.warm || false, done: false, hint: fromLast?.hint }],
        };
      })
    );

  const removeSet = (i, j) =>
    update(items.map((it, a) => (a !== i ? it : { ...it, sets: it.sets.filter((_, b) => b !== j) })));

  // przeciąganie ćwiczeń (uchwyt ≡ przy nazwie): ćwiczenie wskakuje tam, gdzie jest palec
  // zwraca nowy indeks przeniesionego ćwiczenia (superseria zawsze trzyma się razem)
  const moveItem = (from, to) => {
    if (from === to) return from;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    const g = gatherGroups(next);
    update(g);
    return g.indexOf(x);
  };
  function startDrag(e, i) {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setMenu(null);
    setDragging(i);
  }
  function moveDrag(e) {
    if (dragging === null) return;
    const y = e.clientY;
    // przewijanie, gdy palec jest przy górnej albo dolnej krawędzi ekranu
    const scroller = e.currentTarget.closest('.content');
    if (scroller) {
      if (y < 90) scroller.scrollTop -= 12;
      else if (y > window.innerHeight - 130) scroller.scrollTop += 12;
    }
    let to = items.length - 1;
    for (let k = 0; k < items.length; k++) {
      const r = cardRefs.current[k]?.getBoundingClientRect();
      if (r && y < r.top + r.height / 2) {
        to = k;
        break;
      }
    }
    if (to !== dragging) setDragging(moveItem(dragging, to));
  }
  const endDrag = () => setDragging(null);

  const removeExercise = (i) => update(cleanGroups(items.filter((_, a) => a !== i)));
  const ssTag = (i) => {
    const g = items[i].group;
    if (g == null) return '';
    return `${String.fromCharCode(65 + ssOrder(items).indexOf(g))}${items.slice(0, i + 1).filter((x) => x.group === g).length}`;
  };
  const ungroup = (gid) => update(items.map((it) => (it.group === gid ? { ...it, group: null } : it)));
  // łączy wybrane ćwiczenia w superserię w kolejności wyboru: pierwsze wybrane jest pierwsze
  function makeSuperset(order) {
    const gid = Math.max(0, ...items.map((x) => x.group || 0)) + 1;
    const first = Math.min(...order);
    const chosen = order.map((i) => ({ ...items[i], group: gid }));
    const out = [];
    items.forEach((it, i) => {
      if (i === first) out.push(...chosen);
      else if (!order.includes(i)) out.push(it);
    });
    update(out);
    setPickSuper(null);
  }
  const setItem = (i, patch) => update(items.map((it, a) => (a !== i ? it : { ...it, ...patch })));

  // podpowiedź ciężaru liczona z podpowiedzi serii (działa też dla treningu z planu i „Powtórz”)
  const inPlan = Boolean(draft.planId);
  // planowany RIR tylko w treningach uruchomionych z planu
  const weekRir = me.rirPlanOn && inPlan ? weekRirOf(me.rirPlan) : null;
  const tipOf = (it) => {
    if (!me.suggest || !it.exercise || isCardio(it.exercise) || !it.lastSets?.length) return null;
    const sets = it.lastSets.map((l) => ({
      is_warmup: l.warm,
      weight_kg: parseNum(l.hint?.weight === 'null' ? 0 : l.hint?.weight),
      reps: Number(l.hint?.reps) || 0,
      rpe: l.hint?.rpe === '' || l.hint?.rpe == null ? null : Number(l.hint.rpe),
    }));
    return weightTip(sets, it.exercise, { range: rangeOf(it), rir: weekRir, inPlan, bodyWeight: me.bodyWeight, plate: me.plateStep });
  };

  // Tryb „cała seria” (domyślny, profiles.tip_mode = 'sets'): podpowiedź każdej serii = ostatni raz +1 powtórzenie
  // na tym samym ciężarze. Planowany RIR zmienia liczbę powtórzeń o różnicę zapasu (ostatnia seria tygodnia „3/2” ma
  // drugi RIR). Zakres z planu: powyżej górnej granicy → większy ciężar na dolną granicę (Epley), poniżej dolnej →
  // mniejszy ciężar na dolną granicę. Rozgrzewka i cardio bez zmian.
  const setsMode = me.suggest && me.tipMode !== 'tip';
  const [tipSeen, setTipSeen] = useState(() => {
    try {
      return localStorage.getItem('silownia_tip_seen') === '1';
    } catch {
      return false;
    }
  });
  // ekran nie gaśnie w trakcie treningu (Screen Wake Lock; iPhone od iOS 16.4, w aplikacji z ekranu głównego od 18.4).
  // Po powrocie do aplikacji blokada jest zakładana ponownie (system zdejmuje ją po przejściu w tło).
  useEffect(() => {
    if (editing || !('wakeLock' in navigator)) return undefined;
    let lock = null;
    let alive = true;
    const take = async () => {
      if (!alive || document.visibilityState !== 'visible' || lock) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => {
          lock = null;
        });
      } catch {
        /* np. tryb oszczędzania baterii: ekran gaśnie normalnie */
      }
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', take);
      lock?.release().catch(() => {});
    };
  }, [editing]);
  // trening czekający na internet: zapis od razu po powrocie zasięgu (i próba co 20 s)
  const finishRef2 = useRef(null);
  finishRef2.current = finish;
  const savingRef = useRef(false);
  savingRef.current = saving;
  useEffect(() => {
    if (!draft.pendingFinish) return undefined;
    const go = () => navigator.onLine && !savingRef.current && finishRef2.current?.();
    window.addEventListener('online', go);
    const iv = setInterval(go, 20000);
    go();
    return () => {
      window.removeEventListener('online', go);
      clearInterval(iv);
    };
  }, [Boolean(draft.pendingFinish)]); // eslint-disable-line react-hooks/exhaustive-deps
  // „Rozumiem” zapamiętane na koncie (działa na każdym telefonie i przeglądarce), nie tylko na tym urządzeniu
  useEffect(() => {
    if (tipSeen) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session?.user?.user_metadata?.tip_seen) setTipSeen(true);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // zakres: z planu (gdy wpisany przy ćwiczeniu), inaczej domyślny z ustawień (profiles.default_range, np. '6-12')
  const rangeOf = (it) => {
    if (it.range?.max) return it.range;
    const [a, b] = String(me.defaultRange || '6-12').split('-').map(Number);
    return b ? { min: a, max: b } : null;
  };
  // serie z ostatniego razu od najsilniejszej (najwyższy szac. max) do najsłabszej
  // (wszystkie serie robocze z ostatniego treningu, nie tylko te, które już są na ekranie)
  const orderedHints = (it, list) => {
    const fromLast = (it.lastSets || []).filter((x) => !x.warm && x.hint).map((x) => x.hint);
    const hs = list || (fromLast.length ? fromLast : it.sets.filter((x) => !x.warm).map((x) => x.hint));
    const bw = isBodyweight(it.exercise) ? Number(me.bodyWeight) || 80 : 0;
    const e1 = (h) => {
      const r = Number(h?.reps) || 0;
      if (!r) return -1;
      const rir = Math.max(0, 10 - (h.rpe === '' || h.rpe == null ? 10 : Number(h.rpe)));
      return (parseNum(h.weight === 'null' ? 0 : h.weight) + bw) * (1 + (r + rir) / 30);
    };
    // od najsilniejszej do najsłabszej (przy remisie zostaje dotychczasowa kolejność)
    return hs.map((h, k) => ({ h, k, v: e1(h) })).sort((a, b) => b.v - a.v || a.k - b.k).map((x) => x.h);
  };
  const shownHint = (it, j, s) => {
    if (!setsMode || s.warm || !it.exercise || isCardio(it.exercise) || it.showLast) return s.hint;
    const pos = it.sets.slice(0, j).filter((x) => !x.warm).length;
    const list = orderedHints(it);
    if (!list.length) return s.hint;
    // seria ponad liczbę serii z ostatniego razu: najpierw niedawny trening (14 dni), w którym tych serii
    // było więcej (ta seria z niego + progres), inaczej podpowiedź najsłabszej serii (z progresem) minus 1 powtórzenie
    let extra = pos >= list.length;
    let h = list[extra ? list.length - 1 : pos];
    if (extra) {
      const older = (it.recent || []).find((hs) => hs.length > pos);
      if (older) {
        h = orderedHints(it, older)[pos];
        extra = false;
      }
    }
    if (!h) return s.hint;
    const w = parseNum(h.weight === 'null' ? 0 : h.weight);
    const r = Number(h.reps) || 0;
    if (!r) return h;
    const work = it.sets.map((x, k) => (x.warm ? -1 : k)).filter((k) => k >= 0);
    const isLast = work.length > 1 && j === work[work.length - 1];
    // cel RIR: planowany RIR tygodnia (trening z planu), a bez niego RIR wpisany dziś w ostatniej
    // wcześniejszej serii roboczej tego ćwiczenia (np. wpisałeś RIR 3 w serii 1 → kolejne serie celują w RIR 3)
    const todayRpe = it.sets
      .slice(0, j)
      .filter((x) => !x.warm && x.rpe !== '' && x.rpe != null)
      .map((x) => Number(String(x.rpe).replace(',', '.')))
      .filter((v) => v >= 6 && v <= 10)
      .pop();
    const rt = weekRir ? (isLast ? weekRir.last : weekRir.all) : todayRpe != null ? 10 - todayRpe : null;
    const { kg, reps } = progressSet({
      w,
      r,
      rpe: h.rpe === '' || h.rpe == null ? null : Number(h.rpe),
      bwKg: isBodyweight(it.exercise) ? Number(me.bodyWeight) || 0 : 0,
      step: weightStep(it.exercise),
      micro: Number(me.plateStep) === 1 && usesPlates(it.exercise),
      grid: ['sztanga', 'hantle'].includes(it.exercise.equipment),
      range: rangeOf(it),
      rt,
      inPlan,
    });
    return {
      weight: String(Math.round(kg * 100) / 100).replace('.', ','),
      reps: String(extra ? Math.max(1, reps - 1) : reps),
      rpe: rt !== null ? String(10 - rt) : h.rpe,
    };
  };

  async function finish() {
    if (!items.length) {
      setErr(t('Dodaj przynajmniej jedno ćwiczenie.'));
      shake(finishRef.current);
      return;
    }
    const valid = items
      .map((it) => ({ ...it, sets: it.sets.filter((s) => filledSet(it, s)) }))
      .filter((it) => it.sets.length > 0);
    if (!valid.length) {
      setErr(t('Wpisz przynajmniej jedną serię z powtórzeniami.'));
      shake(finishRef.current);
      return;
    }

    // nieuzupełnione serie (bez powtórzeń / czasu) — zwróć uwagę; wypełnione bez ptaszka liczą się jak odhaczone
    const missing = items.flatMap((it) =>
      it.sets.map((st, n) => (filledSet(it, st) ? null : `${exLabel(it.exercise) || it.exercise?.name} (${t('seria')} ${n + 1})`)).filter(Boolean)
    );
    if (missing.length) {
      const list = missing.slice(0, 4).join(', ') + (missing.length > 4 ? '…' : '');
      if (!(await confirmDialog(t('Nieuzupełnione serie: {list}. Zapisać bez nich?', { list }), { ok: t('Zapisz') }))) return;
    }

    if (share.on && share.visibility === 'selected' && share.users.length === 0) {
      setErr(t('Wybierz przynajmniej jedną osobę albo udostępnij całej ekipie.'));
      shake(finishRef.current);
      return;
    }
    if (share.on && crews.length > 1 && !(share.crews || []).some((id) => crews.some((c) => c.id === id))) {
      setErr(t('Wybierz ekipę, której udostępnić trening, albo odznacz udostępnianie.'));
      shake(finishRef.current);
      return;
    }
    setErr('');
    if (editing) return saveEdit(valid);
    // bez internetu (częste na siłowni): trening czeka w telefonie i zapisze się sam, gdy wróci zasięg
    const endedAt = draft.pendingFinish?.endedAt || Date.now();
    if (!navigator.onLine) return waitForNet(endedAt);
    setSaving(true);
    const ss = superNumbers(valid);
    // pozostałość po zapisie przerwanym przez brak zasięgu
    if (draft.pendingFinish?.orphan) await supabase.from('workouts').delete().eq('id', draft.pendingFinish.orphan);

    const { data: w, error: e1 } = await supabase
      .from('workouts')
      .insert({
        user_id: me.id,
        started_at: new Date(draft.startedAt).toISOString(),
        duration_min: Math.max(1, Math.round((endedAt - draft.startedAt) / 60000)),
        visibility: visibility,
        name: (draft.name || '').trim() || null,
        plan_id: draft.planId || null, // trening z planu (v19)
        note: share.on ? (draft.note || '').trim() || null : null, // opis dla ekipy
      })
      .select()
      .single();
    if (e1) return fail(e1, null, endedAt);

    const { data: wes, error: e2 } = await supabase
      .from('workout_exercises')
      .insert(
        valid.map((it, pos) => ({
          workout_id: w.id,
          exercise_id: it.exercise.id,
          position: pos,
          note: (it.note || '').trim() || null,
          shared_to_crew: Boolean(it.shared),
          unilateral: isUni(it),
          superset_group: ss[pos],
          pulley_ratio: ratioOf(it),
        }))
      )
      .select();
    if (e2) return fail(e2, w.id, endedAt);

    const rows = valid.flatMap((it, pos) => {
      const we = wes.find((x) => x.position === pos);
      return it.sets.map((s, n) => ({
        workout_exercise_id: we.id,
        set_number: n + 1,
        ...(isCardio(it.exercise) ? cardioRow(s) : {}),
        ...(isCardio(it.exercise) ? {} : {
        weight_kg: parseNum(s.weight),
        reps: Math.round(parseNum(s.reps)),
        rpe: rpeValue(s.rpe),
        is_warmup: s.warm,
        }),
      }));
    });
    const { error: e3 } = await supabase.from('sets').insert(rows);
    if (e3) return fail(e3, w.id, endedAt);

    if (visibility === 'selected') {
      const e4 = await saveSharing(w.id, 'selected', share.users);
      if (e4) return fail(e4, w.id, endedAt);
    }

    // którym ekipom (i z jakim opisem): pierwsza z opisem treningu, kolejne każda z własnym (puste = bez opisu)
    const toCrews = crews.length > 1 ? (share.crews || []).filter((id) => crews.some((c) => c.id === id)) : crews.map((c) => c.id);
    if (toCrews.length) {
      const { error: e5 } = await supabase.from('workout_crews').insert(
        toCrews.map((id, k) => ({ workout_id: w.id, crew_id: id, note: k > 0 ? (share.notes?.[id] || '').trim() : null }))
      );
      if (e5) return fail(e5, w.id, endedAt);
      if (crews.length > 1) rememberShareCrews(toCrews);
    }

    await uploadPhotos(w.id, wes);
    setSaving(false);
    onSaved ? onSaved(w.id) : onDone();
  }

  // edycja zapisanego treningu: podmiana ćwiczeń i serii w jednej transakcji (funkcja w bazie)
  async function saveEdit(valid) {
    setSaving(true);
    setErr('');
    const ss = superNumbers(valid);
    const payload = valid.map((it, pos) => ({
      exercise_id: it.exercise.id,
      superset_group: ss[pos],
      pulley_ratio: ratioOf(it),
      note: it.note || '',
      shared_to_crew: Boolean(it.shared),
      unilateral: isUni(it),
      photo_path: it.photo_path || '',
      sets: it.sets.map((s) =>
        isCardio(it.exercise)
          ? cardioRow(s)
          : {
              weight_kg: parseNum(s.weight),
              reps: Math.round(parseNum(s.reps)),
              rpe: rpeValue(s.rpe),
              is_warmup: s.warm,
            }
      ),
    }));
    const { error } = await supabase.rpc('replace_workout_sets', {
      p_workout_id: draft.editingId,
      p_items: payload,
    });
    if (error) {
      setSaving(false);
      shake(finishRef.current);
      setErr(t('Nie udało się zapisać zmian:') + ' ' + error.message);
      return;
    }
    if (!draft.photo_path && draft.hadPhoto) await supabase.from('workouts').update({ photo_path: null }).eq('id', draft.editingId);
    await supabase
      .from('workouts')
      .update({ name: (draft.name || '').trim() || null, note: share.on ? (draft.note || '').trim() || null : null })
      .eq('id', draft.editingId);
    const e2 = await saveSharing(draft.editingId, visibility, share.users);
    setSaving(false);
    if (e2) {
      setErr(t('Serie zapisane, ale nie udało się zmienić udostępnienia:') + ' ' + e2.message);
      return;
    }
    await uploadPhotos(draft.editingId, null);
    onSaved ? onSaved(draft.editingId) : onDone();
  }

  function waitForNet(endedAt, orphan = null) {
    setSaving(false);
    setErr('');
    setDraft({ ...draft, pendingFinish: { endedAt, orphan: orphan || draft.pendingFinish?.orphan || null } });
  }
  async function fail(error, workoutId, endedAt) {
    const net = !navigator.onLine || /fetch|network|load failed|timed out/i.test(error?.message || '');
    // sprzątamy niedokończony zapis (serie i ćwiczenia usuną się kaskadowo)
    let orphan = null;
    if (workoutId) {
      const { error: de } = await supabase.from('workouts').delete().eq('id', workoutId);
      if (de) orphan = workoutId;
    }
    if (net && !editing) return waitForNet(endedAt || Date.now(), orphan);
    setSaving(false);
    shake(finishRef.current);
    setErr(t('Nie udało się zapisać:') + ' ' + error.message);
  }

  async function cancel() {
    const text = editing
      ? t('Porzucić zmiany? Zapisany trening zostanie bez zmian.')
      : t('Porzucić ten trening? Wpisane serie przepadną.');
    if (await confirmDialog(text, { ok: editing ? t('Porzuć zmiany') : t('Porzuć'), danger: true })) onDone();
  }

  return (
    <>
      {pr &&
        createPortal(
          <div className="pr-toast" role="status" aria-live="polite" onClick={() => setPr(null)}>
            <span className="pr-toast-icon"><Icon name="trophy" size={28} /></span>
            <span>
              <b>{t('Rekord!')}</b>
              <span className="small">{t('{name}: szac. max {kg} kg', { name: pr.name, kg: fmt(pr.kg) })}</span>
            </span>
          </div>,
          document.body
        )}
      {editing ? (
        <div className="clock">
          <span className="mute">{t('Edycja treningu')}</span>
          <span className="small">{fmtDateLong(new Date(draft.startedAt).toISOString())}</span>
        </div>
      ) : (
        <div className="clock">
          <span className="mute">{t('Czas treningu')}</span>
          <span className="timer">{mmss(elapsed)}</span>
        </div>
      )}

      <input
        className="wo-name"
        value={draft.name || ''}
        onChange={(e) => setDraft({ ...draft, name: e.target.value.slice(0, 60) })}
        placeholder={t('Nazwa treningu (opcjonalnie)')}
        aria-label={t('Nazwa treningu')}
        maxLength={60}
      />

      {draft.pendingFinish && (
        <div className="card net-wait" role="status">
          <b>{t('Czeka na internet')}</b>
          <p className="mute small" style={{ margin: 'var(--sp-2) 0 var(--sp-5)' }}>
            {t('Trening jest bezpieczny w telefonie i zapisze się sam, gdy wróci zasięg. Możesz zamknąć aplikację.')}
          </p>
          <button className="btn small primary" onClick={() => finish()} disabled={saving}>
            {saving ? t('Zapisuję…') : t('Spróbuj teraz')}
          </button>
        </div>
      )}

      {setsMode && !tipSeen && items.some((it) => it.lastSets?.length) && (
        <div className="card first-tip">
          <b>{t('Jak działa podpowiedź')}</b>
          <p className="small" style={{ margin: 'var(--sp-3) 0 var(--sp-5)' }}>
            {t('Szare liczby w polach to cel na dziś: ostatnio +1 powtórzenie, najsilniejsza seria na górze. Dodatkowa seria bierze cel z niedawnego treningu, w którym serii było więcej, a jak takiego nie ma, tyle co ostatnio najsłabsza. Ptaszek przepisuje cel do serii, wpisanie liczby go zastępuje. Zegar przy ćwiczeniu pokazuje wartości z poprzedniego treningu.')}
          </p>
          <p className="mute small" style={{ margin: '0 0 var(--sp-5)' }}>
            {t('Pokaże się tylko raz. Opis znajdziesz potem w Profil → Trening → „?” przy podpowiedzi.')}
          </p>
          <button
            className="btn small primary"
            onClick={() => {
              try {
                localStorage.setItem('silownia_tip_seen', '1');
              } catch {}
              setTipSeen(true);
              supabase.auth.updateUser({ data: { tip_seen: true } }).catch(() => {});
            }}
          >
            {t('Rozumiem')}
          </button>
        </div>
      )}

      {items.length === 0 && (
        <div className="card center-text">
          <p className="mute" style={{ margin: 0 }}>
            {t('Dodaj pierwsze ćwiczenie.')}
          </p>
        </div>
      )}

      {items.map((it, i) => (
        <div className={`card ${dragging === i ? 'dragging' : ''} ${it.group != null ? 'in-ss' : ''} ${it.group != null && items[i - 1]?.group !== it.group ? 'ss-first' : ''} ${it.group != null && items[i + 1]?.group !== it.group ? 'ss-last' : ''}`} key={it.key || i} ref={(el) => (cardRefs.current[i] = el)}>
          <div className="ex-head">
            {items.length > 1 && (
              <button
                className="drag-handle"
                aria-label={t('Przeciągnij, żeby przenieść {name}', { name: exName(it.exercise) })}
                onPointerDown={(e) => startDrag(e, i)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && i > 0) moveItem(i, i - 1);
                  if (e.key === 'ArrowDown' && i < items.length - 1) moveItem(i, i + 1);
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 8h14M5 12h14M5 16h14" />
                </svg>
              </button>
            )}
            <h3
              className={allDone(it) ? 'ex-toggle' : ''}
              onClick={allDone(it) ? () => setItem(i, { open: isCollapsed(it) }) : undefined}
            >
              {ssTag(i) && <span className="ss-tag">{ssTag(i)}</span>}
              <ExThumb ex={it.exercise} size={32} />
              {exName(it.exercise)}
              {isUni(it) && <span className="uni-tag">{t('unilateralnie')}</span>}
              {ratioOf(it) > 1 && <span className="ratio-badge">{ratioOf(it)}:1</span>}
              {it.shared && (
                <span className="shared-wrap">
                  <span className="shared-tag">{t('udostępnione')}</span>
                  <label className="cam-btn" aria-label={photos[it.key] || it.photo_path ? t('Zmień zdjęcie ćwiczenia') : t('Dodaj zdjęcie do ćwiczenia')}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" />
                      <circle cx="12" cy="13" r="3.6" />
                    </svg>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        pickPhoto(it.key, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </span>
              )}
            </h3>
            <div className="menu-wrap">
              <button
                className="dots"
                onClick={() => setMenu(menu === i ? null : i)}
                aria-label={t('Więcej opcji ćwiczenia')}
                aria-expanded={menu === i}
              >
                ⋯
              </button>
              {menu === i && (
                <div className="menu" role="menu">
                  <button
                    role="menuitemcheckbox"
                    aria-checked={Boolean(it.shared)}
                    onClick={() => {
                      setItem(i, { shared: !it.shared });
                      setMenu(null);
                    }}
                  >
                    {it.shared ? t('✓ Udostępnione ekipie (cofnij)') : t('Udostępnij ćwiczenie ekipie')}
                  </button>
                  <button
                    role="menuitemcheckbox"
                    aria-checked={isUni(it)}
                    onClick={() => {
                      setItem(i, { unilateral: !isUni(it) });
                      setMenu(null);
                    }}
                  >
                    {isUni(it) ? t('✓ Unilateralnie (cofnij)') : t('Unilateralnie')}
                  </button>
                  {hasPulley(it.exercise) && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(null);
                        setPulleyFor(i);
                      }}
                    >
                      {t('Układ bloczków')}: {ratioOf(it)}:1
                    </button>
                  )}
                  {it.group == null ? (
                    items.length > 1 && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          setMenu(null);
                          setPickSuper([i]);
                        }}
                      >
                        {t('Superseria…')}
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        role="menuitem"
                        disabled={items[i - 1]?.group !== it.group}
                        onClick={() => {
                          setMenu(null);
                          moveItem(i, i - 1);
                        }}
                      >
                        {t('Wykonaj wcześniej')}
                      </button>
                      <button
                        role="menuitem"
                        disabled={items[i + 1]?.group !== it.group}
                        onClick={() => {
                          setMenu(null);
                          moveItem(i, i + 1);
                        }}
                      >
                        {t('Wykonaj później')}
                      </button>
                      <button
                        role="menuitem"
                        onClick={() => {
                          setMenu(null);
                          ungroup(it.group);
                        }}
                      >
                        {t('Rozłącz superserię')}
                      </button>
                    </>
                  )}
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      setSwapFor(i);
                      setPicking(true);
                    }}
                  >
                    {t('Zamień ćwiczenie')}
                  </button>
                  {!isCardio(it.exercise) && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenu(null);
                        setBusyFor(i);
                      }}
                    >
                      {t('Zajęte? Zamiennik')}
                    </button>
                  )}
                  <button
                    role="menuitem"
                    className="danger-text"
                    onClick={async () => {
                      setMenu(null);
                      if (await confirmDialog(t('Usunąć {name} z treningu?', { name: exName(it.exercise) }), { ok: t('Usuń'), danger: true })) removeExercise(i);
                    }}
                  >
                    {t('Usuń ćwiczenie')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {isCollapsed(it) ? (
            <button className="ex-collapsed" onClick={() => setItem(i, { open: true })} aria-label={`${t('Rozwiń')} ${exName(it.exercise)}`}>
              {((work, pr) => (
                <>
                  <span className={`exc-badge ${pr ? 'pr' : ''}`} aria-hidden="true">
                    {pr ? <Icon name="trophy" size={18} /> : <span className="exc-ok">✓</span>}
                  </span>
                  <span className="exc-txt">
                    {tp(work.length, 'seria', 'serie', 'serii').replace(/^/, `${work.length} `)}
                    {' · '}
                    {/* ten sam ciężar we wszystkich seriach: „30 kg × 7, 7, 6”; różne: „30×7, 32,5×6” */}
                    {new Set(work.map((x) => String(x.weight || 0))).size === 1
                      ? `${work[0]?.weight || 0} kg × ${work.map((x) => x.reps || 0).join(', ')}`
                      : work.map((x) => `${x.weight || 0}×${x.reps || 0}`).join(', ')}
                    {pr && <span className="exc-pr"> · {t('rekord')}</span>}
                  </span>
                  <Chevron dir="down" className="mute" />
                </>
              ))(
                it.sets.filter((x) => !x.warm),
                it.sets.some((x, j) => !x.warm && x.done && prSets.has(`${i}:${j}`))
              )}
            </button>
          ) : (
          <>
          <textarea
            className="note"
            rows={1}
            ref={autoGrow}
            value={it.note || ''}
            onChange={(e) => setItem(i, { note: e.target.value })}
            placeholder={t('Notatka (ustawienia, jak poszło)')}
            aria-label={t('Notatka do ćwiczenia {name}', { name: exName(it.exercise) })}
          />
          {(photos[it.key] || it.photo_path) && (
            <div className="photo-pending">
              {photos[it.key] ? <img src={photos[it.key].url} alt="" /> : <span className="mute small">{t('zdjęcie dodane wcześniej')}</span>}
              <button
                className="x"
                onClick={() => (photos[it.key] ? dropPhoto(it.key) : setItem(i, { photo_path: '' }))}
                aria-label={t('Usuń zdjęcie ćwiczenia')}
              >
                ×
              </button>
            </div>
          )}

          {(() => {
            if (setsMode) {
              if (isCardio(it.exercise) || !it.lastSets?.length) return null;
              const r = weekRir;
              const one = (x) => (me.effortMode === 'rir' ? x : 10 - x);
              return (
                <div className="weight-tip with-clock">
                  <button
                    className={`tip-clock ${it.showLast ? 'on' : ''}`}
                    onClick={() => setItem(i, { showLast: !it.showLast })}
                    aria-pressed={!!it.showLast}
                    aria-label={it.showLast ? t('Pokaż podpowiedź') : t('Pokaż ostatni trening')}
                    title={it.showLast ? t('Pokaż podpowiedź') : t('Pokaż ostatni trening')}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                  </button>
                  {it.showLast ? t('Wartości z poprzedniego treningu') : t('Podpowiedź: +1 powt.')}
                  {!it.showLast && rangeOf(it) ? <span className="mute"> · {t('zakres {a}–{b}', { a: rangeOf(it).min, b: rangeOf(it).max })}</span> : null}
                  {!it.showLast && r ? <span className="mute"> · {me.effortMode === 'rir' ? 'RIR' : 'RPE'} {r.last !== r.all ? `${one(r.all)}/${one(r.last)}` : one(r.all)} {t('w tym tygodniu')}</span> : null}
                </div>
              );
            }
            const tip = tipOf(it);
            if (!tip) return null;
            const r = tip.rir || (weekRir && tip.why !== 'easy' && tip.why !== 'hard' ? weekRir : null);
            const one = (x) => (me.effortMode === 'rir' ? x : 10 - x);
            const eff = r ? `${me.effortMode === 'rir' ? 'RIR' : 'RPE'} ${r.last !== r.all ? `${one(r.all)}/${one(r.last)}` : one(r.all)}` : '';
            const why =
              tip.why === 'range'
                ? tip.up
                  ? t('górna granica zakresu → {n} powt.', { n: tip.reps })
                  : t('celuj w {n} powt.', { n: tip.reps })
                : tip.why === 'rir'
                  ? t('{n} powt. jak ostatnio', { n: tip.reps })
                  : tip.up
                    ? t('ostatnio lekko')
                    : t('ostatnio ciężko');
            return (
              <div className={`weight-tip accent ${tip.up ? 'up' : ''}`}>
                {tip.up ? t('Spróbuj {kg} kg', { kg: fmt(tip.kg) }) : tip.down ? t('Zejdź do {kg} kg', { kg: fmt(tip.kg) }) : t('Zostań przy {kg} kg', { kg: fmt(tip.kg) })}
                <span className="mute">
                  {' '}
                  · {why}
                  {eff && ` · ${eff} ${t('w tym tygodniu')}`}
                </span>
              </div>
            );
          })()}

          {isCardio(it.exercise) ? (
            <>
              <div className="set-head cardio">
                <span>{t('Seria')}</span>
                <span>{t('min')}</span>
                <span>km</span>
                <span>kcal</span>
                <span>{t('tętno')}</span>
                <span />
                <span />
              </div>
              {it.sets.map((s, j) => (
                <div className={`set-row cardio ${s.done ? 'done' : ''}`} key={j}>
                  <span className="setnum">{j + 1}</span>
                  {[
                    ['dur', 'decimal', t('Czas (min)')],
                    ['km', 'decimal', t('Dystans (km)')],
                    ['kcal', 'numeric', t('Kalorie')],
                    ['hr', 'numeric', t('Średnie tętno')],
                  ].map(([k, mode, label]) => (
                    <input key={k} inputMode={mode} value={s[k] || ''} onChange={(e) => setField(i, j, k, e.target.value)} placeholder="–" aria-label={label} />
                  ))}
                  <button className={`check ${s.done ? 'on' : ''}`} onClick={() => setField(i, j, 'done', !s.done)} aria-label={s.done ? t('Cofnij odhaczenie serii') : t('Odhacz serię')}>
                    <CheckIcon />
                  </button>
                  <button className="x" onClick={() => removeSet(i, j)} aria-label={t('Usuń serię')}>
                    ×
                  </button>
                </div>
              ))}
            </>
          ) : (
          <>
          <DumbbellHint ex={it.exercise} />
          <div className="set-head">
            <span>{t('Seria')}</span>
            <span title={isBodyweight(it.exercise) ? t('Obciążenie dodatkowe (do masy ciała)') : ratioOf(it) > 1 ? t('Ciężar na stosie') : undefined}>{isBodyweight(it.exercise) ? '+kg' : ratioOf(it) > 1 ? t('kg (stos)') : 'kg'}</span>
            <span>{t('Powt.')}</span>
            <span>{effortName(mode)}</span>
            <span />
            <span />
          </div>

          {it.sets.map((s0, j) => ((s) => (
            <Fragment key={j}>
            <div className={`set-row ${s.done ? 'done' : ''}`}>
              <button
                className={`setnum ${s.warm ? 'warm' : ''} ${s.done && !s.warm && prSets.has(`${i}:${j}`) ? 'pr' : ''}`}
                onClick={() => setField(i, j, 'warm', !s.warm)}
                aria-label={s.warm ? t('Seria rozgrzewkowa, kliknij by zmienić na zwykłą') : t('Zwykła seria, kliknij by oznaczyć jako rozgrzewkową')}
              >
                {s.warm ? 'R' : j + 1}
                {s.done && !s.warm && prSets.has(`${i}:${j}`) && <Icon name="trophy" size={18} />}
              </button>
              <input
                inputMode="decimal"
                maxLength={7}
                value={s.weight}
                onChange={(e) => setField(i, j, 'weight', e.target.value)}
                placeholder={s.hint?.weight || '0'}
                className={!s.weight && s.hint?.weight ? 'hinted' : ''}
                aria-label={t('Ciężar (kg)')}
                onFocus={() => it.exercise?.equipment === 'sztanga' && setPlateAt({ i, j })}
                onBlur={() => setPlateAt(null)}
              />
              <input
                inputMode="numeric"
                value={s.reps}
                onChange={(e) => setField(i, j, 'reps', e.target.value)}
                placeholder={s.hint?.reps || '0'}
                className={!s.reps && s.hint?.reps ? 'hinted' : ''}
                aria-label={t('Powtórzenia')}
              />
              {manual ? (
                <input
                  className={`rpe ${rpeValue(s.rpe) === null && !s.rpeRaw && rpeValue(s.hint?.rpe) !== null ? 'hinted' : ''}`}
                  inputMode="decimal"
                  value={s.rpeRaw ?? (rpeValue(s.rpe) === null ? '' : effortText(rpeValue(s.rpe), mode))}
                  onChange={(e) => setSetFields(i, j, { rpeRaw: e.target.value, rpe: parseEffort(e.target.value, mode) })}
                  onBlur={() => setSetFields(i, j, { rpeRaw: undefined })}
                  placeholder={rpeValue(s.hint?.rpe) !== null ? effortText(rpeValue(s.hint.rpe), mode) : '–'}
                  aria-label={`${effortName(mode)} serii (${mode === 'rir' ? '0–4' : '6–10'})`}
                />
              ) : (
              <Select
                compact
                className="rpe"
                value={rpeValue(s.rpe) === null ? '' : String(rpeValue(s.rpe))}
                onChange={(v) => setSetFields(i, j, { rpe: v })}
                hint={rpeValue(s.hint?.rpe) !== null ? effortText(rpeValue(s.hint.rpe), mode) : ''}
                label={`${effortName(mode)} serii`}
                options={[{ value: '', label: '–' }, ...RPE_VALUES.map((v) => ({ value: String(v), label: effortText(v, mode) }))]}
              />
              )}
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
            {plateAt?.i === i && plateAt?.j === j && <PlateBar kg={parseNum(s.weight || s.hint?.weight)} bar={me.barKg ?? 20} micro={Number(me.plateStep) === 1} />}
            </Fragment>
          ))({ ...s0, hint: shownHint(it, j, s0) }))}

          </>
          )}
          {ratioOf(it) > 1 && (
            <p className="mute small" style={{ margin: 'var(--sp-3) 0 0' }}>
              {t('Układ {r}:1: w polu kg wpisujesz ciężar ze stosu, na uchwycie jest idealnie {r} razy mniej.', { r: ratioOf(it) })}
            </p>
          )}
          <button className="add-set" onClick={() => addSet(i)}>
            {t('+ Dodaj serię')}
          </button>
          </>
          )}
        </div>
      ))}

      <button className="btn block" onClick={() => setPicking(true)} style={{ marginBottom: 'var(--sp-5)' }}>
        {t('+ Dodaj ćwiczenie')}
      </button>
      {items.filter((x) => x.group == null).length > 1 && (
        <button className="btn block" onClick={() => (setSuperErr(false), setPickSuper([]))} style={{ marginBottom: 'var(--sp-5)' }}>
          {t('Połącz w superserię')}
        </button>
      )}

      <ShareBox
        profiles={profiles}
        me={me}
        value={share}
        onChange={setShare}
        crews={crews}
        photo={photos.workout?.url || (draft.photo_path ? 'saved' : null)}
        onPhoto={(f) => pickPhoto('workout', f)}
        onDropPhoto={() => (photos.workout ? dropPhoto('workout') : setDraft({ ...draft, photo_path: null }))}
        note={draft.note}
        onNote={(v) => setDraft({ ...draft, note: v })}
      />

      {err && <p className="err">{err}</p>}

      <button ref={finishRef} className="btn primary block" onClick={finish} disabled={saving}>
        {saving ? t('Zapisuję…') : editing ? t('Zapisz zmiany') : t('Zakończ trening')}
      </button>
      <button className="btn danger block" onClick={cancel} style={{ marginTop: 'var(--sp-4)' }}>
        {editing ? t('Anuluj edycję') : t('Porzuć trening')}
      </button>

      {rest && <div className="rest-gap" aria-hidden="true" />}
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

      {pulleyFor !== null && items[pulleyFor] && (() => {
        const it = items[pulleyFor];
        return (
          <div className="dialog-back" onClick={() => setPulleyFor(null)}>
            <div className="dialog pulley-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Układ bloczków')}>
              <div className="row between" style={{ marginBottom: 'var(--sp-5)' }}>
                <b>{t('Układ bloczków')}</b>
                <button className="btn small" onClick={() => setPulleyFor(null)}>
                  {t('Gotowe')}
                </button>
              </div>
              <div className="chips" style={{ margin: '0 0 var(--sp-5)' }}>
                {RATIOS.map((n) => (
                  <button key={n} className={`chip ${ratioOf(it) === n ? 'on' : ''}`} onClick={() => setItem(pulleyFor, { ratio: n })}>
                    {n}:1
                  </button>
                ))}
              </div>
              <Info short={t('Domyślnie 1:1 (jedna linka).')}>
                {t('Układ N:1 mówi, ile razy linka przechodzi przez bloczki. W polu kg zawsze wpisujesz ciężar ze stosu, a na uchwycie czujesz N razy mniej: przy 20 kg na stosie 1:1 = 20 kg, 2:1 = 10 kg, 3:1 ≈ 6,7 kg, 4:1 = 5 kg (bez uwzględnienia tarcia). Do rekordów, wykresów, objętości i poziomu aplikacja liczy ten mniejszy ciężar.')}
              </Info>
            </div>
          </div>
        );
      })()}

      {pickSuper !== null && createPortal(
        <div className="sheet-back" onClick={() => setPickSuper(null)}>
          <div className="sheet sheet-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Superseria')}>
            <div className="row between" style={{ marginBottom: 'var(--sp-3)' }}>
              <h3 style={{ margin: 0 }}>{t('Superseria')}</h3>
              <button className="btn small" onClick={() => setPickSuper(null)}>
                {t('Anuluj')}
              </button>
            </div>
            <p className="mute small" style={{ margin: '0 0 var(--sp-5)' }}>
              {t('Wybierz co najmniej dwa ćwiczenia w kolejności, w jakiej je wykonujesz. Kolejność możesz potem zmienić w menu ⋯.')}
            </p>
            <div className="sheet-list">
            {items.map((x, k) =>
              x.group != null ? null : (
                <button
                  key={x.key || k}
                  className={`pick-row ${pickSuper.includes(k) ? 'on' : ''}`}
                  onClick={() => setPickSuper(pickSuper.includes(k) ? pickSuper.filter((n) => n !== k) : [...pickSuper, k])}
                >
                  <span className="pick-num">{pickSuper.includes(k) ? pickSuper.indexOf(k) + 1 : ''}</span>
                  <ExThumb ex={x.exercise} size={32} />
                  {exName(x.exercise)}
                </button>
              )
            )}
            </div>
            {superErr && pickSuper.length < 2 && <p className="err">{t('Zaznacz co najmniej 2 ćwiczenia.')}</p>}
            <button className="btn primary block" style={{ marginTop: 'var(--sp-5)', flex: 'none' }} onClick={() => (pickSuper.length < 2 ? (shakeLast(), setSuperErr(true)) : makeSuperset(pickSuper))}>
              {t('Gotowe')}
            </button>
          </div>
        </div>,
        document.body
      )}

      {busyFor !== null && items[busyFor] && (
        <BusyMachine
          me={me}
          current={items[busyFor].exercise}
          taken={items.map((x) => x.exercise.id)}
          onClose={() => setBusyFor(null)}
          onPick={(ex) => {
            const i = busyFor;
            setBusyFor(null);
            swapExercise(i, ex);
          }}
        />
      )}

      {picking && (
        <div className="modal">
          <div className="modal-head">
            <span>{swapFor != null ? t('Zamień na') : t('Wybierz ćwiczenie')}</span>
            <button
              className="btn small"
              onClick={() => {
                setPicking(false);
                setSwapFor(null);
              }}
            >
              {t('Zamknij')}
            </button>
          </div>
          <div className="modal-body">
            <Exercises me={me} pick onPick={(ex) => (swapFor != null ? swapExercise(swapFor, ex) : addExercise(ex))} />
          </div>
        </div>
      )}
    </>
  );
}

// Kalkulator talerzy pod serią sztangi: co założyć na każdą stronę, liczby w kolorach talerzy
function PlateBar({ kg, bar, micro }) {
  const { t } = useI18n();
  const r = platesFor(kg, bar, micro);
  if (!r) return null;
  return (
    <div className="plate-bar" aria-live="polite">
      <div className="mute small">{t('Na każdą stronę (gryf {b} kg)', { b: fmt(bar, 1) })}</div>
      {r.left < 0 ? (
        <div className="small">{t('lżej niż gryf')}</div>
      ) : r.side.length === 0 ? (
        <div className="small">{t('sam gryf')}</div>
      ) : (
        <div className="plate-row">
          <span className="plate-sleeve" aria-hidden="true">
            {r.side.map((p, k) => (
              <span key={k} className="plate-g" style={{ background: p.bg, height: `${Math.max(36, Math.min(100, (p.kg / 25) * 100))}%` }} />
            ))}
          </span>
          <span className="plate-chips">
            {r.side.map((p, k) => (
              <span key={k} className="plate-chip" style={{ background: p.bg, color: p.fg }}>
                {fmt(p.kg, 2)}
              </span>
            ))}
          </span>
        </div>
      )}
      {r.left > 0.001 && <div className="mute small">{t('brakuje {n} kg na stronę', { n: fmt(r.left, 2) })}</div>}
    </div>
  );
}
