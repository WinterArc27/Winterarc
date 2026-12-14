import { useEffect, useRef, useState } from 'react';
import { useI18n } from './i18n';

// Kadrowanie zdjęcia profilowego jak w TikToku / Facebooku:
// przesuwanie palcem, przybliżanie dwoma palcami (albo suwakiem / kółkiem myszy), okrągły podgląd.
// onDone(blob) dostaje gotowy kwadrat JPEG (OUT×OUT px).
const OUT = 480;
const MAX_ZOOM = 5;

export default function AvatarCrop({ file, onCancel, onDone }) {
  const { t } = useI18n();
  const frameRef = useRef(null);
  const [img, setImg] = useState(null);
  const [S, setS] = useState(280); // bok ramki w px
  const [v, setV] = useState({ z: 1, x: 0, y: 0 }); // z = przybliżenie (1 = zdjęcie dokładnie wypełnia ramkę), x/y = lewy górny róg zdjęcia
  const pts = useRef(new Map());
  const start = useRef(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const fit = () => setS(Math.min(320, window.innerWidth - 48));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const base = img ? S / Math.min(img.naturalWidth, img.naturalHeight) : 1; // skala „wypełnij ramkę”
  const W = img ? img.naturalWidth * base : S;
  const H = img ? img.naturalHeight * base : S;

  // zdjęcie zawsze zakrywa całą ramkę
  const clamp = (z, x, y) => {
    const zz = Math.min(MAX_ZOOM, Math.max(1, z));
    return { z: zz, x: Math.min(0, Math.max(S - W * zz, x)), y: Math.min(0, Math.max(S - H * zz, y)) };
  };

  // na start: środek zdjęcia
  useEffect(() => {
    if (img) setV(clamp(1, (S - W) / 2, (S - H) / 2));
  }, [img, S]); // eslint-disable-line react-hooks/exhaustive-deps

  // przybliżenie wokół punktu (px, py) w ramce
  const zoomAt = (cur, z, px, py) => {
    const k = Math.min(MAX_ZOOM, Math.max(1, z)) / cur.z;
    return clamp(cur.z * k, px - (px - cur.x) * k, py - (py - cur.y) * k);
  };

  const local = (e) => {
    const r = frameRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const snap = () => {
    const p = [...pts.current.values()];
    if (p.length === 1) start.current = { kind: 'pan', p: p[0], v };
    else if (p.length >= 2) {
      const [a, b] = p;
      start.current = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v };
    } else start.current = null;
  };

  const down = (e) => {
    frameRef.current.setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, local(e));
    snap();
  };
  const move = (e) => {
    if (!pts.current.has(e.pointerId) || !start.current) return;
    pts.current.set(e.pointerId, local(e));
    const s = start.current;
    const p = [...pts.current.values()];
    if (s.kind === 'pan' && p.length === 1) {
      setV(clamp(s.v.z, s.v.x + p[0].x - s.p.x, s.v.y + p[0].y - s.p.y));
    } else if (s.kind === 'pinch' && p.length >= 2) {
      const [a, b] = p;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // przybliżenie wokół środka palców + przesunięcie za palcami
      const z1 = zoomAt(s.v, s.v.z * (d / s.d), s.m.x, s.m.y);
      setV(clamp(z1.z, z1.x + m.x - s.m.x, z1.y + m.y - s.m.y));
    }
  };
  const up = (e) => {
    pts.current.delete(e.pointerId);
    snap();
  };
  const wheel = (e) => {
    e.preventDefault();
    const p = local(e);
    setV((cur) => zoomAt(cur, cur.z * Math.exp(-e.deltaY * 0.002), p.x, p.y));
  };
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  async function save() {
    if (!img) return;
    setBusy(true);
    const c = document.createElement('canvas');
    c.width = OUT;
    c.height = OUT;
    const k = base * v.z; // px ramki na px zdjęcia
    c.getContext('2d').drawImage(img, -v.x / k, -v.y / k, S / k, S / k, 0, 0, OUT, OUT);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
    setBusy(false);
    onDone(blob);
  }

  return (
    <div className="modal crop-modal" role="dialog" aria-modal="true" aria-label={t('Dopasuj zdjęcie')}>
      <div className="modal-head">
        <span>{t('Dopasuj zdjęcie')}</span>
        <button className="btn small" onClick={onCancel}>
          {t('Anuluj')}
        </button>
      </div>
      <div className="crop-body">
        <div
          ref={frameRef}
          className="crop-frame"
          style={{ width: S, height: S }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          {img && (
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{ width: W, height: H, transform: `translate(${v.x}px, ${v.y}px) scale(${v.z})` }}
            />
          )}
          <div className="crop-ring" aria-hidden="true" />
        </div>
        <p className="mute small center-text">{t('Przesuń palcem, przybliż dwoma palcami.')}</p>
        <label className="crop-zoom">
          <span aria-hidden="true">−</span>
          <input
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={v.z}
            onChange={(e) => setV((cur) => zoomAt(cur, Number(e.target.value), S / 2, S / 2))}
            aria-label={t('Przybliżenie')}
          />
          <span aria-hidden="true">+</span>
        </label>
        <button className="btn primary block" onClick={save} disabled={!img || busy}>
          {busy ? t('Zapisuję…') : t('Ustaw zdjęcie')}
        </button>
      </div>
    </div>
  );
}
