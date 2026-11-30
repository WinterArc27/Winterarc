# BEYOND: aplikacja treningowa dla ekipy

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
- Zakładki: Start (wskaźnik regeneracji: 3 najbardziej zmęczone partie + „Zobacz więcej”; kolory: gotowe #008000, do gotowości < doby #FFFF00, > doby #8B0000; ostatnie treningi z przyciskiem Powtórz), Wyniki (rekordy po partiach mięśni, ranking siły; Progres: aktualna sylwetka przód+tył (kształt wg średniego poziomu), pod nią nazwa poziomu i skala 0–100 z kropką; klik = porównanie „Wcześniej → Teraz” z suwakiem 1–12 mies., przód/tył, legenda; niżej lista ćwiczeń posortowana po progresie z 3 mies. w % (3 pierwsze, reszta pod „Pokaż więcej”), pod nią kalendarz treningów osoby, klik = wykres 1/3/12 mies. w kg albo ×masa ciała z notatkami z dni; dziennik masy ciała z notatkami, suwakiem okresu 1–12 mies., tempem zmian kg/tydz. i wykresem), Ćwiczenia, Ekipa (podzakładki: Aktywność z reakcjami, Tydzień, Kalendarz, Ja vs, Wyzwanie), Profil (kategorie Konto / Trening / Wygląd: zdjęcie profilowe, imię, masa ciała, płeć, wybór RPE/RIR, odliczanie przerwy `profiles.show_rest`, motyw i kolor akcentu z kołem barw, suwakiem jasności i polem HEX; niżej lista osób; kalendarz jest tylko w Ekipie i w Wynikach pod progresem ćwiczeń). Na środku paska zielony przycisk treningu.
- Ekran treningu: opcjonalna nazwa treningu u góry (`workouts.name`, bez nazwy jak dotąd = partie mięśni), notatka pod nazwą ćwiczenia (`workout_exercises.note`), menu ⋯ przy ćwiczeniu (udostępnij ćwiczenie ekipie, unilateralnie, usuń; unilateralnie = ciężar z dwóch osobnych źródeł albo jedna ręka/noga: `exercises.unilateral` domyślnie, `workout_exercises.unilateral` w treningu, null = domyślne; `schema_v13_unilateralnie.sql`), przeciąganie ćwiczeń uchwytem ≡ przy nazwie (też w edycji), serie z ptaszkiem, seria rozgrzewkowa (kliknięcie numeru), RPE albo RIR z listy albo wpisywane ręcznie (ustawienie `profiles.effort_input`), nowe ćwiczenie dodaje się z jedną serią, a każda kolejna seria bierze podpowiedź z serii o tym samym numerze z ostatniego razu, a gdy jej tam nie było, z ostatniego miesiąca; bez historii seria jest pusta (`lastSets`); podpowiedzi z ostatniego razu (ciężar, powtórzenia, RPE jako przygaszony tekst w pustym polu z przerywanym obrysem; wpisanie zastępuje podpowiedź, ptaszek przepisuje ją do pustych pól; `hint` w serii), zdjęcie do ćwiczenia (ikona aparatu obok „udostępnione”, po udostępnieniu ćwiczenia przez ⋯), timer przerwy (można wyłączyć w Profilu); ćwiczenie ze wszystkimi seriami odhaczonymi zwija się do jednej linijki, klik rozwija (`open`); nietknięty trening (nowy bez ćwiczeń i nazwy albo edycja bez zmian) znika po przejściu do innej zakładki i po ponownym otwarciu aplikacji (`isPristine` w `src/App.jsx`). Po zapisie ekran „Trening zakończony” (`src/screens/Summary.jsx`), sekcja „Wynik”: przy każdym ćwiczeniu duża zmiana (+/−) i mały wynik 0–100 jak ludzik, względem najlepszego wyniku z poprzedniego tygodnia (albo ostatniego razu). Nad „Zakończ trening” pole „Udostępnij trening” (z opcją zdjęcia do treningu).
- Klik w trening na Start otwiera szczegóły (`src/screens/WorkoutView.jsx`): objętość, powtórzenia, serie, liczba rekordów; ludzik z siłą z tego jednego treningu (kolor tylko zaangażowane partie); rekordy (szac. max lepszy niż we wszystkich wcześniejszych treningach); ćwiczenia z seriami; „Zmień datę” zmienia dzień treningu (godzina zostaje).
- Zapisane treningi można edytować i usuwać (Start → Edytuj / Usuń). Edycja idzie przez funkcję `replace_workout_sets` w bazie (jedna transakcja).
- Udostępnianie: domyślnie trening jest nieudostępniony (`visibility = 'private'`). Odhaczenie „Udostępnij trening” daje wybór „Cała ekipa” albo „Wybrane osoby” z wyszukiwarką (`visibility` `crew`/`selected`, tabela `workout_shares`). Pojedyncze ćwiczenie można udostępnić ekipie przez ⋯ (`workout_exercises.shared_to_crew`): wtedy inni widzą w feedzie tylko te ćwiczenia. Udostępnione treningi są w feedzie Ekipy, można je otworzyć (ćwiczenia, serie, ciężary, czas) i dać reakcję 🔥/💪 pod treningiem lub ćwiczeniem (tabela `reactions`). Dostęp pilnuje funkcja `can_see_workout` w RLS.
- Feed: udostępnione pojedyncze ćwiczenia są pokazane od razu w całości (serie, notatka), z reakcjami i komentarzami. Pełne treningi: podsumowanie, klik = szczegóły. Komentarze (tabela `comments`, te same zasady co reakcje; usuwa autor albo właściciel treningu).
- Zdjęcia: prywatny koszyk Storage `photos` (`w/<trening>/…` właściciel, `c/<trening>/<autor>/…` komentarze), dostęp przez `can_see_workout`, linki podpisane na godzinę (`photoUrls`). Kolumny `photo_path` w `workouts`, `workout_exercises`, `comments` (komentarz może być samym zdjęciem). Feed pokazuje datę z godziną.
- Potwierdzenia: okno w aplikacji (`confirmDialog` z `src/Confirm.jsx`), nie `window.confirm`.
- Listy wyboru: własny komponent `src/Select.jsx` (nie używać systemowego `<select>`, bo na Windowsie daje białe litery na białym).
- Na razie „ekipa” = wszyscy w aplikacji. W przyszłości mają być różne ekipy: wtedy `visibility = 'crew'` trzeba zamienić na konkretną ekipę.
- Liczby (rankingi, kalendarz, ranking tygodnia, serie tygodni, wyzwanie) liczą wszystkie treningi, także nieudostępnione.
- Profil osoby (klik w imię): seria tygodni, kalendarz, jej udostępnione treningi.
- Dziennik masy ciała: tabela `body_weights` (dzień, waga, notatka), widoczna tylko dla właściciela. Najnowszy wpis aplikacja zapisuje do `profiles.body_weight_kg`, a zmiana wagi w Profilu dodaje wpis z dzisiejszym dniem (działa w obie strony). Tempo zmian = nachylenie prostej trendu (najmniejsze kwadraty) w kg/tydz.
- Zdjęcia profilowe: Supabase Storage, koszyk `avatars` (publiczny odczyt, zapis tylko do własnego folderu `<id>/`), link w `profiles.avatar_url`, komponent `src/Avatar.jsx` (zmniejsza do 320×320).
- Baza ćwiczeń: 139 wspólnych ćwiczeń w 11 partiach (nazwy poprawione w `schema_v12_nazwy_cwiczen.sql`, m.in. abduktor i adduktor na maszynie; `schema_v14_nowe_cwiczenia.sql`: wiosłowanie hantlami na ławce skośnej, uginanie bayesian, rotacja wewnętrzna/zewnętrzna na wyciągu; `schema_v15_przerwa_kelso.sql`: szrugsy Kelso); w filtrze sprzętu wyciąg jest pod „maszyna”, „Wszystkie sprzęty”, własne ćwiczenia każdego.
- Ustawienia w Profilu zapisują się automatycznie (bez przycisku Zapisz).
- **Superserie:** w treningu przycisk „Połącz w superserię” (albo ⋯ → „Superseria…”): wybierasz co najmniej 2 ćwiczenia w kolejności wykonywania. Ćwiczenia z tym samym `workout_exercises.superset_group` są połączone (znaczniki A1, A2…, lime pasek z lewej), kolejność w grupie zmieniasz w ⋯ („Wykonaj wcześniej/później”) albo przeciąganiem, „Rozłącz superserię”. Grupa z jednym ćwiczeniem przestaje być superserią (`cleanGroups`, `gatherGroups` w `src/screens/Workout.jsx`).
- **Układ bloczków:** ⋯ → „Układ bloczków” (1:1, 2:1, 3:1, 4:1), domyślnie 1:1 (jedna linka), zapis w `workout_exercises.pulley_ratio`. W polu kg zawsze wpisuje się ciężar ze stosu. `schema_v16_superserie_bloczki_jezyk.sql`.
- **Język PL/EN:** wybór tylko w Profilu (Wygląd), nie na logowaniu; zapis w `profiles.language` i w localStorage (`silownia_lang`). Teksty: klucz = polski tekst z kodu, `t('…')` z `src/i18n.jsx`, angielskie wpisy w `src/en.js` i `src/en2.js` (brak wpisu = pokazuje się polski). Nazwy ćwiczeń: `exercises.name_en` (poprawne angielskie nazwy z siłowni), w kodzie `exName(ex)` albo `exLabel(ex)`. Nowy tekst w aplikacji ma od razu dostać `t()` i wpis w `src/en2.js`.
- **Lista progresu ćwiczeń** (Wyniki → Progres): wiersz = nazwa, „Start: ciężar × powt.”, aktualny szac. max, zmiana w kg i mini-wykres (`src/Spark.jsx`), sortowanie Progres / Ostatnie / Najsilniejsze / A–Z.
- Długie wyjaśnienia: krótki opis + „?” rozwijający pełny tekst (`src/Info.jsx`).
- Okna (`.modal`) mają wysokość widocznej części ekranu (`--vv-h`, `--vv-top` z `src/main.jsx`), a przewijanie nie przechodzi na tło (`overscroll-behavior: contain`).

## Ważne reguły obliczeń

- **Szacowany max (1RM):** wzór Epleya, `ciężar * (1 + powtórzenia / 30)`, gdzie powtórzenia = zrobione + zapas (RIR = 10 − RPE). Seria bez RPE liczy się jak RPE 10. Serie rozgrzewkowe się nie liczą.
- **Układ bloczków (zasada właściciela):** NIGDY nie zakładamy, że ciężar na maszynie jest równy rzeczywistemu obciążeniu ćwiczącego. Nie ma i nie wolno dodawać uniwersalnych przeliczników (wyciąg = x% wolnego ciężaru, maszyna = y%, hantle = ciężar na wyciągu). Każde przeliczenie musi wynikać z mechanizmu konkretnego urządzenia i biomechaniki ćwiczenia, a przełożenie mechaniczne nie jest równoważnością siłową między ćwiczeniami. Jedyne przeliczenie w aplikacji: w obrębie jednego ćwiczenia siła na uchwycie = ciężar ze stosu ÷ N wybrane układu N:1 (idealnie, bez tarcia), do rekordów i wykresów tego ćwiczenia (`effKg`, `setLoad`, `tagRatio` w `src/lib.js`). Ranking siły liczy tylko trzy boje ze sztangą (układ 1:1). Objętość liczy wpisany ciężar.
- **Ćwiczenia z masą ciała** (`equipment = 'masa ciała'`: pompki, dipy, podciąganie…): wpisany ciężar to dodatek, do siły (szac. max, rekordy, ludzik, wynik 0–100, wykresy) liczy się masa ciała + dodatek (`setLoad` w `src/lib.js`; masa z profilu, a dla siebie w ludziku/podsumowaniu z dziennika wagi). Na ekranie treningu kolumna „+kg”. Objętość dalej liczy tylko wpisany ciężar.
- **RPE i RIR:** w bazie (`sets.rpe`) zawsze RPE 6–10 co 0,5. Kto w profilu wybrał RIR (`profiles.effort_mode`), wpisuje 0–4, a aplikacja zapisuje 10 − RIR. Wyniki pokazują wysiłek w skali oglądającego.
- **Wyrównanie płci** (`sexFactor` w `src/lib.js`, `profiles.sex`): wyniki kobiet mnożone zależnie od boju/partii (wyciskanie 1,85, przysiad 1,5, martwy 1,48; partie od 1,25 pośladki do 1,85 klatka). Działa w rankingu siły, objętości tygodnia, wyzwaniach z objętością/powtórzeniami i jako dodatkowa liczba w Ja vs. Mężczyźni i „nie podaję” = 1.
- **Ranking siły:** suma szacowanych maksów (z wyrównaniem płci) z wyciskania leżąc, przysiadu i martwego ciągu podzielona przez masę ciała. Strzałka porównuje z wynikiem sprzed 30 dni. Waga nie jest pokazywana innym.
- **Ranking tygodnia:** tydzień od poniedziałku (czas lokalny), liczba treningów i objętość (ciężar × powtórzenia, bez rozgrzewki).
- **Serie tygodni:** ile tygodni z rzędu był choć jeden trening; bieżący tydzień bez treningu nie przerywa serii.
- **Wyzwanie miesiąca:** wybierane automatycznie z listy w `src/socialData.js` (co miesiąc kolejne).
- **Poziomy partii (ludzik)** (`src/levels.js`, `src/BodyMap.jsx`, `src/Figure.jsx`): najlepszy szacowany max w partii z wybranego okresu × wyrównanie płci ÷ masa ciała, porównany z progami `THRESHOLDS` (Nowicjusz #004225, Średniozaawansowany #FFF200, Zaawansowany #FF7E30, Pro #7B1B38, Bóg #332440 — kolory ustalone przez właściciela, napisy na nich w kolorze `ink`). Poziom sylwetki = przedział, w który wpada średni wynik 0–100 partii z danymi; sylwetka to **obrazki właściciela** (`public/body/front1-5.webp`, `back1-5.webp`; dla kobiet `wfront1-5`, `wback1-5`, wybór wg `profiles.sex`; wycięte 1:1 z jego grafik, bez podpisów); do każdej mapa partii `*_map.png` (kanał R = numer partii, kolejność jak `GROUPS` w `src/Figure.jsx`), kolorowanie na canvasie z zachowaniem cieni. Mapy robi `tools/mapy/` (opis w README tam): każdy mięsień oddzielony liniami na obrazku dostaje partię z punktu w `zones.json`, a tam, gdzie obrazek nie ma linii (głównie sylwetki kobiet), są dorysowane linie podziału; głowa, dłonie i stopy bez koloru. Po zmianie obrazka trzeba poprawić `zones.json` i uruchomić skrypt. Nie zastępować ich własnym rysunkiem. Każda seria liczona względem wagi z jej dnia (dziennik wagi; dla innych osób waga z profilu). Widok główny = najlepsze wyniki do dziś; „Wcześniej” = najlepsze wyniki sprzed N miesięcy. Skala 0–100 (ustalona przez właściciela): Nowicjusz 0–49, Średniozaawansowany 50–69, Zaawansowany 70–89, Pro 90–95, Bóg 96–100 (`BANDS` w `src/levels.js`); wynik partii = początek jej przedziału + postęp w poziomie (w Bogu do progu Boga +25%), wynik sylwetki (`progressScore`) = średnia partii, a poziom sylwetki (`overallLevel`) wynika z tego wyniku. Pasek skali ma odcinki tej szerokości. Progi orientacyjne.
- **Progres ćwiczeń (lista):** zmiana szac. maksa od pierwszego do ostatniego treningu z 3 mies., w %.
- **Regeneracja** (`src/screens/Recovery.jsx`): orientacyjny czas zależny od partii i liczby serii, ćwiczenia złożone obciążają też partie pomocnicze. To szacunek, nie nauka, i tak jest opisany w aplikacji.

## Wygląd

- Nazwa: **BEYOND**. Na ekranie logowania napis BEYOND; logo (posąg z napisem, `public/logo.jpg`) w nagłówku aplikacji obok tytułu i jako ikony `public/icon-*.png`, `apple-touch-icon.png`.
- Domyślnie czarne tło, limonkowy akcent `#b6ff2e`, czcionki Barlow Condensed (nagłówki, liczby) i Barlow.
- Motyw ciemny/jasny/jak urządzenie i dowolny kolor akcentu: 6 gotowych + koło barw (`src/ColorWheel.jsx`) (`profiles.theme`, `profiles.accent`, `src/theme.js`). Kolory w CSS tylko przez zmienne (`--lime` tło akcentu, `--accent-text` tekst w akcencie, `--on-accent` tekst na akcencie, `--fill*`, `--nav-bg`, `--menu-bg`), bez sztywnych kolorów, żeby działały oba motywy.
- Duże pola do wpisywania serii, obsługa jedną ręką na siłowni.
- Tło ze zdjęciem na ekranach Start, Wyniki i Trening: pliki `public/bg/start.jpg`, `wyniki.jpg`, `trening.jpg` (właściciel jeszcze ich nie wgrał, bez nich tło jest czarne).
- Animacje tylko jako odpowiedź na działanie użytkownika, z poszanowaniem `prefers-reduced-motion`.

## Plany na później

- Sen i kroki wpisywane ręcznie w Profilu (automatyczny import z Apple Zdrowie wymaga natywnej aplikacji, na razie odpada).
- Różne ekipy (grupy znajomych) zamiast jednej wspólnej.
