// Pusty stan: mała ikona w kółku + jedno zdanie (+ opcjonalny przycisk), zamiast samego szarego tekstu
const PATHS = {
  // sztanga
  lift: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  // wykres
  chart: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-6',
  // ludzie
  people: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 100-5M21 20c0-2.5-1.8-4.2-4-4.7',
  // kalendarz
  cal: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  // aparat
  photo: 'M4 8h3l2-2h6l2 2h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
};

export default function Empty({ icon = 'lift', text, children, small = false }) {
  return (
    <div className={`empty-state ${small ? 'small' : ''}`}>
      <span className="empty-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d={PATHS[icon] || PATHS.lift} />
        </svg>
      </span>
      <p>{text}</p>
      {children}
    </div>
  );
}
