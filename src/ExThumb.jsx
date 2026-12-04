import { EX_IMG } from './exImages.js';
import { canonEx } from './exNames.js';

// Mini grafika ćwiczenia (biały zaokrąglony kwadrat). Brak grafiki (cardio, własne ćwiczenia) = nic.
export default function ExThumb({ ex, size = 40, inline = false }) {
  const f = ex && !ex.owner_id ? EX_IMG[canonEx(ex.name)] : null;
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
      style={inline ? { width: size, height: size, display: 'inline-block', verticalAlign: 'middle', marginRight: 10 } : { width: size, height: size }}
    />
  );
}
