// Sen z próbek Apple Zdrowie → minuty snu na noc. Czysta logika, bez sieci (łatwa do sprawdzenia).
// Daty traktujemy jak czas na zegarku (bez strefy), noc należy do dnia, w którym się wstaje: okno 18:00–18:00.
const MONTHS = ['sty|jan', 'lut|feb', 'mar', 'kwi|apr', 'maj|may', 'cze|jun', 'lip|jul', 'sie|aug', 'wrz|sep', 'paź|paz|oct', 'lis|nov', 'gru|dec'].map((m) => new RegExp(`^(${m})`, 'i'));
const MIN = 6e4;
const DAY = 864e5;

// „2026-12-27T23:41:00+01:00”, „27 gru 2026 o 23:41”, „Dec 27, 2026 at 11:41 PM”, „27.12.2026, 23:41” → ms albo null
export function wall(text) {
  const s = String(text).replace(/[\u202f\u00a0]/g, ' ').trim();
  let y, mo, d;
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/))) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else {
    const word = s.match(/\p{L}{3,}/gu)?.map((w) => MONTHS.findIndex((r) => r.test(w)) + 1).find((n) => n > 0);
    const year = s.match(/\b(20\d{2})\b/);
    const day = s.match(/\b(\d{1,2})\b(?!:)/);
    if (!word || !year || !day) return null;
    [y, mo, d] = [+year[1], word, +day[1]];
  }
  const h = s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!h) return null;
  let hour = +h[1];
  if (h[4]) hour = (hour % 12) + (/pm/i.test(h[4]) ? 12 : 0);
  const t = Date.UTC(y, mo - 1, d, hour, +h[2], +(h[3] || 0));
  return Number.isFinite(t) ? t : null;
}

const AWAKE = /awake|nie śpi|czuwa|obudz|przebudz|wybudz/i;
const BED = /bed|łóż/i;
const list = (v) => (Array.isArray(v) ? v.map(String) : String(v ?? '').split('\n')).map((x) => x.trim()).filter(Boolean);

// { start, end, value } = listy po jednym wpisie w wierszu. Zwraca { nights: { 'RRRR-MM-DD': minuty } } albo { error }.
// Nakładające się wpisy (iPhone + zegarek) liczą się raz; „w łóżku” tylko wtedy, gdy danej nocy nie ma nic lepszego.
export function nightsOf({ start, end, value }) {
  const a = list(start);
  const b = list(end);
  const v = list(value);
  if (!a.length) return { error: 'Brak snu w Zdrowiu z ostatnich dni' };
  if (a.length !== b.length || a.length !== v.length) return { error: `Różna liczba wpisów: start ${a.length}, end ${b.length}, value ${v.length}` };
  const asleep = {};
  const bed = {};
  for (let i = 0; i < a.length; i++) {
    const s = wall(a[i]);
    const e = wall(b[i]);
    if (s === null || e === null) return { error: `Nie rozumiem daty: ${s === null ? a[i] : b[i]}`.slice(0, 120) };
    if (e <= s || e - s > DAY || AWAKE.test(v[i])) continue;
    const day = new Date(s + 6 * 36e5).toISOString().slice(0, 10);
    const to = BED.test(v[i]) ? bed : asleep;
    (to[day] ||= []).push([s, e]);
  }
  const nights = {};
  for (const day of new Set([...Object.keys(asleep), ...Object.keys(bed)])) {
    let total = 0;
    let until = -Infinity;
    for (const [s, e] of (asleep[day] || bed[day]).sort((x, y) => x[0] - y[0])) {
      total += Math.max(0, e - Math.max(s, until));
      until = Math.max(until, e);
    }
    nights[day] = Math.round(total / MIN);
  }
  return { nights };
}
