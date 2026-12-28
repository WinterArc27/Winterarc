# Archiwum: Apple Zdrowie + zero kaloryczne (NIE USUWAĆ)

**28.12.2026:** sam sen wrócił w nowej wersji (`src/HealthLink.jsx` + funkcja `sleep-import`). Stary skrót nie nadaje się do snu
(wysyła 7 nocy zsumowanych razem) i nadpisuje wagę w profilu.

Wyłączone z aplikacji na prośbę właściciela (za dużo ustawiania dla ekipy). Zachowane na później.

- `Calories.jsx` — zero kaloryczne (BMR Mifflin-St Jeor + 10% BMR + ruch z kroków albo aktywnej energii z zegarka
  + treningi × 0,3 wg zasady kompensacji do 70%, Pontzer i Trexler 2026; ÷ 0,9 na trawienie). Był w Profilu pod wzrostem.
- `HealthLink.jsx` — sekcja „Apple Zdrowie” w Profilu (osobisty klucz, instrukcja skrótu, przycisk „Dodaj gotowy skrót”).
- `beyond-zdrowie.shortcut` — podpisany skrót właściciela (bez klucza; wkleja się go w pole token).

Nadal działa (nie usunięte): tabele `health_daily`, `health_tokens` (v21, v24), funkcja Supabase `health-import`
(`supabase/functions/health-import`), kolumny `profiles.height_cm`, `profiles.birth_year` (v23).

Przywrócenie: przenieść pliki z powrotem (`src/Calories.jsx`, `src/HealthLink.jsx`, `public/skrot/beyond-zdrowie.shortcut`)
i w `src/screens/Profile.jsx` dodać importy oraz `<Calories me={me} profile={profile} />` pod polami wzrostu i roku urodzenia
oraz `<HealthLink me={me} />` na końcu karty „Trening”.
