import { e1rm, setLoad, MUSCLES, isCardio } from './lib';
import { LEVELS, groupLevels, progressScore, rankScore, levelOfScore } from './levels';
import { weekStart, addDays, dayKey, volumeOfW } from './socialData';
import { computeBadges, newBadges } from './badges';

// Podsumowanie roku (Wrapped): liczby z jednego roku kalendarzowego jednej osoby.
// Karty bez danych zwracają null/0, ekran je pomija.

function bestOf(w, we) {
  let b = 0;
  for (const s of we.sets || []) if (!s.is_warmup) b = Math.max(b, e1rm(setLoad(s, we.exercises, w._bw), s.reps, s.rpe));
  return b;
}
const workSets = (w) =>
  (w.workout_exercises || []).flatMap((we) => (we.sets || []).filter((s) => !s.is_warmup && ((Number(s.reps) || 0) > 0 || (Number(s.duration_sec) || 0) > 0)).map((s) => ({ s, we })));

export function computeWrapped(workouts, profiles, uid, year, reactions = []) {
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  const endMs = Math.min(end.getTime(), Date.now());
  const mine = workouts.filter((w) => w.user_id === uid); // od najstarszego
  const ys = mine.filter((w) => {
    const t = new Date(w.started_at);
    return t >= start && t < end;
  });
  if (!ys.length) return null;
  const person = profiles.find((p) => p.id === uid);
  const bw = Number(person?.body_weight_kg) || 0;
  const sex = person?.sex;

  // liczby
  let sets = 0;
  let kg = 0;
  let cardioSec = 0;
  const groupSets = {};
  const exCount = {};
  for (const w of ys) {
    kg += volumeOfW(w);
    for (const { s, we } of workSets(w)) {
      sets += 1;
      const g = we.exercises?.muscle_group;
      if (g === 'Cardio') cardioSec += Number(s.duration_sec) || 0;
      else if (g) groupSets[g] = (groupSets[g] || 0) + 1;
    }
    for (const we of w.workout_exercises || []) {
      const ex = we.exercises;
      if (!ex?.name || isCardio(ex) || !(we.sets || []).some((s) => !s.is_warmup)) continue;
      const x = (exCount[ex.name] ||= { ex, n: 0 });
      x.n += 1;
    }
  }
  const tons = kg / 1000;

  // rytm: najdłuższa seria tygodni, najlepszy miesiąc, ulubiony dzień tygodnia
  const weeks = [...new Set(ys.map((w) => weekStart(w.started_at).getTime()))].sort((a, b) => a - b);
  let streak = 0, run = 0, prevW = null;
  for (const k of weeks) {
    run = prevW !== null && Math.round((k - prevW) / 864e5) === 7 ? run + 1 : 1;
    prevW = k;
    streak = Math.max(streak, run);
  }
  const months = Array(12).fill(0);
  const days = Array(7).fill(0); // 0 = poniedziałek
  for (const w of ys) {
    const d = new Date(w.started_at);
    months[d.getMonth()] += 1;
    days[(d.getDay() + 6) % 7] += 1;
  }
  const bestMonth = months.indexOf(Math.max(...months));
  const favDay = days.indexOf(Math.max(...days));

  // ulubione
  const totalGroup = Object.values(groupSets).reduce((a, b) => a + b, 0);
  const topGroup = Object.entries(groupSets).sort((a, b) => b[1] - a[1])[0];
  const topEx = Object.values(exCount).sort((a, b) => b.n - a.n)[0];

  // rekordy i największy skok szacowanego maksa
  const prev = {}, base = {}, top = {}, exRef = {};
  let prs = 0;
  for (const w of mine) {
    const inYear = new Date(w.started_at) >= start && new Date(w.started_at) < end;
    for (const we of w.workout_exercises || []) {
      const name = we.exercises?.name;
      if (!name) continue;
      const b = bestOf(w, we);
      if (!b) continue;
      if (inYear) {
        if (prev[name] > 0 && b > prev[name]) prs += 1;
        if (base[name] === undefined) base[name] = prev[name] > 0 ? prev[name] : b;
        top[name] = Math.max(top[name] || 0, b);
        exRef[name] = we.exercises;
      }
      prev[name] = Math.max(prev[name] || 0, b);
    }
  }
  const jump = Object.keys(top)
    .map((n) => ({ ex: exRef[n], from: base[n], to: top[n], d: top[n] - base[n] }))
    .filter((x) => x.d > 0)
    .sort((a, b) => b.d - a.d)[0];

  // sylwetka: wynik 0–100 na początku roku i teraz
  let body = null;
  if (bw) {
    let a = progressScore(groupLevels(workouts, uid, bw, sex, -Infinity, start.getTime()));
    if (a === null) a = progressScore(groupLevels(workouts, uid, bw, sex, -Infinity, new Date(ys[0].started_at).getTime() + 864e5));
    const b = progressScore(groupLevels(workouts, uid, bw, sex, -Infinity, endMs));
    if (a !== null && b !== null) body = { from: a, to: b, lvFrom: levelOfScore(a), lvTo: levelOfScore(b) };
  }

  // ekipa: miejsce w rankingu siły (wynik 0–100 z 6 najlepszych partii), podia, trofea zdobyte w tym roku
  let place = null;
  const ranks = profiles
    .filter((p) => Number(p.body_weight_kg) > 0)
    .map((p) => ({ id: p.id, v: rankScore(groupLevels(workouts, p.id, Number(p.body_weight_kg), p.sex, -Infinity, endMs)) }))
    .filter((r) => r.v !== null)
    .sort((a, b) => b.v - a.v);
  const ri = ranks.findIndex((r) => r.id === uid);
  if (ri >= 0) place = { n: ri + 1, of: ranks.length };
  const rx = (cut) => reactions.filter((r) => !r.created_at || new Date(r.created_at).getTime() < cut);
  const after = computeBadges(workouts, uid, profiles, { reactions: rx(endMs), now: new Date(endMs) });
  const before = computeBadges(workouts.filter((w) => new Date(w.started_at) < start), uid, profiles, { reactions: rx(start.getTime()), now: start });
  const gained = newBadges(before, after);
  const podium = Math.max(0, after.find((b) => b.id === 'podium').value - before.find((b) => b.id === 'podium').value);

  return {
    year,
    name: person?.name || '',
    workouts: ys.length,
    sets,
    tons,
    cardioMin: Math.round(cardioSec / 60),
    streak,
    bestMonth: { m: bestMonth, n: months[bestMonth] },
    favDay,
    topGroup: topGroup ? { g: topGroup[0], pct: Math.round((topGroup[1] / totalGroup) * 100) } : null,
    topEx: topEx ? { ex: topEx.ex, n: topEx.n } : null,
    prs,
    jump: jump || null,
    body,
    place,
    podium,
    trophies: gained.length,
    trophyList: gained.sort((a, b) => b.tier - a.tier).slice(0, 4),
    level: body ? LEVELS[body.lvTo] : null,
  };
}

// karta końcowa 1080×1920 do zapisania i wrzucenia do relacji (rysowana na canvasie)
export async function shareImage(s, { accent = '#b6ff2e', t }) {
  try {
    await Promise.all([document.fonts.load('800 100px "Barlow Condensed"'), document.fonts.load('600 40px "Barlow"')]);
  } catch {
    /* bez czcionek rysujemy czcionką zapasową */
  }
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a0b';
  g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col + a);
    gr.addColorStop(1, col + '00');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  };
  const lv = s.level?.color || accent;
  glow(180, 320, 900, lv, '55');
  glow(960, 1600, 800, accent, '33');
  const disp = (px, w = 800) => `${w} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const body = (px) => `600 ${px}px "Barlow", Arial, sans-serif`;
  // zmniejsza czcionkę, aż tekst zmieści się w szerokości
  const fit = (text, maxW, px, font) => {
    g.font = font(px);
    while (g.measureText(text).width > maxW && px > 20) {
      px -= 2;
      g.font = font(px);
    }
    return px;
  };
  g.textBaseline = 'alphabetic';
  g.fillStyle = accent;
  g.font = disp(54);
  g.letterSpacing = '18px';
  g.fillText('BEYOND', 90, 160);
  g.letterSpacing = '0px';
  g.fillStyle = '#ffffff';
  g.font = disp(430);
  g.fillText(String(s.year), 80, 640);
  g.fillStyle = '#bbbbbb';
  fit(s.name, 900, 52, body);
  g.fillText(s.name, 90, 740);
  const rows = [
    [String(s.workouts), t('treningów')],
    [`${Math.round(s.tons)} t`, t('podniesione łącznie')],
    [String(s.prs), t('rekordów życiowych')],
    [`${s.streak}`, t('tygodni z rzędu')],
  ];
  let y = 960;
  for (const [big, label] of rows) {
    g.fillStyle = accent;
    g.font = disp(150);
    g.fillText(big, 90, y);
    g.fillStyle = '#cccccc';
    fit(label, 520, 44, body);
    g.fillText(label, 480, y - 20);
    y += 180;
  }
  if (s.body && s.level) {
    g.fillStyle = s.level.color;
    g.fillRect(90, 1720, 14, 120);
    g.fillStyle = '#ffffff';
    const lvText = `${t(s.level.name)} · ${s.body.to}/100`;
    fit(lvText, 860, 96, (px) => disp(px));
    g.fillText(lvText, 130, 1795);
    g.fillStyle = '#999999';
    g.font = body(40);
    g.fillText(t('wynik sylwetki'), 130, 1845);
  }
  return c.toDataURL('image/png');
}
