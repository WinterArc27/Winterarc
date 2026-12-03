import { EX_IMG } from './exImages.js';

// Mini grafika ćwiczenia (biały zaokrąglony kwadrat). Brak grafiki (cardio, własne ćwiczenia) = nic.
export default function ExThumb({ ex, size = 40 }) {
  const f = ex && !ex.owner_id ? EX_IMG[ex.name] : null;
  if (!f) return null;
  return (
    <img
      className="ex-thumb"
      src={`/ex/${f}`}
      alt=""
      loading="lazy"
      decoding="async"
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}
