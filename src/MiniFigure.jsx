import { useEffect, useRef } from 'react';
import { GROUPS, groupAt } from './Figure';

// Mała sylwetka do kart treningu (Start): partie z treningu w kolorze akcentu, reszta szara.
// Lekka wersja (oryginały 330×557, bez poświaty), żeby lista kilku kart rysowała się szybko.
const W = 330;
const H = 557;
const cache = {};
export function load(key) {
  if (!cache[key]) {
    const img = (src) =>
      new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = src;
      });
    cache[key] = Promise.all([img(`/body/${key}.webp`), img(`/body/${key}_map.webp`)]).then(([b, m]) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.drawImage(b, 0, 0, W, H);
      const base = x.getImageData(0, 0, W, H);
      x.clearRect(0, 0, W, H);
      x.drawImage(m, 0, 0, W, H);
      return { base, map: x.getImageData(0, 0, W, H) };
    });
  }
  return cache[key];
}

const accentRgb = () => {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--lime').trim() || '#b6ff2e';
  const h = v.startsWith('#') && v.length === 7 ? v : '#b6ff2e';
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export default function MiniFigure({ side = 'front', sex, groups = [], color, label, crop = null }) {
  const ref = useRef(null);
  const key = `${sex === 'k' ? 'w' : ''}${side}2`;
  const gk = [...groups].sort().join(',');
  useEffect(() => {
    let alive = true;
    load(key).then((d) => {
      if (!alive || !ref.current) return;
      const out = new ImageData(new Uint8ClampedArray(d.base.data), W, H);
      const o = out.data;
      const mp = d.map.data;
      const c = color ? [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)] : accentRgb();
      const on = new Set(groups.filter((g) => GROUPS.includes(g)));
      const mask = new Uint8ClampedArray(o.length); // trenowane partie (do poświaty)
      for (let i = 0; i < o.length; i += 4) {
        const g = mp[i + 3] < 128 ? null : groupAt(mp[i]);
        if (!g || !on.has(g)) {
          // nietrenowane: przyciemnione, żeby podświetlone partie lepiej odcinały się od tła
          o[i] *= 0.75;
          o[i + 1] *= 0.75;
          o[i + 2] *= 0.75;
          continue;
        }
        // kolor z zachowaniem ciemnych linii między mięśniami, ale jaśniejszy niż wcześniej
        const tt = Math.max(0, Math.min(1, (o[i] - 18) / 40));
        const k = 0.22 + 0.78 * tt * tt * (3 - 2 * tt);
        o[i] = Math.min(255, c[0] * k * 1.1);
        o[i + 1] = Math.min(255, c[1] * k * 1.1);
        o[i + 2] = Math.min(255, c[2] * k * 1.1);
        mask[i] = c[0];
        mask[i + 1] = c[1];
        mask[i + 2] = c[2];
        mask[i + 3] = 255;
      }
      // poświata wokół trenowanych partii (bez wsparcia ctx.filter na starszym Safari wychodzi bez rozmycia i jest niewidoczna pod sylwetką)
      const glow = document.createElement('canvas');
      glow.width = W;
      glow.height = H;
      glow.getContext('2d').putImageData(new ImageData(mask, W, H), 0, 0);
      const fig = document.createElement('canvas');
      fig.width = W;
      fig.height = H;
      fig.getContext('2d').putImageData(out, 0, 0);
      const ctx = ref.current.getContext('2d');
      ctx.clearRect(0, 0, ref.current.width, ref.current.height);
      // crop: tylko wycinek sylwetki (ikony partii)
      const cx = crop ? crop.x : 0;
      const cy = crop ? crop.y : 0;
      ctx.save();
      ctx.translate(-cx, -cy);
      ctx.filter = 'blur(9px)';
      ctx.globalAlpha = 0.42; // poświata trenowanych partii o połowę słabsza (ustalenie właściciela)
      ctx.drawImage(glow, 0, 0);
      ctx.restore();
      ctx.drawImage(fig, cx, cy, crop ? crop.w : W, crop ? crop.h : H, 0, 0, crop ? crop.w : W, crop ? crop.h : H);
    });
    return () => {
      alive = false;
    };
  }, [key, gk, color, crop?.x, crop?.y, crop?.w]);
  return <canvas ref={ref} width={crop ? crop.w : W} height={crop ? crop.h : H} className={crop ? 'group-icon-c' : 'mini-fig'} role="img" aria-label={label} />;
}
