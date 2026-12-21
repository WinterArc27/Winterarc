import { useEffect, useRef, useState } from 'react';
import MiniFigure, { load } from './MiniFigure';
import { GROUPS, groupAt } from './Figure';

// Ikona partii: wycinek sylwetki (strona, na której partia jest większa) z podświetloną tylko tą partią.
const W = 330;
const H = 557;
const cache = {};

async function cropFor(group, sex) {
  const k = `${sex === 'k' ? 'w' : ''}${group}`;
  if (!cache[k]) {
    cache[k] = (async () => {
      let best = null;
      for (const side of ['front', 'back']) {
        const d = await load(`${sex === 'k' ? 'w' : ''}${side}2`);
        const mp = d.map.data;
        let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            if (mp[i + 3] < 128 || groupAt(mp[i]) !== group) continue;
            n++;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        if (n && (!best || n > best.n)) best = { n, side, x0, y0, x1, y1 };
      }
      if (!best) return null;
      // kwadrat z zapasem wokół partii, nie mniejszy niż 150 px (żeby było widać kontekst ciała)
      const size = Math.min(H, Math.max(150, Math.round(Math.max(best.x1 - best.x0, best.y1 - best.y0) * 1.5)));
      const x = Math.max(0, Math.min(W - size, Math.round((best.x0 + best.x1) / 2 - size / 2)));
      const y = Math.max(0, Math.min(H - size, Math.round((best.y0 + best.y1) / 2 - size / 2)));
      return { side: best.side, crop: { x, y, w: Math.min(size, W), h: Math.min(size, W) } };
    })();
  }
  return cache[k];
}

export default function GroupIcon({ group, sex, size = 44, color, bare = false }) {
  const [c, setC] = useState(null);
  useEffect(() => {
    let alive = true;
    if (GROUPS.includes(group)) cropFor(group, sex).then((r) => alive && setC(r));
    return () => {
      alive = false;
    };
  }, [group, sex]);
  if (group === 'Cardio') return <CardioIcon bare={bare} size={size} color={color} />;
  if (!GROUPS.includes(group)) return null;
  return (
    <span className={`group-icon ${bare ? 'bare' : ''}`} style={bare ? { width: '100%', aspectRatio: '1' } : { width: size, height: size }}>
      {c && <MiniFigure side={c.side} sex={sex} groups={[group]} color={color} crop={c.crop} label="" />}
    </span>
  );
}

// Cardio nie ma partii na sylwetce: osobna grafika (tors + serce). Serce jest podświetlane tak samo jak partie w MiniFigure
// (kolor z zachowaniem cieni, reszta ciała przyciemniona ×0.75, poświata 0.42).
const imgs = {};
const loadImg = (src) =>
  (imgs[src] ||= new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.src = src;
  }));

function accent() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--lime').trim();
  const h = v.startsWith('#') && v.length === 7 ? v : '#b6ff2e';
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function CardioIcon({ bare, size, color }) {
  const ref = useRef(null);
  useEffect(() => {
    let alive = true;
    Promise.all([loadImg('/body/cardio_ikona.webp'), loadImg('/body/cardio_serce.png')]).then(([body, heart]) => {
      if (!alive || !ref.current) return;
      const N = 320;
      const mk = () => {
        const c = document.createElement('canvas');
        c.width = N;
        c.height = N;
        return c;
      };
      const bc = mk();
      const bx = bc.getContext('2d');
      bx.drawImage(body, 0, 0, N, N);
      const out = bx.getImageData(0, 0, N, N);
      const hc = mk();
      const hx = hc.getContext('2d');
      hx.drawImage(heart, 0, 0, N, N);
      const hd = hx.getImageData(0, 0, N, N).data;
      const col = color ? [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)] : accent();
      const o = out.data;
      const mask = new Uint8ClampedArray(o.length);
      for (let i = 0; i < o.length; i += 4) {
        const a = hd[i + 3] / 255;
        o[i] *= 0.75;
        o[i + 1] *= 0.75;
        o[i + 2] *= 0.75;
        if (a <= 0) continue;
        const k = 0.55 + 0.45 * (hd[i] / 255);
        for (let j = 0; j < 3; j++) o[i + j] = o[i + j] * (1 - a) + Math.min(255, col[j] * k * 1.1) * a;
        mask[i] = col[0];
        mask[i + 1] = col[1];
        mask[i + 2] = col[2];
        mask[i + 3] = hd[i + 3];
      }
      const glow = mk();
      glow.getContext('2d').putImageData(new ImageData(mask, N, N), 0, 0);
      const fig = mk();
      fig.getContext('2d').putImageData(out, 0, 0);
      const ctx = ref.current.getContext('2d');
      ctx.clearRect(0, 0, N, N);
      // przybliżenie na klatkę piersiową z sercem, tak jak ikony innych partii pokazują wycinek sylwetki
      const z = 1.45;
      ctx.setTransform(z, 0, 0, z, 160 - 160 * z, 160 - 135 * z);
      ctx.save();
      ctx.filter = 'blur(9px)';
      ctx.globalAlpha = 0.42;
      ctx.drawImage(glow, 0, 0);
      ctx.restore();
      ctx.drawImage(fig, 0, 0);
    });
    return () => {
      alive = false;
    };
  }, [color]);
  return (
    <span className={`group-icon cardio-ic ${bare ? 'bare' : ''}`} style={bare ? { width: '100%', aspectRatio: '1' } : { width: size, height: size }}>
      <canvas ref={ref} width={320} height={320} role="img" aria-label="" />
    </span>
  );
}
