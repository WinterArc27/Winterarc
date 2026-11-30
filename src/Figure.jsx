import { useEffect, useRef } from 'react';
import { LEVELS } from './levels';
import { tt } from './i18n';

// Sylwetka z obrazków właściciela (public/body): pięć postaci od Nowicjusza do Boga, przód i tył.
// Do każdej postaci jest mapa partii (*_map.png): kanał czerwony w mapie = numer partii.
// Na canvasie kolorujemy partie kolorem ich poziomu, zachowując cienie i linie mięśni z obrazka.
const GROUPS = ['Klatka', 'Plecy', 'Barki', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch', 'Czworogłowe', 'Dwugłowe uda', 'Pośladki', 'Łydki'];
// wersje HD (3× większe, tools/mapy/hd.py), żeby na telefonie nie było widać pikseli
const W = 990;
const H = 1671;
const groupAt = (r) => {
  const i = Math.round((r - 10) / 20);
  return i >= 0 && i < GROUPS.length ? GROUPS[i] : null;
};

const cache = {};
function loadPair(key) {
  if (!cache[key]) {
    const load = (src) =>
      new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = src;
      });
    cache[key] = Promise.all([load(`/body/hd/${key}.webp`), load(`/body/hd/${key}_map.png`)]).then(([base, map]) => {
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

export default function Figure({ level = 1, side = 'front', sex, levels, onPick, picked, className = '' }) {
  const ref = useRef(null);
  const data = useRef(null);
  // kobiety: osobny zestaw obrazków (wfront/wback)
  const key = `${sex === 'k' ? 'w' : ''}${side}${Math.max(0, Math.min(4, level)) + 1}`;
  const colorKey = GROUPS.map((g) => levels?.[g]?.level ?? -1).join(',');

  useEffect(() => {
    let alive = true;
    loadPair(key).then((d) => {
      if (!alive || !ref.current) return;
      data.current = d;
      const out = new ImageData(new Uint8ClampedArray(d.base.data), W, H);
      const o = out.data;
      const mp = d.map.data;
      const cols = {};
      for (const g of GROUPS) {
        const l = levels?.[g]?.level ?? -1;
        cols[g] = l >= 0 ? hex(LEVELS[l].color) : null;
      }
      for (let i = 0; i < o.length; i += 4) {
        if (mp[i + 3] < 128) continue;
        const g = groupAt(mp[i]);
        const c = g && cols[g];
        if (!c) continue;
        // Kolor poziomu na mięśniu, a ciemne linie między mięśniami z obrazka zostają prawie czarne,
        // żeby było widać separację (jak na wzorze właściciela). Jasne miejsca dostają lekki połysk.
        const L = o[i];
        const tt = Math.max(0, Math.min(1, (L - 18) / 40));
        let k = 0.06 + 0.94 * tt * tt * (3 - 2 * tt) + Math.max(0, L - 58) / 150;
        if (picked && g === picked) k = Math.min(1.6, k * 1.25);
        o[i] = c[0] * k;
        o[i + 1] = c[1] * k;
        o[i + 2] = c[2] * k;
      }
      ref.current.getContext('2d').putImageData(out, 0, 0);
    });
    return () => {
      alive = false;
    };
  }, [key, colorKey, picked]);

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
