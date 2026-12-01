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

## Co jest zrobione

- **Logowanie:** e-mail + hasło, rejestracja wymaga kodu zaproszenia (`app_settings.invite_code`), „Zapamiętaj mnie”.
- **Plan tygodnia** (Start, u góry, `src/screens/Plan.jsx`, tabela `workout_plans` v18: nazwa, kolor, `weekdays` 1–7, `exercises` [{id, sets}], tylko właściciel): pasek pon–nd z kropkami w kolorze treningu (zrobiony = pełna, pominięty = obwódka), karta wybranego dnia z nazwą, partiami i „Zacznij” (ćwiczenia z planu, podpowiedzi z ostatniego razu w tym treningu z planu = `workouts.plan_id` (v19; starsze treningi dopasowane po nazwie w v20, nazwa zostaje jako zapas), a gdy brak, z ostatniego razu gdziekolwiek; `src/prefill.js`; nazwa treningu = nazwa z planu), lista „Ten tydzień” X/N. Kolor karty dnia (ten sam gradient): cały tydzień z planu zrobiony = złoty (`--gold`); zrobiony = zielony (`--done`), zaplanowany i niezrobiony (dziś albo pominięty) = czerwony (`--danger`), dzień wolny = akcent, przyszły = kolor treningu z planu. „Edytuj plan”: trening od zera albo z ostatniego treningu, dni (jeden dzień = jeden trening), ćwiczenia i liczba serii; zapis od razu. Zaliczanie: dzień z planu zrobiony, gdy tego dnia był trening bez planu albo z tego treningu planu; trening z planu zrobiony w inny dzień (nadrobiony/wcześniej) zalicza najwcześniejszy niezaliczony dzień tego treningu w tygodniu.
- **Nagłówek Start:** płomyk z serią tygodni (`weekStreak`, obok avatara), 0 = szary.
- **Start:** regeneracja (3 najbardziej zmęczone partie + „Zobacz więcej”; gotowe #008000, < doby #FFFF00, > doby #8B0000; `src/screens/Recovery.jsx`), ostatnie treningi jako karty (nazwa, data, ćwiczenia / serie / objętość w kolorze akcentu, mała sylwetka przód+tył z trenowanymi partiami w akcencie, `src/MiniFigure.jsx`). Klik w trening = szczegóły z menu ⋯ obok nazwy (Powtórz trening = podpowiedzi z ostatniego razu z danym ćwiczeniem w dowolnym treningu / Edytuj / Usuń) (`src/screens/WorkoutView.jsx`): objętość, powtórzenia, serie, rekordy (szac. max lepszy niż we wszystkich wcześniejszych), ludzik z siłą z tego treningu (kolor tylko zaangażowane partie), ćwiczenia z seriami, „Zmień datę” (godzina zostaje).
- **Wyniki:** rekordy po partiach, ranking siły; Progres: sylwetka przód+tył, nazwa poziomu i skala 0–100 z kropką; klik = porównanie „Wcześniej → Teraz” (suwak 1–12 mies., przód/tył, legenda; bez treningów sprzed okresu = „Najstarsza”, stan po dniu pierwszego treningu); lista progresu ćwiczeń (3 pierwsze + „Pokaż więcej”; wiersz: nazwa, „Start: ciężar × powt.”, szac. max, zmiana kg, mini-wykres `src/Spark.jsx`; sortowanie Progres / Ostatnie / Najsilniejsze / A–Z; **plateau** (`plateauOf`, przełącznik `profiles.plateau_alert`, tylko na własnej liście): w 42 dniach ≥ 4 treningi, pierwszy ≥ 28 dni temu, żaden późniejszy nie przebił najlepszego szac. maksa do pierwszego włącznie (+0,5%) → znacznik „stoi w miejscu od 6 tyg.”, klik = propozycje; klik = wykres 1/3/12 mies. w kg albo ×masa ciała z notatkami); pod nią kalendarz treningów osoby; dziennik masy ciała (notatki, suwak okresu, tempo kg/tydz., wykres).
- **Cardio** (v22): partia „Cardio” (sprzęt `cardio`, 10 wspólnych: bieżnia, bieg, chód, rowery, orbitrek, wioślarz, schody, skakanka, pływanie); seria = czas (min, w bazie `sets.duration_sec`), dystans `distance_km`, `kcal`, średnie tętno `avg_hr` (`isCardio`, `cardioRow`, `cardioText` w `src/lib.js`); weight/reps = 0, więc nie liczy się do ludzika, rekordów ani objętości; `replace_workout_sets` przenosi nowe pola. Pobieranie treningów z Apple Zdrowie przez skrót: do zrobienia, jeśli w Skrótach jest czynność „Znajdź treningi” (właściciel sprawdza).
- **Ćwiczenia:** 167 wspólnych w 11 partiach + własne każdego; filtr sprzętu (wyciąg pod „maszyna”, „Wszystkie sprzęty”). Nazwy EN w `exercises.name_en`.
- **Ekipa:** Aktywność (reakcje, komentarze), Tydzień, Kalendarz, Ja vs, Wyzwanie. Profil osoby (klik w imię): seria tygodni, kalendarz, jej udostępnione treningi.
- **Profil:** kategorie Konto / Trening / Wygląd (zdjęcie, imię, masa ciała, wzrost `height_cm` i rok urodzenia `birth_year` (v23), **zero kaloryczne** (`src/Calories.jsx`, średnia 14 dni: BMR Mifflin-St Jeor + 10% BMR drobne czynności + ruch: aktywna energia z zegarka (`health_daily.active_kcal`, v24) minus szacunek treningów, a bez niej kroki × masa × 0,0005 (bez danych 5000) + treningi × **0,3** (zasada właściciela: kompensacja do 70%, Pontzer i Trexler 2026; siłowy (MET 5−1)×masa×h, czas = max(zapisany, 2,5 min × serie robocze), cardio kcal z serii albo (MET 8−1)×masa×h), całość ÷ 0,9 na trawienie; na razie tylko utrzymanie), płeć, RPE/RIR i sposób wpisywania, odliczanie przerwy `profiles.show_rest`, podpowiedź ciężaru `suggest_weight`, wykrywanie plateau `plateau_alert` (v17), **Apple Zdrowie** przez Skróty iOS (`src/HealthLink.jsx`: osobisty klucz, w bazie tylko SHA-256 w `health_tokens`; funkcja Supabase `health-import` (`supabase/functions/`, bez JWT, sprawdza klucz) przyjmuje POST JSON {token, day?, steps, active, exercise (liczby albo listy wpisów w wierszach — sumowane), sleep, weight}, odpowiada też `received` do diagnozy: kroki i sen do `health_daily`, waga do `body_weights` + profil; v21; instrukcja skrótu w aplikacji), motyw, akcent z kołem barw + suwak jasności + pole HEX, język PL/EN), lista osób. Zapis automatyczny (bez przycisku).
- **Ekran treningu** (`src/screens/Workout.jsx`):
  - opcjonalna nazwa u góry (`workouts.name`; bez nazwy = partie mięśni), notatka pod ćwiczeniem, przeciąganie ćwiczeń uchwytem ≡;
  - menu ⋯: udostępnij ćwiczenie ekipie (potem ikona aparatu obok „udostępnione” = zdjęcie), unilateralnie (`exercises.unilateral` domyślnie, `workout_exercises.unilateral`, null = domyślne), układ bloczków (tylko wyciągi i maszyny), superseria, usuń;
  - **superserie:** ten sam `workout_exercises.superset_group` (znaczniki A1, A2…, pasek z lewej; `cleanGroups`, `gatherGroups`);
  - **układ bloczków:** małe okienko 1:1–4:1 z „?”, zawsze startuje od 1:1, zapis `workout_exercises.pulley_ratio`; w polu kg ciężar ze stosu;
  - serie z ptaszkiem, rozgrzewka (klik w numer), RPE/RIR z listy albo ręcznie (`profiles.effort_input`);
  - nowe ćwiczenie = jedna seria; każda kolejna bierze podpowiedź z serii o tym samym numerze z ostatniego razu, a gdy jej nie było, z ostatniego miesiąca; bez historii pusta (`lastSets`). Podpowiedź = przygaszony tekst w pustym polu z przerywanym obrysem; wpisanie ją zastępuje, ptaszek przepisuje do pustych pól (`hint`);
  - **podpowiedź ciężaru na dziś** (`weightTip`, przełącznik `profiles.suggest_weight`): nad pierwszą serią przygaszony tekst z ostatniego razu: najcięższy ciężar roboczy, wszystkie serie na nim RPE ≤ 8 i bez spadku powtórzeń o 2+ = „Spróbuj X + skok” (hantle 2, wyciąg 2,5, maszyna 5, sztanga 2,5 / nogi i martwy 5, masa ciała +2,5), inaczej „Zostań przy X” (brak RPE = 10); przy wyciągu ciężar ze stosu;
  - timer przerwy (można wyłączyć); ćwiczenie ze wszystkimi seriami odhaczonymi zwija się (klik rozwija, `open`);
  - nietknięty trening (nowy bez ćwiczeń i nazwy albo edycja bez zmian) znika po zmianie zakładki i po ponownym otwarciu (`isPristine` w `src/App.jsx`);
  - po zapisie „Trening zakończony” (`src/screens/Summary.jsx`), sekcja „Wynik”: duża zmiana (+/−) i mały wynik 0–100 względem najlepszego z poprzedniego tygodnia (albo ostatniego razu); nad „Zakończ trening” „Udostępnij trening” (ze zdjęciem).
- **Edycja zapisanego treningu:** funkcja `replace_workout_sets` w bazie (jedna transakcja; przenosi notatki, udostępnienie, zdjęcie, unilateralnie, superserie, bloczki).
- **Udostępnianie:** nowy trening domyślnie udostępniony całej ekipie (można odkliknąć; edycja zachowuje zapisane ustawienie); „Cała ekipa” / „Wybrane osoby” (`crew`/`selected`, tabela `workout_shares`); pojedyncze ćwiczenie przez ⋯ (`shared_to_crew`, wtedy inni widzą tylko te ćwiczenia). Feed: pojedyncze ćwiczenia od razu w całości, pełne treningi jako podsumowanie (klik = szczegóły), reakcje 🔥/💪 (`reactions`), komentarze (`comments`; usuwa autor albo właściciel treningu). Dostęp: funkcja `can_see_workout` w RLS. Na razie „ekipa” = wszyscy; w przyszłości różne ekipy (wtedy `crew` → konkretna ekipa).
- **Zdjęcia:** prywatny koszyk `photos` (`w/<trening>/…`, `c/<trening>/<autor>/…`), linki podpisane na godzinę (`photoUrls`), kolumny `photo_path`. Avatary: publiczny koszyk `avatars` (zapis do `<id>/`), `src/Avatar.jsx` (320×320).
- **Dziennik masy ciała:** `body_weights` (dzień, waga, notatka), widoczny tylko dla właściciela; najnowszy wpis trafia do `profiles.body_weight_kg` i odwrotnie. Tempo = nachylenie prostej trendu (najmniejsze kwadraty).
- **Język PL/EN:** wybór w Profilu (`profiles.language`, localStorage `silownia_lang`). Klucz = polski tekst, `t('…')` z `src/i18n.jsx`, angielskie w `src/en*.js` (brak wpisu = polski). Ćwiczenia: `exName(ex)` / `exLabel(ex)`. **Nowy tekst od razu z `t()` i wpisem w `src/en2.js`.**
- **Wspólne komponenty:** potwierdzenia `confirmDialog` (`src/Confirm.jsx`, nie `window.confirm`); listy wyboru `src/Select.jsx` (nie systemowy `<select>`: na Windowsie białe na białym); krótki opis + „?” `src/Info.jsx`; okna `.modal` mają wysokość widocznej części ekranu (`--vv-h`, `--vv-top` z `src/main.jsx`), przewijanie nie przechodzi na tło.
- Liczby (rankingi, kalendarz, tydzień, serie tygodni, wyzwanie) liczą wszystkie treningi, także nieudostępnione.

## Reguły obliczeń

- **Szacowany max (1RM):** Epley, `ciężar * (1 + powtórzenia / 30)`, powtórzenia = zrobione + zapas (RIR = 10 − RPE). Seria bez RPE = RPE 10. Rozgrzewka się nie liczy.
- **RPE/RIR:** w bazie zawsze RPE 6–10 co 0,5; kto wybrał RIR (`profiles.effort_mode`), wpisuje 0–4, zapisuje się 10 − RIR. Wyniki w skali oglądającego.
- **Masa ciała w ćwiczeniu** (`equipment = 'masa ciała'`: pompki, dipy, podciąganie…): wpisany ciężar to dodatek; do siły liczy się masa ciała + dodatek (`setLoad`). Kolumna „+kg”. Objętość liczy tylko wpisany ciężar.
- **Układ bloczków i maszyny (zasada właściciela):** NIGDY nie zakładamy, że ciężar na maszynie = rzeczywiste obciążenie. Siła na uchwycie = ciężar ze stosu ÷ N układu N:1 (idealnie, bez tarcia) — do rekordów, wykresów i objętości (`effKg`, `setLoad`, `setKg`, `tagRatio`, `hasPulley` w `src/lib.js`). **Tylko ludzik i wynik 0–100** (wybór właściciela): każde ćwiczenie (także wyciąg i maszyna, bez 50%/70%) ma własne progi wprost ze Strength Level (`src/standards.js`: kg 1RM mężczyzny 80 kg [Novice, Intermediate, Advanced, Elite] ÷ 80 → Średniozaaw., Zaawansowany, Pro, Bóg; hantle = jedna hantla; ćwiczenia z masą ciała: powtórzenia przez Epleya 80×(1+p/30), z obciążeniem 80+dodatek; bez normy = oszacowane z podobnego, `~`; `null` = nie liczy się: plank, zwisy, spacer farmera, rowerek, russian twist; własne ćwiczenia = normy głównego ćwiczenia partii `GROUP_REF`). Najlepsze ćwiczenie w partii wybierane po wyniku 0–100 względem własnych progów. **Priorytet wolnego ciężaru:** seria z wyciągu/maszyny liczy się do ludzika tylko, gdy w ciągu 14 dni (przed albo po) w tej partii nie było serii na wolnym ciężarze (`groupLevels`). Przeliczników „podnoszących” wyniki właściciel nie chce. Rekordy/wykresy/objętość zostają w prawdziwych kg.
- **Wyrównanie płci** (`sexFactor`, `profiles.sex`): wyniki kobiet × zależnie od boju/partii (wyciskanie 1,85, przysiad 1,5, martwy 1,48; partie od 1,25 pośladki do 1,85 klatka). Ranking siły, objętość tygodnia, wyzwania z objętością/powtórzeniami, dodatkowa liczba w Ja vs. Mężczyźni i „nie podaję” = 1.
- **Ranking siły** (Wyniki): wybór Trójbój (domyślnie) / Wyciskanie / Przysiad / Martwy / Ogólna siła. Trójbój = suma szac. maksów (z wyrównaniem płci) z trzech bojów ÷ masa ciała; pojedynczy bój = jego szac. max ÷ masa ciała; Ogólna siła = wynik 0–100 z ludzika (`progressScore`, waga z profilu). Strzałka vs 30 dni temu. Waga nie jest pokazywana innym.
- **Ranking tygodnia:** od poniedziałku (czas lokalny), liczba treningów i objętość (ciężar × powtórzenia, bez rozgrzewki). **Serie tygodni:** tygodnie z rzędu z treningiem; bieżący bez treningu nie przerywa. **Wyzwanie miesiąca:** kolejne z listy w `src/socialData.js`.
- **Ludzik** (`src/levels.js`, `src/BodyMap.jsx`, `src/Figure.jsx`): najlepsze ćwiczenie w partii: szac. max × wyrównanie płci ÷ masa ciała (z dnia serii; dla innych z profilu) vs progi tego ćwiczenia. Poziomy i kolory (właściciela): Nowicjusz #48DDE0, Średniozaawansowany #B5E853, Zaawansowany #FF8A5B, Pro #F052A5, Bóg #D6B66F (napisy w kolorze `ink`); legenda bez „brak danych”. Na sylwetce kolor poziomu z bryłą (cieniowanie każdego mięśnia upieczone w kanale G mapy HD przez `tools/mapy/hd.py`: środek jaśniej, brzegi w cieniu, światło z góry, połysk) i poświatą wokół kolorowych partii; ciemne linie między mięśniami zostają prawie czarne (`Figure.jsx`). Skala 0–100: Nowicjusz 0–49, Średniozaawansowany 50–69, Zaawansowany 70–89, Pro 90–95, Bóg 96–100 (`BANDS`); wynik partii = początek przedziału + postęp (w Bogu do progu +25%), wynik sylwetki = średnia partii, poziom sylwetki z tego wyniku. Widok główny = najlepsze do dziś, „Wcześniej” = sprzed N mies. Progi wprost ze Strength Level (np. wyciskanie leżąc 0,94 / 1,23 / 1,55 / 1,89). Pod paskiem 0–100 nazwy poziomów (dwa rzędy). Orientacyjne.
- **Sylwetki:** **obrazki właściciela** `public/body/{w}{front|back}{1-5}.webp` (kobiety `w…`, wg `profiles.sex`), nie zastępować własnym rysunkiem. Mapy partii `*_map.png` (kanał R = numer partii, kolejność `GROUPS` w `Figure.jsx`) robi `tools/mapy/` (README tam; punkty partii i dorysowane podziały w `zones.json`; głowa, dłonie, stopy bez koloru). Aplikacja wyświetla wersje HD 3× (`public/body/hd/`, `tools/mapy/hd.py`, po zmianie map uruchomić ponownie); oryginały 330×557 to źródło (wyższej rozdzielczości właściciel nie ma).
- **Progres ćwiczeń:** zmiana szac. maksa od pierwszego do ostatniego treningu z 3 mies. **Regeneracja:** orientacyjny czas zależny od partii i liczby serii, złożone obciążają też partie pomocnicze (opisane w aplikacji jako szacunek).

## Wygląd

- Nazwa **BEYOND**: napis na logowaniu; logo (posąg, `public/logo.jpg`) w nagłówku i jako ikony.
- Domyślnie czarne tło, akcent `#b6ff2e`, czcionki Barlow Condensed (nagłówki, liczby) i Barlow.
- Motyw ciemny/jasny/systemowy i dowolny akcent (`profiles.theme`, `profiles.accent`, `src/theme.js`). Kolory w CSS tylko przez zmienne (`--lime`, `--accent-text`, `--on-accent`, `--fill*`, `--nav-bg`, `--menu-bg`), bez sztywnych kolorów.
- Duże pola serii, obsługa jedną ręką. Animacje tylko w odpowiedzi na działanie, z `prefers-reduced-motion`.
- Tło ze zdjęciem: `public/bg/start.jpg`, `wyniki.jpg`, `trening.jpg` (jeszcze brak, wtedy czarne).

## Plany na później

- Pokazywanie kroków i snu poza Profilem (dane już są w `health_daily`).
- Różne ekipy zamiast jednej wspólnej.
