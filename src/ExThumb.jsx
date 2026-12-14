import { EX_IMG } from './exImages.js';
import { canonEx } from './exNames.js';

// Mini grafika ćwiczenia (biały zaokrąglony kwadrat). Brak grafiki (cardio, własne ćwiczenia) = nic.
// Nieudane wczytanie (słaby zasięg na siłowni) = jeszcze 3 próby co 1,5 s, potem zostaje puste pole
const retry = (e) => {
  const img = e.currentTarget;
  const n = Number(img.dataset.tries || 0);
  if (n >= 3) return;
  img.dataset.tries = String(n + 1);
  setTimeout(() => {
    img.src = `${img.src.split('?')[0]}?r=${n + 1}`;
  }, 1500);
};

export default function ExThumb({ ex, size = 40, inline = false }) {
  const f = ex && !ex.owner_id ? EX_IMG[canonEx(ex.name)] : null;
  if (!f) return null;
  return (
    <img
      className="ex-thumb"
      src={`/ex/${f}`}
      alt=""
      decoding="async"
      onError={retry}
      width={size}
      height={size}
      style={inline ? { width: size, height: size, display: 'inline-block', verticalAlign: 'middle', marginRight: 10 } : { width: size, height: size }}
    />
  );
}
