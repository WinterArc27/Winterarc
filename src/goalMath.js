import { e1rm, effectiveReps } from './lib';

const DAY = 86400000;

// Szac. max odpowiadający celowi (ciężar × powtórzenia, jak wszędzie Epley; 1 powtórzenie = sam ciężar).
export const goalE = (g) => (Number(g.target_reps) === 1 ? Number(g.target_kg) : Number(g.target_kg) * (1 + Number(g.target_reps) / 30));

// Treningi z danym ćwiczeniem: najlepszy szac. max (ciężar jak wpisany w serii) i czy któraś seria spełniła cel.
export function goalSessions(history, g) {
  const out = [];
  const from = new Date(g.created_at).getTime();
  for (const w of history || []) {
    const t = new Date(w.started_at).getTime();
    for (const we of w.workout_exercises || []) {
      if (we.exercise_id !== g.exercise_id) continue;
      let e = 0;
      let hit = false;
      for (const s of we.sets || []) {
        if (s.is_warmup) continue;
        e = Math.max(e, e1rm(s.weight_kg, s.reps, s.rpe));
        if (Number(s.weight_kg) >= Number(g.target_kg) && effectiveReps(s.reps, s.rpe) >= Number(g.target_reps)) hit = true;
      }
      if (e > 0) out.push({ t, e, hit: hit && t >= from });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

// standardowy rozkład normalny (przybliżenie funkcji błędu)
function cdf(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

// Prognoza: prosta trendu z ostatnich 8 tygodni (min. 3 treningi z odstępem co najmniej 2 tygodni).
export function forecast(g, sessions, now = Date.now()) {
  const target = goalE(g);
  const cur = sessions.reduce((m, s) => Math.max(m, s.e), 0);
  const first = sessions.length ? sessions[0].e : 0;
  const before = sessions.filter((s) => s.t < new Date(g.created_at).getTime()).reduce((m, s) => Math.max(m, s.e), 0);
  const start = before || first || cur;
  const end = new Date(`${g.deadline}T23:59:59`).getTime();
  const left = (end - now) / DAY;
  const progress = target > start ? Math.max(0, Math.min(1, (cur - start) / (target - start))) : cur >= target ? 1 : 0;
  const res = { target, cur, start, left, progress, achieved: sessions.some((s) => s.hit), hitAt: sessions.find((s) => s.hit)?.t || null, ok: false };
  const recent = sessions.filter((s) => s.t >= now - 56 * DAY);
  if (recent.length < 3 || recent[recent.length - 1].t - recent[0].t < 14 * DAY) return res;
  const xs = recent.map((s) => (s.t - now) / DAY);
  const ys = recent.map((s) => s.e);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1;
  const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
  const a0 = my - b * mx;
  const sse = xs.reduce((a, x, i) => a + (ys[i] - (a0 + b * x)) ** 2, 0);
  const sigma = Math.max(Math.sqrt(sse / Math.max(1, n - 2)), my * 0.015);
  const xd = Math.max(0, left);
  const pred = Math.max(cur, a0 + b * xd);
  const sd = sigma * Math.sqrt(1 + 1 / n + (xd - mx) ** 2 / sxx);
  const p = left <= 0 ? (cur >= target ? 1 : 0) : cdf((pred - target) / sd);
  return { ...res, ok: true, slope: b * 7, need: left > 0 ? (target - cur) / (left / 7) : 0, pred, p };
}

export const chanceLabel = (p) => (p < 0.2 ? 'mało prawdopodobne' : p < 0.45 ? 'raczej nie' : p < 0.65 ? 'pół na pół' : p < 0.85 ? 'raczej tak' : 'realne');
