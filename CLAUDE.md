# BEYOND: aplikacja treningowa dla ekipy

Prywatna aplikacja do zapisywania treningów siłowych i oglądania progresu znajomych (ok. 12 osób, wszyscy na iPhone'ach). Nie jest do wydania publicznie. Wzorem jest wygląd i działanie aplikacji Stronger, ale **nic stamtąd nie kopiujemy** (ani bazy ćwiczeń, ani grafik).

## Jak pracować z właścicielem

- Odpowiadaj po polsku, krótko i konkretnie. Właściciel nie jest programistą, pracuje na Windowsie: instrukcje po jednym kroku, bez żargonu.
- Zmiany wyglądu ustalaj z nim (konkretne preferencje niżej). Jak czegoś nie rozumiesz, pytaj.
- Publikacja dla ekipy tylko po jego „zatwierdzam” / „wrzuć” / „zuploaduj”.

## Zasady, których nie wolno łamić

1. `main` publikuje się od razu dla całej ekipy (każda publikacja = 15 kredytów Netlify). Pracuj na gałęzi `feature/…`, łącz do `main` po akceptacji.
2. Nigdy nie commituj `.env` ani kluczy `secret` / `service_role`. W aplikacji jest tylko klucz publishable (w `netlify.toml`, publiczny z założenia).
3. Zmiany bazy = **nowy plik w `sql/`** (`vNN_opis.sql`, kolejny numer), bezpieczny do ponownego uruchomienia. Każda nowa tabela ma RLS i polityki.
4. Nie usuwaj ani nie przepisuj danych użytkowników bez wyraźnej zgody właściciela.
5. Sandbox zwykle nie ma sieci (`npm install`/`npm run build` nie działają). Sprawdzaj `bash tools/check.sh` i wynik budowania w Netlify.
6. Folder `archiwum/` to kod odłożony na później: nie usuwać.

## Jak robić zmiany (najkrótsza droga)

1. `git fetch && git checkout feature/rpe-rir-edycja && git merge origin/main` (na `main` mogą być zmiany z innych sesji).
2. Zmiany w kodzie → `bash tools/check.sh` → aktualizacja tego pliku → commit (autor „Claude”, nie właściciel) → `git push`.
3. Jeśli nie ma otwartego PR z tej gałęzi: `gh api repos/WinterArc27/Winterarc/pulls -f head=feature/rpe-rir-edycja -f base=main -f title=… -f body=…`. Podgląd: `https://deploy-preview-<nr PR>--winterarc-96yb.netlify.app` (darmowy). Stan: `gh api repos/WinterArc27/Winterarc/commits/<sha>/statuses`.
4. Zmiana bazy: plik w `sql/` + `apply_migration` w Supabase (projekt `ylyuojjvqcfwrvawosvz`). Może wymagać zgody właściciela w okienku; po przekroczeniu czasu nie ponawiaj w tej samej turze.
5. Publikacja po akceptacji: `gh api -X PUT repos/WinterArc27/Winterarc/pulls/<nr>/merge -f merge_method=merge`, potem sprawdź deploy w Netlify (site `178c95f6-35c8-4f0c-bd18-40900d191132`).

## Stos

- React 18 + Vite, bez routera i bez bibliotek UI. Zakładki w `src/App.jsx`, ekrany w `src/screens/`, obliczenia w `src/lib.js`, ludzik w `src/levels.js`.
- Supabase (Postgres + Auth + Storage), projekt `silownia`. Dostęp pilnują reguły RLS.
- Netlify buduje z `main` (`netlify.toml`). Repo `WinterArc27/Winterarc` (publiczne).
- Aplikacja webowa dodawana do ekranu głównego w Safari (manifest w `public/`).

## Gdzie co jest (szczegóły w `docs/FUNKCJE.md`, czytaj tylko potrzebny fragment: `grep -n "słowo" docs/FUNKCJE.md`)

- `src/App.jsx` zakładki, nagłówek, dolny pasek, start/edycja treningu; ekrany poza Startem ładowane leniwie (`lazy`) i dociągane w tle.
- `src/screens/`: `Home` (Start: plan, regeneracja, ostatnie treningi), `Plan` (plan tygodnia, edycja, wysyłanie, planowany RIR), `Workout` (ekran treningu, podpowiedzi, rekordy, superserie, bloczki), `Summary` (po treningu), `WorkoutView` (szczegóły), `Results` (Progres/Ranking/Rekordy, masa ciała), `Exercises`, `Crew` (Ekipa: feed, tydzień, kalendarz, vs, wyzwania), `Profile`, `Auth`, `Recovery`.
- Obliczenia: `src/lib.js` (1RM Epley, bloczki `effKg`/`setLoad`, objętość), `src/levels.js` + `src/standards.js` (wynik 0–100, progi Strength Level), `src/badges.js` (trofea), `src/socialData.js` (rankingi, wyzwania, serie tygodni), `src/prefill.js` (podpowiedzi), `src/rir.js` (planowany RIR).
- Dane: `src/data.js` `fetchAll()` (cała ekipa, pamięć 20 s, unieważniana przez każdy zapis — licznik `writes` w `src/supabase.js`).
- Wspólne: `Confirm`, `Select`, `Info`, `Avatar`, `ExThumb`, `GroupIcon`, `Figure`/`MiniFigure` (sylwetki, mapy `*_map.webp` bezstratne), `Medal`, `Lightbox`, `Spark`, `Chart`, `shake.js`, `autoGrow.js`, `i18n.jsx` (`t()`, `typo()`), teksty EN w `src/en*.js`.
- Baza: migracje `sql/vNN_*.sql` (ostatnia = najwyższy numer).

## Zasady obliczeń, których nie wolno zmieniać bez właściciela

- Szac. max = Epley z zapasem (RIR = 10 − RPE; brak RPE = RPE 10); rozgrzewka się nie liczy.
- **Maszyna/wyciąg nigdy nie udaje prawdziwego obciążenia:** ciężar ze stosu ÷ układ bloczków N:1; do wyniku 0–100 własne progi każdego ćwiczenia ze Strength Level; priorytet wolnego ciężaru (14 dni); żadnych przeliczników „podnoszących” wyniki.
- Wyrównanie płci tylko tam, gdzie opisano w `docs/FUNKCJE.md`. Waga, plan i zdjęcia sylwetki widzi tylko właściciel.

## Wygląd

- **System projektowy w `DESIGN.md`** (część 9 = przegląd 24.12, część 10 = typografia, część 11 = wygląd jak w dużych aplikacjach, część 12 = spokojny Start, część 13 = wygląd ze zrzutów właściciela, część 14 = cienie; przy sprzecznościach ważniejsza późniejsza część). Przed zmianą wyglądu przeczytaj potrzebne części, przed commitem przejdź listę „0. Jak stosować”, nowe ustalenia właściciela dopisz w części 6. Tokeny w `:root` (`src/styles.css`), bez liczb na sztywno.
- Tło ze zdjęciem wyłączone (`BG_ON` w `src/App.jsx`), dopóki nie ma plików w `public/bg/`.
- Obrazki właściciela (sylwetki `public/body/`, miniatury `public/ex/`) nie są zastępowane własnymi rysunkami.

## Ekipy (v42)

- Wiele ekip (`crews`, `crew_members`, `workout_crews` z opisem dla ekipy). Widoczność w bazie: profile i treningi tylko osób z tej samej ekipy (`is_crewmate`). Logika w `src/crews.js`, UI w `src/CrewBar.jsx`. Szczegóły w `docs/FUNKCJE.md`.

## Plany na później

- Apple Zdrowie i zero kaloryczne: przywrócić z `archiwum/zdrowie-kalorie/` (README).
