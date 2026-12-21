import { useEffect, useState } from 'react';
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
  // Cardio nie ma partii na sylwetce: osobna grafika (tors + serce), serce podświetlane jak partie ciała.
  if (group === 'Cardio') {
    const heart = color || 'var(--lime)';
    return (
      <span className={`group-icon cardio-ic ${bare ? 'bare' : ''}`} style={bare ? { width: '100%', aspectRatio: '1' } : { width: size, height: size }}>
        <img src="/body/cardio_ikona.webp" alt="" draggable="false" />
        <span className="cardio-heart" style={{ background: heart, WebkitMaskImage: 'url(/body/cardio_serce.webp)', maskImage: 'url(/body/cardio_serce.webp)' }} />
      </span>
    );
  }
  if (!GROUPS.includes(group)) return null;
  return (
    <span className={`group-icon ${bare ? 'bare' : ''}`} style={bare ? { width: '100%', aspectRatio: '1' } : { width: size, height: size }}>
      {c && <MiniFigure side={c.side} sex={sex} groups={[group]} color={color} crop={c.crop} label="" />}
    </span>
  );
}
