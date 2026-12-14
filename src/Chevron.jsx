// Strzałka (szewron) jako ikona SVG zamiast znaków ‹ › ▾ ▸ (znaki tekstowe wyglądają różnie i tanio).
// dir: right | left | down | up. Obrót animowany (np. zwijane sekcje).
const ROT = { right: 0, down: 90, left: 180, up: 270 };
export default function Chevron({ dir = 'right', size = 16, className = '' }) {
  return (
    <svg className={`chev ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${ROT[dir]}deg)` }}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
