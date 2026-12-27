// Kalkulator talerzy: co założyć na KAŻDĄ stronę gryfu, żeby wyszedł dany ciężar sztangi.
// Talerze w kolorach jak na siłowni (norma olimpijska): 25 czerwony, 20 niebieski, 15 żółty, 10 zielony, 5 biały,
// mniejsze czarne/srebrne. Małe 1 i 0,5 kg tylko gdy w Profilu są „małe talerzyki” (po jednej parze).
export const PLATES = [
  // na siłowni właściciela: 20, 10, 5, 2,5 i 1,25 kg (bez 25 i 15; decyzja 19.12)
  { kg: 20, bg: '#2f6fd6', fg: '#fff' },
  { kg: 10, bg: '#3f9d47', fg: '#fff' },
  { kg: 5, bg: '#f2f2ee', fg: '#222' },
  { kg: 2.5, bg: '#2c2c2e', fg: '#fff' },
  { kg: 1.25, bg: '#b9bcc2', fg: '#222' },
  { kg: 1, bg: '#9a9ea6', fg: '#111', micro: true },
  { kg: 0.5, bg: '#9a9ea6', fg: '#111', micro: true },
];

// zwraca { side: [talerz, …] (od największego), left: ile kg zostało na stronę bez pokrycia, bar } albo null
export function platesFor(total, bar = 20, micro = false) {
  const t = Number(total);
  // powyżej 1000 kg to pomyłka przy wpisywaniu: bez tego limitu rysowały się tysiące talerzy i telefon się zawieszał
  if (!Number.isFinite(t) || t <= 0 || t > 1000) return null;
  let per = Math.round(((t - bar) / 2) * 100) / 100;
  if (per < 0) return { side: [], left: per, bar };
  const side = [];
  for (const p of PLATES) {
    if (p.micro && !micro) continue;
    // małe talerzyki: na siłowni po jednej parze 1 kg i 0,5 kg
    const max = p.micro ? 1 : Infinity;
    let n = 0;
    while (per >= p.kg - 1e-9 && n < max) {
      side.push(p);
      per = Math.round((per - p.kg) * 100) / 100;
      n += 1;
    }
  }
  return { side, left: per, bar };
}
