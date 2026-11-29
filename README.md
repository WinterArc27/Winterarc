# Siłownia: aplikacja dla ekipy

Aplikacja webowa (React + Supabase), którą każdy dodaje do ekranu głównego iPhone'a.

## Uruchomienie na komputerze

1. Zainstaluj Node.js (wersja LTS) ze strony nodejs.org. Sprawdź w terminalu: `node -v`.
2. Rozpakuj ten folder, otwórz w nim terminal.
3. Skopiuj plik `.env.example` jako `.env` i wklej swój **publishable (anon) key** z Supabase
   (Project Settings, API Keys) w linii `VITE_SUPABASE_ANON_KEY=`.
   Nigdy nie wklejaj tu klucza `secret` ani `service_role`.
4. W terminalu:
   ```
   npm install
   npm run dev
   ```
5. Otwórz adres z terminala (np. http://localhost:5173), zarejestruj się z kodem zaproszenia
   (tym, który wpisałeś w `schema.sql`) i zapisz pierwszy trening.

## Zdjęcia w tle

Wrzuć trzy pliki do folderu `public/bg/`: `start.jpg`, `wyniki.jpg`, `trening.jpg`.
Darmowe zdjęcia znajdziesz np. na unsplash.com. Bez nich tło jest po prostu czarne.

## Wdrożenie, żeby ekipa mogła wejść z telefonów

Najprościej przez Vercel:
1. Wrzuć folder na GitHub (nowe prywatne repozytorium).
2. W vercel.com kliknij Add New, Project i wybierz to repozytorium.
3. W ustawieniach projektu, w Environment Variables, dodaj `VITE_SUPABASE_URL` i
   `VITE_SUPABASE_ANON_KEY` (te same wartości co w `.env`).
4. Kliknij Deploy. Dostaniesz adres, który wysyłasz ekipie razem z kodem zaproszenia.

Na iPhonie: otwórz adres w Safari, Udostępnij, Dodaj do ekranu początkowego.

## Co jest w środku

- Start: ostatnie treningi i przycisk Powtórz trening
- Wyniki: rekordy ekipy po partiach mięśni, ranking siły względem masy ciała, wykresy progresu
- Ćwiczenia: baza po partiach mięśni, wyszukiwarka, filtr sprzętu, własne ćwiczenia
- Zielony plus: trening z podpowiadaniem ciężarów z ostatniego razu
- Ekipa: aktywność znajomych i oznaczenia rekordów
- Profil: imię i masa ciała

Wskaźnik regeneracji oraz sen i kroki to etap drugi.
