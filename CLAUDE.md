# Siłownia: aplikacja dla ekipy

Prywatna aplikacja do zapisywania treningów siłowych i oglądania progresu znajomych (max ok. 12 osób, wszyscy na iPhone'ach). Nie jest do wydania publicznie. Wzorem jest wygląd i działanie aplikacji Stronger, ale **nic stamtąd nie kopiujemy** (ani bazy ćwiczeń, ani grafik).

## Jak pracować z właścicielem

- Odpowiadaj po polsku, krótko i konkretnie.
- Właściciel nie jest programistą i pracuje na Windowsie. Instrukcje dawaj po jednym kroku naraz, bez żargonu.
- Zmiany o wyglądzie ustalaj z nim, bo ma konkretne preferencje (patrz niżej).

## Stos

- **Aplikacja:** React 18 + Vite, bez routera i bez bibliotek UI. Zakładki są w `src/App.jsx`, ekrany w `src/screens/`.
- **Baza i logowanie:** Supabase (Postgres + Auth), projekt `silownia`. Dostęp do danych pilnują reguły RLS.
- **Hosting:** Netlify, budowanie z gałęzi `main` (plik `netlify.toml`). Klucz `sb_publishable_...` w `netlify.toml` jest publiczny z założenia.
- **Instalacja na telefonie:** aplikacja webowa dodawana do ekranu głównego w Safari (manifest w `public/`).

## Zasady, których nie wolno łamić

1. `main` publikuje się od razu dla całej ekipy. Pracuj na gałęziach (`feature/nazwa`) i łącz do `main` po sprawdzeniu. Netlify robi podgląd gałęzi.
2. Nigdy nie commituj plików `.env` ani kluczy `secret` / `service_role`. W aplikacji jest tylko klucz publishable.
3. Zmiany bazy robimy jako **nowe pliki SQL** w repozytorium (jak `schema_v2_cwiczenia.sql`), bezpieczne do ponownego uruchomienia. Każda nowa tabela musi mieć włączone RLS i polityki.
4. Nie usuwaj ani nie przepisuj danych użytkowników bez wyraźnej zgody właściciela.
5. Sandbox, w którym pracuje Claude, zwykle nie ma sieci, więc `npm install` i `npm run build` mogą nie działać. Sprawdzaj składnię (np. esbuild) i patrz na wynik budowania w Netlify.

## Co jest zrobione

- Logowanie e-mail + hasło, rejestracja wymaga **kodu zaproszenia** (tabela `app_settings`, klucz `invite_code`), opcja Zapamiętaj mnie.
- Zakładki: Start (wskaźnik regeneracji i ostatnie treningi z przyciskiem Powtórz), Wyniki (rekordy po partiach mięśni, ranking siły, wykresy progresu), Ćwiczenia, Ekipa (aktywność i rekordy), Profil (imię, masa ciała, wybór RPE/RIR). Na środku paska zielony przycisk treningu.
- Ekran treningu: serie z ptaszkiem, seria rozgrzewkowa (kliknięcie numeru), RPE albo RIR z listy, podpowiedzi z ostatniego razu (bez RPE), timer przerwy.
- Zapisane treningi można edytować i usuwać (Start → Edytuj / Usuń). Edycja idzie przez funkcję `replace_workout_sets` w bazie (jedna transakcja).
- Baza ćwiczeń: 132 wspólne ćwiczenia w 11 partiach, własne ćwiczenia każdego.

## Ważne reguły obliczeń

- **Szacowany max (1RM):** wzór Epleya, `ciężar * (1 + powtórzenia / 30)`, gdzie powtórzenia = zrobione + zapas (RIR = 10 − RPE). Seria bez RPE liczy się jak RPE 10. Serie rozgrzewkowe się nie liczą.
- **RPE i RIR:** w bazie (`sets.rpe`) zawsze RPE 6–10 co 0,5. Kto w profilu wybrał RIR (`profiles.effort_mode`), wpisuje 0–4, a aplikacja zapisuje 10 − RIR. Wyniki pokazują wysiłek w skali oglądającego.
- **Ranking siły:** suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu podzielona przez masę ciała. Strzałka porównuje z wynikiem sprzed 30 dni. Waga nie jest pokazywana innym.
- **Regeneracja** (`src/screens/Recovery.jsx`): orientacyjny czas zależny od partii i liczby serii, ćwiczenia złożone obciążają też partie pomocnicze. To szacunek, nie nauka, i tak jest opisany w aplikacji.

## Wygląd

- Czarne tło, limonkowy akcent `#b6ff2e`, czcionki Barlow Condensed (nagłówki, liczby) i Barlow.
- Duże pola do wpisywania serii, obsługa jedną ręką na siłowni.
- Tło ze zdjęciem na ekranach Start, Wyniki i Trening: pliki `public/bg/start.jpg`, `wyniki.jpg`, `trening.jpg` (właściciel jeszcze ich nie wgrał, bez nich tło jest czarne).
- Animacje tylko jako odpowiedź na działanie użytkownika, z poszanowaniem `prefers-reduced-motion`.

## Plany na później

- Sen i kroki wpisywane ręcznie w Profilu (automatyczny import z Apple Zdrowie wymaga natywnej aplikacji, na razie odpada).
- Rozbudowa zakładki Ekipa (reakcje, tygodniowe podsumowania, porównania, wyzwania): propozycje do wybrania przez właściciela.
