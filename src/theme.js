// Motyw (ciemny / jasny / jak urządzenie) i kolor akcentu.
// Ustawienia są w profilu (profiles.theme, profiles.accent), a kopia w localStorage,
// żeby przy starcie aplikacji nie mignął zły motyw, zanim wczyta się profil.

export const DEFAULT_ACCENT = '#b6ff2e';
const KEY = 'silownia_theme_v1';

const hexToRgb = (hex) => {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!h) return null;
  const n = parseInt(h[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

// względna jasność (WCAG)
const lum = ([r, g, b]) => {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// tło kart (najjaśniejsze, na którym stoi tekst w akcencie), kontrast min. 4,5:1 (czytelny tekst)
const BG = { dark: [48, 48, 50], light: [236, 236, 234] };

// kolor tekstu w akcencie: przyciemniony/rozjaśniony tak, żeby był czytelny na tle
function readableAccent(rgb, mode) {
  const bg = BG[mode];
  const target = mode === 'light' ? [0, 0, 0] : [255, 255, 255];
  let c = rgb;
  for (let t = 0.1; contrast(c, bg) < 4.5 && t <= 1; t += 0.1) c = mix(rgb, target, t);
  return c;
}

// kolor akcentu jako wypełnienie (przyciski, „+”, ptaszki): min. 3:1 względem tła strony (WCAG dla elementów UI).
// Bardzo ciemny akcent (np. bordowy na czarnym tle) zostaje w tym samym odcieniu, ale jaśniejszy, żeby był widoczny.
const PAGE = { dark: [28, 28, 29], light: [244, 244, 241] };
function visibleAccent(rgb, mode) {
  const bg = PAGE[mode];
  if (contrast(rgb, bg) >= 3) return rgb;
  // zmieniamy tylko jasność (HSL), odcień i nasycenie zostają: bordowy → czerwony, nie „brudny róż”
  const [h, sat, l] = toHsl(rgb);
  const dir = mode === 'light' ? -1 : 1;
  let c = rgb;
  for (let L = l; contrast(c, bg) < 3 && L >= 0 && L <= 1; L += 0.02 * dir) c = fromHsl(h, sat, L);
  return c;
}
function toHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, sat, l];
}
function fromHsl(h, sat, l) {
  if (!sat) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

export const resolveMode = (theme) =>
  theme === 'system'
    ? window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light'
      : 'dark'
    : theme === 'light'
    ? 'light'
    : 'dark';

let mql = null;
let current = { theme: 'dark', accent: DEFAULT_ACCENT };

function paint() {
  const mode = resolveMode(current.theme);
  const rgb = visibleAccent(hexToRgb(current.accent) || hexToRgb(DEFAULT_ACCENT), resolveMode(current.theme));
  const root = document.documentElement;
  root.dataset.theme = mode;
  const [r, g, b] = rgb;
  root.style.setProperty('--lime', rgbToHex(rgb));
  root.style.setProperty('--lime-soft', `rgba(${r}, ${g}, ${b}, ${mode === 'light' ? 0.18 : 0.14})`);
  root.style.setProperty('--line-lime', `rgba(${r}, ${g}, ${b}, 0.45)`);
  root.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.3)`);
  root.style.setProperty('--accent-text', rgbToHex(readableAccent(rgb, mode)));
  // tekst na tle akcentu (np. na zielonym przycisku): czarny albo biały, co lepiej widać
  root.style.setProperty('--on-accent', contrast(rgb, [11, 11, 11]) >= contrast(rgb, [255, 255, 255]) ? '#0b0b0b' : '#ffffff');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', mode === 'light' ? '#f4f4f1' : '#1c1c1d');
}

// nakłada motyw; persist = zapamiętaj na tym urządzeniu jako start
export function applyTheme(theme, accent, persist = true) {
  current = { theme: theme || 'dark', accent: hexToRgb(accent) ? accent : DEFAULT_ACCENT };
  paint();
  if (mql) mql.removeEventListener?.('change', paint);
  mql = null;
  if (current.theme === 'system' && window.matchMedia) {
    mql = window.matchMedia('(prefers-color-scheme: light)');
    mql.addEventListener?.('change', paint);
  }
  if (persist) {
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      /* brak localStorage nie psuje działania */
    }
  }
}

// przy starcie: ostatni zapamiętany motyw z tego urządzenia
export function applySavedTheme() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = null;
  }
  applyTheme(saved?.theme || 'dark', saved?.accent || DEFAULT_ACCENT, false);
}

// kilka dobranych akcentów; resztę wybiera się z koła barw
export const ACCENT_PRESETS = ['#b6ff2e', '#3ee0b4', '#5ab8ff', '#9d85ff', '#ff6f8e', '#ffb340'];
