import { MUSCLES, MAIN_LIFTS, e1rm, setLoad, sexFactor } from './lib';
import { LEVELS, groupLevels, overallLevel } from './levels';
import { weekStart, addDays, volumeOfW, weekChallenge, monthChallenge, challengeTable } from './socialData';

// Trofea (odznaki): 4 poziomy (brąz, srebro, złoto, diament), liczone z historii treningów.
// Nic nie trzeba zapisywać w bazie: wszystko wynika z treningów. Wystawa (3 wybrane) jest w profiles.badge_showcase.
// Wyzwania tygodnia liczymy dopiero od WEEKLY_FROM (wtedy się pojawiły).
const WEEKLY_FROM = new Date(2026, 10, 30);

const LIFT_TIERS = {
  'Wyciskanie sztangi leżąc': [0.75, 1, 1.25, 1.5],
  'Przysiad ze sztangą': [1, 1.5, 2, 2.5],
  'Martwy ciąg': [1.25, 1.75, 2.25, 2.75],
};

// kolejność = kolejność na ekranie; shape/icon wg Medal.jsx
export const BADGES = [
  { id: 'streak', cat: 'Regularność', shape: 'moneta', icon: 'flame', name: 'Seria tygodni', tiers: [4, 12, 26, 52], desc: 'Trenuj {n} tygodni z rzędu', unit: 'tyg.' },
  { id: 'workouts', cat: 'Regularność', shape: 'moneta', icon: 'dumbbell', name: 'Treningi', tiers: [10, 50, 250, 500], desc: 'Zapisz {n} treningów', unit: 'tren.' },
  { id: 'veteran', cat: 'Regularność', shape: 'moneta', icon: 'hourglass', name: 'Weteran', tiers: [3, 6, 12, 24], desc: 'Trenuj z aplikacją {n} miesięcy', unit: 'mies.' },
  { id: 'level', cat: 'Siła', shape: 'tarcza', icon: 'figure', name: 'Poziom sylwetki', tiers: [1, 2, 3, 4], desc: 'Osiągnij poziom sylwetki: {n}', level: true },
  { id: 'bench', cat: 'Siła', shape: 'tarcza', icon: 'bench', name: 'Wyciskanie leżąc', tiers: LIFT_TIERS['Wyciskanie sztangi leżąc'], desc: 'Wyciśnij {n}× masy ciała (szac. max)', unit: '×', dec: 2 },
  { id: 'squat', cat: 'Siła', shape: 'tarcza', icon: 'squat', name: 'Przysiad', tiers: LIFT_TIERS['Przysiad ze sztangą'], desc: 'Przysiad {n}× masy ciała (szac. max)', unit: '×', dec: 2 },
  { id: 'deadlift', cat: 'Siła', shape: 'tarcza', icon: 'deadlift', name: 'Martwy ciąg', tiers: LIFT_TIERS['Martwy ciąg'], desc: 'Martwy ciąg {n}× masy ciała (szac. max)', unit: '×', dec: 2 },
  { id: 'prs', cat: 'Rekordy i objętość', shape: 'hex', icon: 'trophy', name: 'Łowca rekordów', tiers: [10, 50, 150, 400], desc: 'Pobij {n} rekordów życiowych', unit: 'rek.' },
  { id: 'jump', cat: 'Rekordy i objętość', shape: 'hex', icon: 'trend', name: 'Skok formy', tiers: [10, 25, 50, 100], desc: 'Zwiększ szac. max w jednym ćwiczeniu o {n}%', unit: '%' },
  { id: 'tonnage', cat: 'Rekordy i objętość', shape: 'hex', icon: 'plate', name: 'Tonaż', tiers: [10, 100, 500, 1000], desc: 'Podnieś łącznie {n} ton', unit: 't' },
  { id: 'heavy', cat: 'Rekordy i objętość', shape: 'hex', icon: 'bolt', name: 'Ciężki dzień', tiers: [3, 6, 10, 15], desc: 'Zrób {n} ton objętości w jednym treningu', unit: 't', dec: 1 },
  { id: 'cardio', cat: 'Rekordy i objętość', shape: 'hex', icon: 'stopwatch', name: 'Wytrwałość (cardio)', tiers: [5, 25, 75, 200], desc: 'Zrób {n} godzin cardio', unit: 'h', dec: 1 },
  { id: 'wins', cat: 'Ekipa', shape: 'rozeta', icon: 'crown', name: 'Zwycięzca', tiers: [1, 3, 10, 25], desc: 'Wygraj {n} wyzwań ekipy', unit: 'wygr.' },
  { id: 'podium', cat: 'Ekipa', shape: 'rozeta', icon: 'podium', name: 'Na podium', tiers: [3, 10, 25, 50], desc: 'Wejdź na podium wyzwań {n} razy', unit: 'razy' },
  { id: 'cheers', cat: 'Ekipa', shape: 'rozeta', icon: 'heart', name: 'Kibic', tiers: [25, 100, 500, 1000], desc: 'Daj {n} reakcji w ekipie', unit: 'reakcji' },
  { id: 'shared', cat: 'Ekipa', shape: 'rozeta', icon: 'share', name: 'Pokazuję postępy', tiers: [10, 50, 150, 500], desc: 'Udostępnij {n} treningów', unit: 'tren.' },
  { id: 'full', cat: 'Pojedyncze', shape: 'moneta', icon: 'target', name: 'Pełna sylwetka', tiers: [1], single: true, desc: 'Potrenuj wszystkie partie mięśni w jednym tygodniu' },
  { id: 'first', cat: 'Pojedyncze', shape: 'moneta', icon: 'flag', name: 'Pierwszy trening', tiers: [1], single: true, desc: 'Zapisz pierwszy trening' },
];
export const BADGE_CATS = ['Regularność', 'Siła', 'Rekordy i objętość', 'Ekipa', 'Pojedyncze'];

const ts = (x) => new Date(x).getTime();

// daty, kiedy wartość pierwszy raz osiągnęła próg; points = [{t, v}] rosnąco w czasie
function crossDates(points, tiers) {
  let max = -Infinity;
  const runMax = points.map((p) => (max = Math.max(max, p.v), { t: p.t, v: max }));
  return tiers.map((thr) => runMax.find((p) => p.v >= thr)?.t ?? null);
}

function bestE1rm(w, we) {
  let b = 0;
  for (const s of we.sets || []) if (!s.is_warmup) b = Math.max(b, e1rm(setLoad(s, we.exercises, w._bw), s.reps, s.rpe));
  return b;
}

// opts.light = true: bez wyzwań i reakcji (szybkie liczenie, np. w podsumowaniu treningu)
export function computeBadges(workouts, uid, profiles = [], { reactions = [], light = false, now = new Date() } = {}) {
  const mine = workouts.filter((w) => w.user_id === uid); // od najstarszego
  const person = profiles.find((p) => p.id === uid);
  const bw = Number(person?.body_weight_kg) || 0;
  const sex = person?.sex;
  const res = {}; // id -> { value, dates }
  const put = (id, points, value) => {
    const def = BADGES.find((b) => b.id === id);
    res[id] = { value, dates: crossDates(points, def.tiers) };
  };

  // regularność
  {
    const lastOfWeek = new Map();
    for (const w of mine) lastOfWeek.set(weekStart(w.started_at).getTime(), ts(w.started_at));
    const keys = [...lastOfWeek.keys()].sort((a, b) => a - b);
    let run = 0, best = 0, prev = null;
    const pts = [];
    for (const k of keys) {
      run = prev !== null && Math.round((k - prev) / 864e5) === 7 ? run + 1 : 1;
      prev = k;
      best = Math.max(best, run);
      pts.push({ t: lastOfWeek.get(k), v: run });
    }
    put('streak', pts, best);
    put('workouts', mine.map((w, i) => ({ t: ts(w.started_at), v: i + 1 })), mine.length);
    const first = mine[0] ? new Date(mine[0].started_at) : null;
    const months = first ? Math.floor((now - first) / (30.4375 * 864e5)) : 0;
    res.veteran = {
      value: months,
      dates: BADGES.find((b) => b.id === 'veteran').tiers.map((m) => (first && months >= m ? first.getTime() + m * 30.4375 * 864e5 : null)),
    };
    res.first = { value: mine.length ? 1 : 0, dates: [first ? first.getTime() : null] };
  }

  // siła
  {
    let level = 0;
    const dates = [null, null, null, null];
    if (bw && mine.length) {
      const first = new Date(mine[0].started_at);
      const cur = overallLevel(groupLevels(workouts, uid, bw, sex));
      level = Math.max(0, cur);
      // punkty kontrolne co miesiąc: kiedy sylwetka pierwszy raz osiągnęła dany poziom
      if (level >= 1) {
        let d = new Date(first.getFullYear(), first.getMonth() + 1, 1);
        for (let guard = 0; guard < 60 && dates.some((x, i) => i < level && x === null); guard += 1) {
          const T = Math.min(d.getTime(), now.getTime());
          const l = overallLevel(groupLevels(workouts, uid, bw, sex, -Infinity, T));
          for (let k = 1; k <= level; k += 1) if (dates[k - 1] === null && l >= k) dates[k - 1] = T;
          if (T >= now.getTime()) break;
          d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        }
        for (let k = 1; k <= level; k += 1) if (dates[k - 1] === null) dates[k - 1] = now.getTime();
      }
    }
    res.level = { value: level, dates };
    for (const [id, lift] of [['bench', 'Wyciskanie sztangi leżąc'], ['squat', 'Przysiad ze sztangą'], ['deadlift', 'Martwy ciąg']]) {
      const pts = [];
      if (bw)
        for (const w of mine)
          for (const we of w.workout_exercises || [])
            if (we.exercises?.name === lift) {
              const b = bestE1rm(w, we);
              if (b > 0) pts.push({ t: ts(w.started_at), v: (b * sexFactor(sex, lift)) / bw });
            }
      put(id, pts, pts.reduce((a, p) => Math.max(a, p.v), 0));
    }
  }

  // rekordy, skok formy, objętość, cardio
  {
    const prev = {}, first = {};
    let prs = 0, jump = 0, vol = 0, heavy = 0, sec = 0;
    const pPrs = [], pJump = [], pVol = [], pHeavy = [], pCardio = [];
    for (const w of mine) {
      const t = ts(w.started_at);
      for (const we of w.workout_exercises || []) {
        const name = we.exercises?.name;
        if (we.exercises?.muscle_group === 'Cardio') {
          sec += (we.sets || []).filter((s) => !s.is_warmup).reduce((a, s) => a + (Number(s.duration_sec) || 0), 0);
          continue;
        }
        if (!name) continue;
        const b = bestE1rm(w, we);
        if (!b) continue;
        if (prev[name] > 0 && b > prev[name]) {
          prs += 1;
          pPrs.push({ t, v: prs });
        }
        if (first[name] === undefined) first[name] = b;
        else if (b > first[name]) {
          const pct = (b / first[name] - 1) * 100;
          if (pct > jump) {
            jump = pct;
            pJump.push({ t, v: jump });
          }
        }
        prev[name] = Math.max(prev[name] || 0, b);
      }
      const v = volumeOfW(w) / 1000;
      vol += v;
      pVol.push({ t, v: vol });
      if (v > heavy) {
        heavy = v;
        pHeavy.push({ t, v: heavy });
      }
      if (sec) pCardio.push({ t, v: sec / 3600 });
    }
    put('prs', pPrs, prs);
    put('jump', pJump, jump);
    put('tonnage', pVol, vol);
    put('heavy', pHeavy, heavy);
    put('cardio', pCardio, sec / 3600);
  }

  // pełna sylwetka: wszystkie partie w jednym tygodniu
  {
    const weeks = new Map();
    for (const w of mine)
      for (const we of w.workout_exercises || []) {
        const g = we.exercises?.muscle_group;
        if (!g || !MUSCLES.includes(g) || !(we.sets || []).some((s) => !s.is_warmup && (Number(s.reps) || 0) > 0)) continue;
        const k = weekStart(w.started_at).getTime();
        const x = weeks.get(k) || { g: new Set(), t: 0 };
        x.g.add(g);
        x.t = Math.max(x.t, ts(w.started_at));
        weeks.set(k, x);
      }
    const done = [...weeks.values()].filter((x) => x.g.size >= MUSCLES.length).sort((a, b) => a.t - b.t);
    res.full = { value: done.length ? 1 : 0, dates: [done[0]?.t ?? null] };
  }

  // ekipa
  {
    const sh = mine.filter((w) => (w.visibility || 'crew') === 'crew' || (w.visibility === 'selected' && (w.workout_shares || []).length > 0));
    put('shared', sh.map((w, i) => ({ t: ts(w.started_at), v: i + 1 })), sh.length);
    if (light) {
      res.wins = { value: 0, dates: [null, null, null, null] };
      res.podium = res.wins;
      res.cheers = res.wins;
    } else {
      const rx = reactions.filter((r) => r.user_id === uid).sort((a, b) => ts(a.created_at || 0) - ts(b.created_at || 0));
      put('cheers', rx.map((r, i) => ({ t: r.created_at ? ts(r.created_at) : null, v: i + 1 })), rx.length);
      const { wins, podium, pW, pP } = challengeResults(workouts, profiles, uid, now);
      put('wins', pW, wins);
      put('podium', pP, podium);
    }
  }

  return BADGES.map((def) => {
    const { value, dates } = res[def.id];
    const got = def.tiers.filter((thr, i) => value >= thr - 1e-9 || dates[i] != null).length;
    const next = got < def.tiers.length ? def.tiers[got] : null;
    return {
      ...def,
      value,
      dates,
      got, // ile poziomów zdobyto (0–4)
      next,
      frac: next ? Math.max(0, Math.min(1, value / next)) : 1,
      at: got ? dates[got - 1] : null, // kiedy zdobyto najwyższy poziom
    };
  });
}

// wygrane i podia w wyzwaniach tygodnia i miesiąca (zakończone)
function challengeResults(workouts, profiles, uid, now) {
  const ids = new Set(profiles.map((p) => p.id));
  if (!ids.has(uid) || !workouts.length) return { wins: 0, podium: 0, pW: [], pP: [] };
  const firstAny = new Date(workouts[0].started_at);
  const periods = [];
  for (let s = weekStart(Math.max(firstAny.getTime(), WEEKLY_FROM.getTime())); addDays(s, 7) <= now; s = addDays(s, 7)) periods.push(weekChallenge(s));
  for (let m = new Date(firstAny.getFullYear(), firstAny.getMonth(), 1); new Date(m.getFullYear(), m.getMonth() + 1, 1) <= now; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) periods.push(monthChallenge(new Date(m.getFullYear(), m.getMonth(), 15)));
  periods.sort((a, b) => a.end - b.end);
  let wins = 0, podium = 0;
  const pW = [], pP = [];
  for (const ch of periods) {
    const table = challengeTable(workouts, profiles, ch);
    const me = table.find((r) => r.p.id === uid);
    if (!me || !(me.score > 0)) continue;
    if (me.score >= table[0].score) {
      wins += 1;
      pW.push({ t: ch.end.getTime(), v: wins });
    }
    if (table.filter((r) => r.score > me.score).length < 3) {
      podium += 1;
      pP.push({ t: ch.end.getTime(), v: podium });
    }
  }
  return { wins, podium, pW, pP };
}

// które poziomy przybyły: [{ def, tier }] (tier 0–3), dla okienka „Nowe trofeum”
export function newBadges(before, after) {
  const out = [];
  after.forEach((a, i) => {
    for (let k = before[i].got; k < a.got; k += 1) out.push({ ...a, tier: k });
  });
  return out;
}

export const tierText = (def, k) => (def.level ? LEVELS[def.tiers[k]].name : def.tiers[k]);
