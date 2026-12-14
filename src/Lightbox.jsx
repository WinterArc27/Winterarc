import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from './i18n';

// Podgląd zdjęcia na cały ekran (jak w komunikatorach): szczypanie = zoom, podwójne stuknięcie = zoom 2,5×,
// przeciągnięcie w dół (bez zoomu) albo stuknięcie w tło = zamknij. round = zdjęcie profilowe w kółku (jak na Instagramie).
export default function Lightbox({ src, round = false, onClose, caption, onDelete, download: canDownload = false }) {
  const { t } = useI18n();
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const g = useRef({});
  const zr = useRef(z);
  zr.current = z;

  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // pobranie: na iPhonie arkusz udostępniania („Zapisz obraz”), gdzie indziej zwykłe pobranie pliku.
  // Przytrzymanie zdjęcia też działa (systemowe menu Safari).
  async function download() {
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], `beyond-${Date.now()}.${(blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      if (e?.name !== 'AbortError') window.open(src, '_blank');
    }
  }
  const dist = (ts) => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  const start = (e) => {
    if (round) return;
    const ts = e.touches;
    const cur = zr.current;
    if (ts.length === 2) {
      g.current = { mode: 'pinch', d: dist(ts), s: cur.s, tap: 0 };
      return;
    }
    const now = Date.now();
    if (now - (g.current.tap || 0) < 280) {
      setZ(cur.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 });
      g.current = { tap: 0 };
      return;
    }
    g.current = { mode: 'pan', x: ts[0].clientX, y: ts[0].clientY, ox: cur.x, oy: cur.y, tap: now };
  };
  const move = (e) => {
    const st = g.current;
    const ts = e.touches;
    if (st.mode === 'pinch' && ts.length === 2) setZ((v) => ({ ...v, s: Math.min(5, Math.max(1, (st.s * dist(ts)) / st.d)) }));
    else if (st.mode === 'pan' && ts.length === 1) {
      const dx = ts[0].clientX - st.x;
      const dy = ts[0].clientY - st.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) st.tap = 0;
      setZ((v) => (v.s > 1 ? { ...v, x: st.ox + dx, y: st.oy + dy } : { s: 1, x: 0, y: dy }));
    }
  };
  const end = () => {
    const cur = zr.current;
    if (cur.s <= 1) {
      if (Math.abs(cur.y) > 110) return onClose();
      setZ({ s: 1, x: 0, y: 0 });
    }
    g.current = { tap: g.current.tap || 0 };
  };

  return createPortal(
    <div
      className={`lightbox ${round ? 'round' : ''}`}
      role="dialog"
      aria-modal="true"
      onClick={(e) => (round || e.target === e.currentTarget) && onClose()}
      style={{ '--fade': z.s > 1 ? 1 : Math.max(0.3, 1 - Math.abs(z.y) / 400) }}
    >
      <button className="lb-x" onClick={onClose} aria-label={t('Zamknij')}>
        ×
      </button>
      {!round && (caption || onDelete || canDownload) && (
        <div className="lb-bar">
          {caption && <span className="lb-cap">{caption}</span>}
          <div className="row" style={{ gap: 'var(--sp-4)', justifyContent: 'center' }}>
            {canDownload && (
              <button className="btn small" onClick={download}>
                {t('Pobierz')}
              </button>
            )}
            {onDelete && (
              <button className="btn small danger" onClick={onDelete}>
                {t('Usuń')}
              </button>
            )}
          </div>
        </div>
      )}
      <img
        src={src}
        alt=""
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
        style={{ transform: `translate(${z.x}px, ${z.y}px) scale(${z.s})`, transition: g.current.mode ? 'none' : 'transform 0.2s' }}
        draggable={false}
      />
    </div>,
    document.body
  );
}
