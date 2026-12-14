import { useEffect, useRef, useState } from 'react';
import { LEVELS } from './levels';
import { tt } from './i18n';

// Sylwetka z obrazków właściciela (public/body): pięć postaci od Nowicjusza do Boga, przód i tył.
// Do każdej postaci jest mapa partii (*_map.png): kanał czerwony w mapie = numer partii.
// Na canvasie kolorujemy partie kolorem ich poziomu, zachowując cienie i linie mięśni z obrazka.
export const GROUPS = ['Klatka', 'Plecy', 'Barki', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch', 'Czworogłowe', 'Dwugłowe uda', 'Pośladki', 'Łydki'];
// wersje HD (3× większe, tools/mapy/hd.py), żeby na telefonie nie było widać pikseli
const W = 990;
const H = 1671;
export const groupAt = (r) => {
  const i = Math.round((r - 10) / 20);
  return i >= 0 && i < GROUPS.length ? GROUPS[i] : null;
};

const cache = {};
const painted = new Map();
function loadPair(key) {
  if (!cache[key]) {
    const load = (src) =>
      new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = src;
      });
    cache[key] = Promise.all([load(`/body/hd/${key}.webp`), load(`/body/hd/${key}_map.webp`)]).then(([base, map]) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.drawImage(base, 0, 0, W, H);
      const b = x.getImageData(0, 0, W, H);
      x.clearRect(0, 0, W, H);
      x.drawImage(map, 0, 0, W, H);
      const m = x.getImageData(0, 0, W, H);
      return { base: b, map: m };
    });
  }
  return cache[key];
}

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export default function Figure({ level = 1, side = 'front', sex, levels, onPick, picked, className = '', glow: glowK = 1 }) {
  const ref = useRef(null);
  const data = useRef(null);
  // kobiety: osobny zestaw obrazków (wfront/wback)
  const key = `${sex === 'k' ? 'w' : ''}${side}${Math.max(0, Math.min(4, level)) + 1}`;
  const colorKey = GROUPS.map((g) => levels?.[g]?.level ?? -1).join(',');

  // liczymy obrazek dopiero, gdy sylwetka jest (prawie) na ekranie: otwarcie ekranu z kilkoma sylwetkami
  // nie czeka na te niżej, których jeszcze nie widać
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    if (typeof IntersectionObserver !== 'function') {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    }, { rootMargin: '300px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    if (!seen) return undefined;
    let alive = true;
    loadPair(key).then((d) => {
      if (!alive || !ref.current) return;
      data.current = d;
      // gotowy obrazek z pamięci (ponowne otwarcie ekranu = od razu, bez liczenia pikseli)
      const memoKey = `${key}|${colorKey}|${picked || ''}|${glowK}`;
      const hit = painted.get(memoKey);
      if (hit) {
        ref.current.getContext('2d').putImageData(hit, 0, 0);
        return;
      }
      const out = new ImageData(new Uint8ClampedArray(d.base.data), W, H);
      const o = out.data;
      const mp = d.map.data;
      const cols = {};
      for (const g of GROUPS) {
        const l = levels?.[g]?.level ?? -1;
        cols[g] = l >= 0 ? hex(LEVELS[l].color) : null;
      }
      // Kolor poziomu z bryłą jak na wzorze: cieniowanie mięśnia z mapy (kanał G: środek jaśniejszy,
      // brzegi w cieniu, światło z góry, połysk), a ciemne linie między mięśniami zostają prawie czarne.
      const SW = Math.ceil(W / 4);
      const SH = Math.ceil(H / 4);
      const glow = new Float32Array(SW * SH * 3); // kolory do poświaty (1/4 rozdzielczości)
      for (let i = 0, p = 0; i < o.length; i += 4, p++) {
        if (mp[i + 3] < 128) continue;
        const g = groupAt(mp[i]);
        const c = g && cols[g];
        if (!c) continue;
        const L = o[i];
        const tt = Math.max(0, Math.min(1, (L - 18) / 40));
        let k = (0.06 + 0.94 * tt * tt * (3 - 2 * tt)) * ((mp[i + 1] / 255) * 1.5 || 1);
        if (picked && g === picked) k = Math.min(1.7, k * 1.25);
        o[i] = c[0] * k;
        o[i + 1] = c[1] * k;
        o[i + 2] = c[2] * k;
        const x = p % W;
        const y = (p / W) | 0;
        const q = (((y >> 2) * SW) + (x >> 2)) * 3;
        glow[q] += c[0] / 16;
        glow[q + 1] += c[1] / 16;
        glow[q + 2] += c[2] / 16;
      }
      // rozmycie poświaty (dwa przejścia rozmycia pudełkowego w poziomie i w pionie)
      const blur = (src) => {
        const r = 3;
        const tmp = new Float32Array(src.length);
        for (let y = 0; y < SH; y++)
          for (let x = 0; x < SW; x++)
            for (let ch = 0; ch < 3; ch++) {
              let sum = 0;
              for (let d = -r; d <= r; d++) {
                const xx = Math.min(SW - 1, Math.max(0, x + d));
                sum += src[(y * SW + xx) * 3 + ch];
              }
              tmp[(y * SW + x) * 3 + ch] = sum / (2 * r + 1);
            }
        const dst = new Float32Array(src.length);
        for (let y = 0; y < SH; y++)
          for (let x = 0; x < SW; x++)
            for (let ch = 0; ch < 3; ch++) {
              let sum = 0;
              for (let d = -r; d <= r; d++) {
                const yy = Math.min(SH - 1, Math.max(0, y + d));
                sum += tmp[(yy * SW + x) * 3 + ch];
              }
              dst[(y * SW + x) * 3 + ch] = sum / (2 * r + 1);
            }
        return dst;
      };
      const gl = blur(blur(glow));
      // poświata wokół kolorowych partii: na tle i lekko na szarym ciele
      for (let i = 0, p = 0; i < o.length; i += 4, p++) {
        const colored = mp[i + 3] >= 128 && cols[groupAt(mp[i])];
        if (colored) continue;
        const x = p % W;
        const y = (p / W) | 0;
        const q = (((y >> 2) * SW) + (x >> 2)) * 3;
        if (gl[q] + gl[q + 1] + gl[q + 2] < 0.5) continue; // daleko od kolorowych partii: bez zmian
        const gr = gl[q] * 0.55 * glowK;
        const gg = gl[q + 1] * 0.55 * glowK;
        const gb = gl[q + 2] * 0.55 * glowK;
        const a = o[i + 3] / 255;
        if (a < 1) {
          // tło (przezroczyste): sama poświata, z przezroczystością zależną od jej siły
          const ga = Math.min(1, Math.max(gr, gg, gb) / 255);
          const na = a + ga * (1 - a);
          if (na > 0) {
            o[i] = (o[i] * a + (gr / Math.max(ga, 1e-3)) * ga * (1 - a)) / na;
            o[i + 1] = (o[i + 1] * a + (gg / Math.max(ga, 1e-3)) * ga * (1 - a)) / na;
            o[i + 2] = (o[i + 2] * a + (gb / Math.max(ga, 1e-3)) * ga * (1 - a)) / na;
            o[i + 3] = na * 255;
          }
        } else {
          o[i] = Math.min(255, o[i] + gr * 0.22);
          o[i + 1] = Math.min(255, o[i + 1] + gg * 0.22);
          o[i + 2] = Math.min(255, o[i + 2] + gb * 0.22);
        }
      }
      ref.current.getContext('2d').putImageData(out, 0, 0);
      painted.set(memoKey, out);
      // najwyżej kilka obrazków w pamięci (każdy ok. 6,6 MB)
      if (painted.size > 6) painted.delete(painted.keys().next().value);
    });
    return () => {
      alive = false;
    };
  }, [key, colorKey, picked, glowK, seen]);

  function click(e) {
    if (!onPick || !data.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * W);
    const y = Math.floor(((e.clientY - r.top) / r.height) * H);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    const mp = data.current.map.data;
    if (mp[i + 3] < 128) return;
    const g = groupAt(mp[i]);
    if (g) onPick(g);
  }

  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className={`fg-img ${onPick ? 'pickable' : ''} ${className}`}
      onClick={click}
      role="img"
      aria-label={tt(side === 'front' ? 'Sylwetka z przodu' : 'Sylwetka z tyłu')}
    />
  );
}
