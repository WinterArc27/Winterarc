// Szare zarysy kart w czasie ładowania (zamiast „Ładuję…”): ekran nie skacze, gdy pojawią się dane
export default function Skeleton({ cards = 3 }) {
  return (
    <div className="skel" aria-busy="true" aria-label="…">
      {Array.from({ length: cards }, (_, i) => (
        <div className="card skel-card" key={i}>
          <div className="skel-bar w40" />
          <div className="skel-bar w80" />
          <div className="skel-bar w60" />
        </div>
      ))}
    </div>
  );
}
