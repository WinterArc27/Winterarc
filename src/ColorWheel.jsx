import { useRef } from 'react';
import { useI18n } from './i18n';

// Koło barw: kąt = odcień, odległość od środka = nasycenie; obok pionowy suwak jasności.
// Dotknij albo przeciągnij palcem.
const hsvToHex = (h, s, v = 1) => {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
};

const hexToHsv = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { h: 0, s: 0, v: 1 };
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
};

export default function ColorWheel({ value, onChange, size = 200 }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const bar = useRef(null);
  const { h, s, v } = hexToHsv(value);
  const R = size / 2;
  const mx = R + Math.sin((h * Math.PI) / 180) * s * R;
  const my = R - Math.cos((h * Math.PI) / 180) * s * R;

  function pick(e) {
    const box = ref.current.getBoundingClientRect();
    const dx = e.clientX - box.left - box.width / 2;
    const dy = e.clientY - box.top - box.height / 2;
    let hue = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (hue < 0) hue += 360;
    const sat = Math.min(1, Math.hypot(dx, dy) / (box.width / 2));
    onChange(hsvToHex(hue, sat, Math.max(0.15, v)));
  }

  // suwak jasności: góra = pełna jasność, dół = ciemno (min. 15%, żeby akcent było widać)
  function pickV(e) {
    const box = bar.current.getBoundingClientRect();
    const val = 1 - Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    onChange(hsvToHex(h, s, Math.max(0.15, val)));
  }

  return (
    <div className="wheel-wrap">
    <div
      ref={ref}
      className="wheel"
      style={{ width: size, height: size }}
      role="slider"
      aria-label={t('Koło barw: wybierz kolor akcentu')}
      aria-valuetext={value}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => e.buttons && pick(e)}
    >
      <span className="wheel-dim" style={{ opacity: 1 - v }} />
      <span className="wheel-dot" style={{ left: mx, top: my, background: value }} />
    </div>
    <div
      ref={bar}
      className="vbar"
      style={{ height: size, background: `linear-gradient(${hsvToHex(h, s, 1)}, #000)` }}
      role="slider"
      aria-label={t('Jasność koloru')}
      aria-orientation="vertical"
      aria-valuemin={15}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp') onChange(hsvToHex(h, s, Math.min(1, v + 0.05)));
        if (e.key === 'ArrowDown') onChange(hsvToHex(h, s, Math.max(0.15, v - 0.05)));
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pickV(e);
      }}
      onPointerMove={(e) => e.buttons && pickV(e)}
    >
      <span className="vbar-knob" style={{ top: `${(1 - v) * 100}%`, background: value }} />
    </div>
    </div>
  );
}
