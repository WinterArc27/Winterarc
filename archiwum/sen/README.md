# Archiwum: sen z Apple Zdrowie → regeneracja (NIE USUWAĆ)

Zrobione i odłożone 28.12.2026 na prośbę właściciela („kiedyś do tego wrócimy”). Nie było sprawdzone na iPhonie.

- `HealthLink.jsx`: sekcja w Profil → Trening (klucz, instrukcja skrótu, 3 ostatnie noce) → `src/HealthLink.jsx`
- `index.ts`, `sleep.js`: funkcja Supabase `sleep-import` → `supabase/functions/sleep-import/`. Jest wdrożona i nieużywana.
- `podpiecie.patch`: zmiany w `Profile.jsx`, `Recovery.jsx`, `recoveryMath.js` i teksty EN (`git apply archiwum/sen/podpiecie.patch`)

Zasada: średnia z 3 nocy wydłuża czasy (≥7 h bez zmian, 6–7 h +5%, 5–6 h +10%, <5 h +20%).
Stary skrót z `archiwum/zdrowie-kalorie/` nie nadaje się do snu: wysyła 7 nocy zsumowanych razem i nadpisuje wagę w profilu.
