# BEYOND: aplikacja treningowa dla ekipy

Aplikacja webowa (React 18 + Vite, Supabase), którą każdy dodaje do ekranu głównego iPhone'a
(Safari → Udostępnij → Do ekranu początkowego). Szczegóły i zasady pracy: `CLAUDE.md`.

## Gdzie co jest

- `src/` kod aplikacji (`App.jsx` zakładki, `screens/` ekrany, `lib.js` obliczenia, `levels.js` ludzik).
- `sql/` zmiany bazy po kolei (`v01_…` do najnowszego). Każdy plik da się uruchomić ponownie.
- `public/body/` sylwetki ludzika i mapy partii, `tools/mapy/` skrypt do map.
- `tools/check.sh` szybkie sprawdzenie, czy kod się składa.

## Publikacja

Netlify buduje stronę z gałęzi `main` (każda publikacja = 15 kredytów). Zmiany idą na gałąź
`feature/…`, pull request daje darmowy podgląd `deploy-preview-N`, a do `main` łączymy dopiero po akceptacji.

## Na komputerze (opcjonalnie)

Node.js LTS, potem `npm install` i `npm run dev`. Klucz publishable Supabase jest w `netlify.toml`.
Nigdy nie wpisuj klucza `secret` ani `service_role`.
