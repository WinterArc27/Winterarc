# BEYOND: system projektowy

Jedno źródło zasad wyglądu i działania aplikacji. **Każda zmiana wyglądu i każdy nowy element powstaje według tego pliku** (patrz „0. Jak stosować”). Jeśli czegoś tu brakuje, najpierw dopisz zasadę, potem buduj.

Plik ma 5 części, o które prosił właściciel:
1. **Design System**: zasady ogólne, charakter, głos.
2. **Design Tokens**: kolory, odstępy, czcionki, zaokrąglenia, ruch, warstwy.
3. **UI Guidelines**: reguły wyglądu.
4. **UX Guidelines**: zasady wygody.
5. **Component Library**: gotowe elementy z wymiarami i stanami.

---

## 0. Jak stosować (obowiązkowe przy każdej zmianie)

Przed zmianą: przeczytaj części 2–5 dotyczące tego, co zmieniasz. Po zmianie, a przed commitem, przejdź tę listę. Każde „nie” = popraw przed wysłaniem.

1. **Tokeny:** w nowym CSS nie ma liczb ani kolorów na sztywno (odstęp, zaokrąglenie, rozmiar tekstu, kolor = `var(--…)`). Wyjątki: wymiary grafik, 1 px obramowania, wartości w `max()`/`calc()` wynikające z tokenów.
2. **Komponent:** użyłem istniejącego elementu z części 5 albo go rozszerzyłem. Nowy element = dopisany do części 5.
3. **Jeden rząd = jedna wysokość:** elementy obok siebie (pole + przyciski, chipy, kafelki) mają tę samą wysokość, zaokrąglenie i styl obramowania.
4. **Wyśrodkowanie:** ikona w przycisku jest na środku w pionie i poziomie (`inline-flex` + `align-items/justify-content: center`, SVG `display: block`).
5. **Nic nie wystaje** poza swoje miejsce (pasek, kartę, okno, ekran).
6. **Emoji tylko w treści społecznościowej** (🔥 💪 🏆 👋 🎉). Przyciski i interfejs = ikony SVG (część 3.5).
7. **Tekst:** przez `t()` z wpisem w `src/en2.js`; liczba i jednostka nierozdzielne (twarda spacja); brak sierot.
8. **Dotyk:** wszystko klikalne ma co najmniej 44×44 px (albo powiększony obszar kliknięcia).
9. **Stany:** są wciśnięty, wyłączony, wybrany, pusty, ładowanie i błąd (część 3.7).
10. **Motywy:** wygląda dobrze w ciemnym i jasnym motywie oraz z dowolnym akcentem (np. brązowym, nie tylko limonkowym).
11. **iPhone:** pola mają 16 px, klawiatura nie zasłania pola, `prefers-reduced-motion` wyłącza animacje.
12. **Dokumentacja:** nowe zasady i elementy dopisane tutaj; skrót zmiany w `CLAUDE.md`.

---

## 1. Design System (zasady ogólne)

**Charakter:** siłownia nocą. Ciemno, mocno, konkretnie. Wzór to Stronger (układ i wygoda), ale nic z niego nie kopiujemy.

**Zasady nadrzędne (w kolejności ważności):**
1. **Szybkość na siłowni:** zapis serii jedną ręką, między seriami, w kilka sekund.
2. **Liczby są najważniejsze:** ciężar, powtórzenia, wynik. Duże, czytelne, równej szerokości.
3. **Jeden akcent:** kolor akcentu wskazuje główne działanie i najważniejszą rzecz. Reszta jest neutralna.
4. **Spokój:** mało ramek, dużo powietrza, głębia przez jasność warstw, nie przez cienie.
5. **Uczciwość:** szacunki opisane jako szacunki; maszyna nie udaje wolnego ciężaru.
6. **Ekipa:** rywalizacja i motywacja widoczne, ale prywatne rzeczy (waga, plan, zdjęcia sylwetki) tylko dla właściciela.

**Głos (teksty w aplikacji):**
- Po polsku, krótko, na „ty”: „Zapisz”, „Zacznij”, „Dodaj serię”.
- Przyciski = czasownik w trybie rozkazującym. Etykiety = rzeczownik. Bez kropek na końcu etykiet i przycisków.
- Liczba z jednostką: „80 kg”, „12 powt.”, „3 tyg.”. Przecinek dziesiętny: „67,5 kg”.
- Błąd mówi, co się stało i co zrobić: „Nie udało się zapisać. Sprawdź internet i spróbuj jeszcze raz.”
- Pusty stan = jedno zdanie zachęty + działanie: „Zapisz pierwszy trening, a zobaczysz tu progres.”
- Bez żargonu programistycznego; skróty siłowe (RIR, RPE, 1RM) mają „?” z wyjaśnieniem.

---

## 2. Design Tokens

Wszystkie w `:root` w `src/styles.css`. Kolory akcentu (`--lime*`, `--accent-*`, `--on-accent`) wylicza `src/theme.js` z wyboru w Profilu, więc **nigdy nie zakładamy, że akcent jest limonkowy**. Jasny motyw nadpisuje te same nazwy w `:root[data-theme='light']`.

### 2.1 Kolory

| Token | Ciemny | Do czego |
|---|---|---|
| `--bg` | `#090909` | tło aplikacji (z poświatą akcentu u góry w `.app`) |
| `--card` / `--card-solid` | `#1c1c1e` | karty, wiersze list, kafelki, okna menu |
| `--fill` | biel 4% | tło drugorzędne (chipy, segmenty) |
| `--fill-2` | biel 6% | pola wpisywania, przyciski ikon |
| `--fill-3` | biel 8% | pola informacyjne w kartach, paski postępu |
| `--fill-4` | biel 16% | stan wciśnięcia, suwaki |
| `--line` | biel 8% | obramowania kart, pól, przycisków |
| `--text` | `#f3f3ee` | tekst główny |
| `--mute` | `#8f8f88` | opisy, podpisy, jednostki, podpowiedzi |
| `--lime` | akcent | główne działanie, wybrane, najważniejsza liczba |
| `--lime-soft` | akcent 14% | tło wybranego elementu |
| `--line-lime` | akcent 40% | obwódka wybranego elementu |
| `--accent-glow` | akcent 30% | poświata przycisku głównego |
| `--accent-text` | akcent czytelny na tle | napisy w kolorze akcentu |
| `--on-accent` | `#0b0b0b` | tekst i ikona na tle akcentu |
| `--danger` | `#ff6b5c` | usuwanie, błąd, regres, pominięty dzień |
| `--done` | `#2fbf71` | zrobione, progres |
| `--gold` | `#d6b66f` | rekord, cały tydzień zrobiony, 1. miejsce |

Kolory stałe właściciela, używane tylko w swoich miejscach:
- **Poziomy siły:** Nowicjusz `#48DDE0`, Średniozaawansowany `#B5E853`, Zaawansowany `#FF8A5B`, Pro `#F052A5`, Bóg `#D6B66F`. Tylko sylwetka, poziomy i wynik 0–100.
- **Regeneracja:** `#008000` gotowe, `#FFFF00` prawie, `#8B0000` regeneruje.
- **Kolory treningów w planie:** wybiera użytkownik.

### 2.2 Odstępy (`--sp-*`)

| Token | px | Do czego |
|---|---|---|
| `--sp-1` | 2 | drobne przesunięcia |
| `--sp-2` | 4 | ikona ↔ tekst w małych elementach |
| `--sp-3` | 6 | elementy w jednym rzędzie (pole + przyciski) |
| `--sp-4` | 8 | wiersze listy, chipy |
| `--sp-5` | 10 | karty pod sobą |
| `--sp-6` | 12 | kolumny w karcie, sekcje w karcie |
| `--sp-7` | 16 | margines ekranu, wcięcie karty, odstęp pod zakładkami |
| `--sp-8` | 20 | nad nagłówkiem sekcji |
| `--sp-9` | 24 | duże przerwy między blokami ekranu |
| `--sp-10` | 32 | koniec ekranu, puste stany |

Zasady:
- Bliżej = bardziej powiązane. Nagłówek sekcji ma większy odstęp nad sobą niż pod sobą.
- Odstęp w środku elementu jest mniejszy niż odstęp między elementami.

### 2.3 Zaokrąglenia (`--r-*`)

| Token | px | Do czego |
|---|---|---|
| `--r-xs` | 4 | paski postępu, małe znaczniki |
| `--r-sm` | 8 | miniatury, małe przyciski ikon w treści |
| `--r-md` | 12 | pola, przyciski, wiersze list, pola informacyjne |
| `--r-lg` | 16 | karty, przycisk „+” |
| `--r-xl` | 20 | kafelki partii, duże okna |
| `--r-pill` | 999 | chipy, etykiety stanu, znaczniki w jednej linijce |

Zasady:
- Element w środku ma mniejsze zaokrąglenie niż jego karta.
- Pigułka (`--r-pill`) tylko dla tekstu w jednej linijce. Tekst, który może się zawinąć, ma `--r-md`.

### 2.4 Typografia

Czcionki (zmiana 24.12, część 11): Inter na każdym urządzeniu. `--display` = ta sama rodzina. `--brand` (Barlow Condensed Italic) tylko dla napisu BEYOND. **Rozmiary w tabeli niżej od `--fs-xl` w górę zastępuje część 11.**

| Token | px | Do czego |
|---|---|---|
| `--fs-2xs` | 11 | drobne etykiety, znaczniki A1/2:1 |
| `--fs-xs` | 12 | podpisy pod liczbami, legenda, etykiety stanu |
| `--fs-sm` | 13 | opisy, `.mute.small` |
| `--fs-md` | 14 | tekst w kartach, chipy, notatki |
| `--fs-base` | 15 | przyciski, wiersze list |
| `--fs-input` | 16 | pola wpisywania (mniej = iPhone powiększa stronę) |
| `--fs-lg` | 18 | tytuły kart |
| `--fs-xl` | 22 | liczby w statystykach |
| `--fs-2xl` | 24 | nagłówki sekcji |
| `--fs-3xl` | 30 | nagłówki okien, duże wyniki |
| `--fs-4xl` … `--fs-8xl` | 34 / 38 / 44 / 52 / 76 | liczby-bohaterowie, nazwa treningu w karcie planu, wyniki na pełnym ekranie |

Większe niż 30 px tylko dla liczb-bohaterów (np. nazwa treningu w karcie planu 38 px, nagłówek ekranu).

Zasady:
- Liczby: `font-variant-numeric: tabular-nums` (kolumny się nie przesuwają).
- Nagłówki: `text-wrap: balance`. Akapity: `text-wrap: pretty`.
- `typo()` w `t()` dodaje twarde spacje po jednoliterowych słowach, między liczbą a jednostką i przed półpauzą.
- Waga czcionki: 500 zwykły tekst, 600 etykiety, 700–800 nagłówki i liczby. Nie więcej niż 3 rozmiary tekstu w jednej karcie.

### 2.5 Ruch, cienie, warstwy

**Ruch (zasady z Apple HIG, Material Design i przewodników o animacji UI):**
1. **Ruch ma cel:** pokazuje reakcję na dotyk, zmianę stanu, skąd coś przyszło albo sukces. Nigdy ozdoba.
2. **Częsta czynność = mało ruchu** (zmiana zakładki, odhaczenie serii); rzadki sukces może być bardziej widowiskowy (rekord, trofeum).
3. **Czasy (tokeny):**

| Token | Czas | Do czego |
|---|---|---|
| `--t-fast` | 120 ms | wciśnięcie, reakcja na dotyk |
| `--t-base` | 200 ms | zmiana stanu, pojawienie się elementu, zmiana zakładki |
| `--t-slow` | 300 ms | okno, ptaszek serii, „pop” |
| `--t-celebrate` | 500 ms | rekord, trofeum |

Nic ponad 500 ms (poza świętowaniem i odliczaniem przerwy). Wyjście szybsze niż wejście (ok. 75%).

4. **Krzywe:** wejście `--ease` (szybki start, miękkie hamowanie), wyjście `--ease-in`, sprężynka `--ease-spring` tylko przy sukcesie (ptaszek, rekord). Liniowo tylko pasek czasu przerwy.
5. **Reakcja od razu przy dotknięciu** (`:active`), nie po puszczeniu: przyciski i ptaszek `scale(0.94–0.97)`, wiersze listy 0,98, duże karty 0,99.
6. **Animujemy tylko `transform` i `opacity`** (płynne na iPhonie); bez animowania wysokości i układu.
7. **Ruch nigdy nie jest jedyną informacją** (stan widać też po kolorze i tekście). Animacje powtarzane mają limit (np. puls końca przerwy 3 razy, nie w nieskończoność).
8. **`prefers-reduced-motion`** wyłącza wszystko globalnie.
9. **Wibracja** (`navigator.vibrate`): krótka (10 ms) przy odhaczeniu serii, dłuższa przy rekordzie; tam, gdzie telefon nie obsługuje, po prostu jej nie ma.

Gotowe animacje: `sheet-in` (panel od dołu wysuwa się z dołu), `zoom-in` (podgląd zdjęcia), `day-in` (karta dnia w planie), `celebrate` („Trening zakończony”, raz), przejścia kolorów chipów i segmentów, `shake` (błędne działanie, zawsze z komunikatem), `pop` (ptaszek, znacznik), `draw` (kreska ptaszka), `rise` (okno, pasek przerwy, menu), `fade` (tło okna), `tab-in` (zmiana zakładki), `glow` (koniec przerwy), `pr-in`/`pr-pop` (rekord).

**Cienie:**
- `--shadow-1` i `--shadow-2`.
- W ciemnym motywie głębię daje jaśniejsza warstwa, cień tylko pod elementami unoszącymi się (powiadomienie, menu).

**Warstwy:** `--z-nav` 20, `--z-modal` 100, `--z-toast` 200.

**Dodatkowe kolory:** `--warn` / `--warn-soft` / `--warn-line` (ostrzeżenie, np. plateau), `--danger-line` (obwódka przycisku usuwania), `--scrim` (przyciemnienie pod oknem), `--shadow-3` (okna i powiadomienia).

---

## 3. UI Guidelines (wygląd)

### 3.1 Układ
- Jedna kolumna, maks. 520 px, margines ekranu 16 px (`.content`).
- Nagłówek ekranu: logo, tytuł (`--display`, duży), po prawej avatar albo działanie.
- Kolejność na ekranie: najważniejsze u góry (plan dnia, wynik), potem szczegóły, na końcu rzadkie działania.
- Dwie kolumny w karcie, gdy obok tytułu jest wolne miejsce: tytuł po lewej, opis po prawej, granica na środku (`.feed-sum.split`). Bez tytułu opis zajmuje całą szerokość.
- Statystyki: liczba duża (`--display`), pod nią podpis mały `--mute`. W linijce tekstu: „100 min · 9 ćwiczeń · 19 serii · 6059 kg”.

### 3.2 Hierarchia i warstwy
- Tło `--bg` → karta `--card` → pole `--fill-2`. Każda warstwa wyżej jest trochę jaśniejsza.
- Nie kładziemy karty na karcie w tym samym kolorze.
- Na ekranie jest jedno główne działanie (`.btn.primary`). Reszta to przyciski zwykłe.

### 3.3 Kolor
- Akcent tylko dla: głównego przycisku, wybranego elementu, aktywnej zakładki, najważniejszej liczby, linków.
- Kolory stanu (`--danger`, `--done`, `--gold`) tylko ze znaczeniem, nie do ozdoby.
- Tekst na kolorowym tle: `--on-accent` na akcencie, biały na ciemnych gradientach planu.
- Kontrast tekstu co najmniej 4,5:1 (`--mute` na `--card` spełnia; ciemniejszego szarego nie używamy do tekstu). `--accent-text` liczy `src/theme.js` tak, żeby miał 4,5:1 na karcie przy każdym akcencie (np. ciemny brąz → jasny odcień). Kolory właściciela w napisach (regeneracja) są rozjaśniane tylko w tekście, pasek zostaje w oryginale.

### 3.4 Krawędzie i wyrównanie
- **Nic nie wystaje** poza swoje miejsce. Przycisk „+” siedzi w całości w dolnym pasku, wyróżniony kolorem i kształtem.
- Elementy kończą się albo równo z krawędzią, albo z odstępem co najmniej `--sp-4`. Nigdy „prawie równo”.
- **Jeden rząd = jedna wysokość** (np. komentarz: pole, aparat i „Wyślij” mają po 44 px, `--r-md` i to samo obramowanie).
- Tekst zawijany obok znacznika zaczyna się pod tekstem, nie pod znacznikiem (`.pr-line`).
- Zakładki przewijane w bok wygasają przy krawędzi (maska), zamiast się urywać.
- Liczby w kolumnach są wyrównane (tabular-nums, równe szerokości kolumn).

### 3.5 Ikony i obrazy
- Ikony to SVG obrysowe: `viewBox 0 0 24 24`, `fill: none`, `stroke: currentColor`, grubość 1,8–2, końce zaokrąglone.
- Rozmiar: 22–24 px w pasku i przyciskach, 16–18 px w treści.
- Ikona w przycisku jest wyśrodkowana (`inline-flex`, `center`, SVG `display: block`).
- **Strzałki tylko jako ikona `Chevron`** (`src/Chevron.jsx`), nigdy znaki ‹ › ▾ ▸ ▴ w tekście (wyglądają różnie na różnych telefonach i tanio). Przy zwijanych sekcjach strzałka obraca się płynnie.
- **Emoji nie zastępują ikon w interfejsie** (np. aparat to ikona, nie 📷). Emoji są tylko w treści społecznościowej i w świętowaniu.
- Miniatury ćwiczeń: biały kwadrat `--r-sm`, 32–44 px. Sylwetki i grafiki właściciela nie są zastępowane rysunkami.
- Zdjęcia użytkowników: przycięte `object-fit: cover`, klik = podgląd na cały ekran.

### 3.6 Formularze
- Pole: wysokość 44 px (min.), `--fill-2`, obramowanie `--line`, `--r-md`, tekst 16 px, podpis nad polem (`label.field`).
- Fokus: obwódka w akcencie (`--lime`) + delikatna poświata `--lime-soft`.
- Pola liczbowe: `inputMode="decimal"` (kg) albo `numeric` (powtórzenia).
- Podpowiedź w pustym polu: przygaszony tekst, przerywany obrys.
- Notatki rosną z tekstem (`src/autoGrow.js`), bez przewijania w środku pola.
- Wybór z listy: `src/Select.jsx`, nie systemowy `<select>`.

### 3.7 Stany

| Stan | Wygląd |
|---|---|
| Wciśnięty | `transform: scale(0.94–0.99)` zależnie od wielkości, `--t-fast`, od razu przy dotknięciu |
| Wybrany | tło `--lime-soft` + obwódka `--line-lime` (chip/zakładka: tło `--lime`, tekst `--on-accent`) |
| Wyłączony | `opacity: 0.45`, bez reakcji |
| Fokus (klawiatura) | `outline: 2px solid var(--lime)`, `outline-offset: 2px` |
| Ładowanie | przygaszony tekst albo „…” w przycisku; nie pusty ekran |
| Pusty | jedno zdanie `--mute` + działanie, jeśli jest |
| Błąd | tekst `--danger` (`.err`) pod elementem, co zrobić; przycisk (albo pole), którego działanie się nie udało, lekko odbija na boki (`shakeLast()` z `src/shake.js` = ostatnio dotknięty element, albo `shake(el)`; 350 ms, maks. 5 px) + wibracja. Przycisku nie wyłączamy z powodu brakujących danych: po kliknięciu odbija i mówi, czego brakuje. Wyłączony zostaje tylko, gdy działanie jest niemożliwe z zasady (np. „następny miesiąc” w bieżącym) albo trwa zapis |
| Sukces | krótkie powiadomienie (`.pr-toast`) albo zmiana koloru na `--done` |

Etykieta stanu jest mniejsza niż to, czego dotyczy (np. „Regeneruje” to mała pigułka, nazwa partii zostaje najważniejsza).

### 3.8 Wykresy i dane
- Linia w kolorze akcentu, siatka `--chart-grid`, opisy `--chart-text`.
- Zawsze podpisany okres (suwak 1–12 mies.) i jednostka.
- Pierwszy i ostatni punkt opisane (Start · Teraz). Zmiana: + zielona, − czerwona, 0 szara.

### 3.9 Motywy
- Każdy element korzysta z tokenów, więc działa w ciemnym, jasnym i z każdym akcentem.
- Nowy kolor = nowy token w obu motywach.

---

## 4. UX Guidelines (wygoda)

### 4.1 Siłownia i jedna ręka
- Elementy klikalne co najmniej 44×44 px. Pola serii i ptaszek duże.
- Główne działania w dolnej połowie ekranu. „+” zawsze w pasku.
- Minimum pisania: podpowiedzi, ptaszek przepisuje wartości, plan wypełnia ćwiczenia.

### 4.2 Nawigacja
- 4 zakładki + „+” na środku dolnego paska. Aktywna zakładka w akcencie z kreską u góry.
- Okno zamyka „Zamknij”/„×” w prawym górnym rogu albo przeciągnięcie w dół (podgląd zdjęcia).
- Powrót wraca tam, skąd się przyszło (np. z edycji treningu do ekranu ćwiczenia).
- Klik w kartę = szczegóły; cała karta jest klikalna, nie tylko napis.

### 4.3 Klawiatura (iPhone)
- Pola 16 px, `maximum-scale=1` (bez powiększania strony).
- Przy pisaniu dolny pasek znika, aplikacja zajmuje część nad klawiaturą, a lista przesuwa się tylko wtedy, gdy pole jest schowane (`src/main.jsx`). Ekran nie skacze.
- Strzałki nad klawiaturą przechodzą między polami serii.

### 4.4 Dane i bezpieczeństwo
- Zapis automatyczny tam, gdzie się da (profil, plan).
- Usuwanie i porzucanie zawsze przez `confirmDialog` z opisem skutków.
- Nietknięty trening może zniknąć sam; trening z danymi nigdy.
- Niekompletna seria przy zapisie = okienko z listą, co jest niekompletne.

### 4.5 Informacja zwrotna
- Każde stuknięcie daje reakcję (wciśnięcie, zmiana koloru).
- Rekord: powiadomienie u góry + wibracja. Nowe trofeum: okno po treningu (do wyłączenia).
- Błąd sieci: komunikat i możliwość ponowienia; obrazki próbują się wczytać ponownie same.

### 4.6 Wyjaśnianie
- Krótki opis + „?” (`src/Info.jsx`) zamiast długich tekstów.
- Pierwsze użycie funkcji: jedna karta „Jak działa…” z „Rozumiem”, potem nigdy więcej.
- Liczby szacunkowe opisane jako szacunek.

### 4.7 Motywacja bez nachalności
- Sukcesy pokazujemy w chwili, gdy się zdarzają (rekord, trofeum, podium, seria tygodni).
- Każde wyskakujące okno da się wyłączyć w Profilu.
- Porównania z ekipą uczciwe (wyrównanie płci, siła względem wagi).

### 4.8 Prywatność
- Waga, plan, zdjęcia sylwetki: tylko właściciel.
- Udostępnianie zawsze z wyborem odbiorców; domyślne ustawienie widoczne przed zapisem.

### 4.9 Wydajność
- Obrazki z pamięcią podręczną (tydzień), bez leniwego ładowania w listach na iPhonie.
- Dane pobierane raz i liczone w aplikacji; pobieranie dodatkowe tylko, gdy jest coś nowego.

---

## 5. Component Library

Przed zrobieniem nowego elementu użyj albo rozszerz jeden z tych.

### 5.1 Przyciski

| Wariant | Klasa | Wygląd | Kiedy |
|---|---|---|---|
| Zwykły | `.btn` | `--fill`, obramowanie `--line`, `--r-md`, 12×16 px, 15 px | działania drugorzędne |
| Główny | `.btn.primary` | tło `--lime`, tekst `--on-accent`, 700 | jedno na ekranie |
| Niebezpieczny | `.btn.danger` | tekst `--danger`, przezroczysty | usuń, porzuć |
| Mały | `.btn.small` | 7×12 px, 13,5 px | w kartach, w rzędzie z innymi |
| Na całą szerokość | `.btn.block` | 100% | główne działanie karty/okna |
| Link | `button.link` | bez tła, akcent | „Zobacz więcej”, „Kto?” |
| Ikona | `.icon-btn` / `.cf-cam` | kwadrat, ikona SVG na środku | aparat, udostępnij, ⋯ |
| „+” w pasku | `.nav .fab` | 52×52, `--r-lg`, akcent, w całości w pasku | nowy trening |

Stany: wciśnięty `scale(0.97)`, wyłączony `opacity: 0.45`, fokus obwódka akcentu.

### 5.2 Karty i wiersze

| Element | Klasa | Wygląd |
|---|---|---|
| Karta | `.card` | `--card`, `--line`, `--r-lg`, 14×16 px, odstęp `--sp-5` |
| Karta wyróżniona | `.card.hot` | lewy pasek akcentu (np. własny trening w Ekipie) |
| Karta planu | `.card.plan-card` | gradient w kolorze treningu, tytuł 38 px wersalikami, pole partii `.plan-meta` (`--r-md`) |
| Wiersz listy | `.list-item` | `--card`, `--r-md`, 13×14 px, odstęp `--sp-4`; miniatura po lewej, wartość po prawej |
| Wiersz progresu | `.list-item.prog-row` | nazwa, start, szac. max, mini-wykres |
| Karta w Ekipie | `.card` + `.feed-sum` | avatar + imię + data; nazwa \| opis; partie; 4 statystyki; rekordy `.pr-line`; reakcje; komentarz |

### 5.3 Wybór i przełączanie

| Element | Klasa | Kiedy |
|---|---|---|
| Chip | `.chip` (`.on`), w `.chips` | filtry, szybki wybór; pigułka, przewijane w bok |
| Zakładki | `.tabs` (`.scroll`) | 2–5 widoków ekranu; przewijane wygasają przy krawędzi |
| Przełącznik segmentowy | `.seg` | 2–4 opcje jednej wartości (np. Tydzień/Miesiąc) |
| Kafelki partii | `.group-tile` | filtr partii z grafiką, 100×114 px |
| Lista wyboru | `src/Select.jsx` | wiele opcji, zamiast `<select>` |
| Suwak | `input[type=range]` / suwak z dwiema gałkami | okres, zakres powtórzeń |

### 5.4 Pola

| Element | Klasa | Uwagi |
|---|---|---|
| Pole | `input`, `label.field` | 16 px, 44 px wysokości, podpis nad polem |
| Notatka | `textarea.note` | 14 px, rośnie z tekstem |
| Pole serii | w `Workout.jsx` | duże cyfry `--display`, podpowiedź przygaszona |
| Komentarz | `.comment-form` | pole + aparat `.cf-cam` + „Wyślij”, wszystko 44 px i `--r-md` |

### 5.5 Okna i komunikaty

| Element | Gdzie | Kiedy |
|---|---|---|
| Okno | `.modal`, `.modal-head`, `.modal-body` | pełny ekran, wysokość widocznej części, „Zamknij” po prawej |
| Potwierdzenie | `confirmDialog`, `askSwap` (`src/Confirm.jsx`) | usuwanie, porzucanie, wybór 2–3 opcji |
| Panel od dołu | lista reakcji „Kto?” | krótka lista bez opuszczania ekranu |
| Powiadomienie | `.pr-toast` | sukces u góry, sam znika po ok. 2,6 s, klik zamyka |
| Podpowiedź „?” | `src/Info.jsx` | wyjaśnienie pojęcia |
| Karta „Jak działa” | jednorazowa, z „Rozumiem” | pierwsze użycie funkcji |

### 5.6 Znaczniki

| Element | Klasa | Wygląd |
|---|---|---|
| Rekord | `.badge` w `.pr-line` | akcent, `--display` 800, `--r-sm` |
| Nowy w ekipie | `.new-pill` | pigułka z obwódką akcentu, bez zawijania |
| Stan regeneracji | `.recov-tag` | mała pigułka w kolorze stanu |
| Superseria / bloczki | A1, 2:1 | małe znaczniki przy nazwie |

### 5.7 Grafika i dane

| Element | Plik | Kiedy |
|---|---|---|
| Avatar | `src/Avatar.jsx` | zdjęcie profilowe w kółku |
| Miniatura ćwiczenia | `src/ExThumb.jsx` | lista, trening, plan, Ekipa |
| Ikona partii | `src/GroupIcon.jsx` | nagłówki partii, filtr |
| Sylwetka | `src/Figure.jsx`, `src/MiniFigure.jsx` | poziomy siły, trenowane partie |
| Medal | `src/Medal.jsx` | trofea |
| Wykres | `src/Chart.jsx` | historia wyniku, masa ciała |
| Mini-wykres | `src/Spark.jsx` | trend w wierszu |
| Podgląd zdjęcia | `src/Lightbox.jsx` | pełny ekran, szczypanie, w dół = zamknij |
| Kalendarz / lata | `Calendar`, `YearsGrid` (`src/SocialUI.jsx`) | aktywność w czasie |

---

## 6. Historia ustaleń z właścicielem (stosować zawsze)

- Przycisk „+” w całości w pasku, wyróżniony kolorem i kształtem; nic nie wystaje.
- Partie w karcie planu: jedno pole `--r-md` (nie pigułka), od największej liczby serii.
- Ekipa: nazwa treningu | opis dla ekipy; pod spodem partie od największej liczby serii; 4 statystyki zamiast „szczegóły”.
- Aparat w komentarzu: ikona SVG, wyśrodkowana, przycisk jak reszta rzędu.
- Notatki bez przewijania, rosną z tekstem, 14 px.
- Etykiety stanu małe; nazwy najważniejsze.
- Karty `#1c1c1e`, delikatna poświata akcentu na tle.
- Błędne działanie (np. „Zakończ trening” bez serii albo bez ćwiczeń): przycisk odbija na boki i pojawia się komunikat; przycisk nie jest wyłączany, żeby było wiadomo, czego brakuje.
- Przełączniki zakładek (`.tabs`, `.seg`) jak w iOS: wybrana = jaśniejsza neutralna płytka, nie neon. Wybrany chip filtra = stonowany akcent (`--lime-soft`). Małe liczby i procenty zwykłą czcionką (`--body`, 600), wąska czcionka nagłówkowa tylko dla dużych liczb. Jednostka przy dużej liczbie mniejsza i przygaszona, opis („szac. max”) pod liczbą.
- Akcent tylko dla działań, wybranych elementów i aktywnej zakładki: nagłówki sekcji i liczby w kartach są neutralne (`--text`), znaczek „REKORD” w stonowanym złocie (`--gold`, znaczenie: rekord), paski przewijania ukryte.
- Poświata tła u góry bardzo delikatna (akcent 4%, szeroka, bez jasnego środka).
- Animacje tylko tam, gdzie coś się pojawia, zmienia albo udało; żadnych animacji przy samym wczytaniu ekranu, pasków postępu „rosnących” na wejściu ani powtarzanych ozdobników.
- Poświata trenowanych partii (mała sylwetka w kartach treningów, kafelki partii, sylwetka w szczegółach treningu) i poświata przycisku „+” o połowę słabsze niż pierwotnie: akcent ma podkreślać, nie świecić.
- Odbicie przy błędzie wszędzie, gdzie można coś zrobić źle: zakończenie treningu, zapis edycji, data z przyszłości, waga (pusta albo spoza 20–400 kg), logowanie i rejestracja, nowe ćwiczenie bez nazwy, pusty komentarz, start treningu z planu bez ćwiczeń, superseria z mniej niż 2 ćwiczeniami, błędy zapisu.
- Odbicie przy błędzie delikatne (maks. 5 px). Wiersz z etykietą stanu i paskiem pod spodem: odstęp `--sp-3` nad paskiem, `--sp-7` między wierszami (regeneracja).
- Ruch według części 2.5: zmiana zakładki z delikatnym pojawieniem, ptaszek serii rysuje się kreską z wibracją, puls końca przerwy tylko 3 razy.
- Przegląd 14.12.2026: wszystkie odstępy, rozmiary tekstu i zaokrąglenia w CSS i stylach ekranów na tokenach (zostały tylko 1 px, wartości ujemne do wyśrodkowania i wymiary układu > 32 px); małe przyciski mają obszar stuknięcia 44 px; emoji zostały tylko w treści społecznościowej i świętowaniu.
- **Cienie kafelków (14.12):** karty, kafelki partii i przyciski na całą szerokość mają warstwowy cień (`--elev-card`, `--elev-btn`, `--elev-accent` dla głównego przycisku): ostry blisko + miękki dalej, w ciemnym motywie jasna krawędź u góry (światło z góry). Karta w karcie / w oknie bez cienia. Przyciski obrysowane (danger) bez cienia. Żadnych cieni wpisanych na sztywno.
- **Wiersz serii (14.12):** nagłówki kolumn małe, wersaliki; numer serii w małym kwadracie 32 px na tle `--fill-3`, bez obrysu; zrobiona seria = tło akcentu 7%, liczby białe (nie limonkowe); nieodhaczony ptaszek na szarym tle, po odhaczeniu pełny akcent; „+ Dodaj serię” na całą szerokość, spokojne tło, tekst w `--accent-text`.
- **Pakiet 8 ulepszeń (14.12):**
  1. Nagłówek i pasek dolny rozmyte (`blur(20px) saturate(180%)`), lista przewija się pod nimi; nagłówek dostaje tło i linię dopiero po przewinięciu (`.header.scrolled`). Wysokości `--hdr-h` / `--nav-h` mierzy `App.jsx`. Elementy przyklejone do dołu listy liczą `--nav-h`.
  2. Jednostka przy liczbie przez `<U>` (`src/Num.jsx`): mniejsza, zwykła czcionka, szara.
  3. Ładowanie = `<Skeleton>` (szare zarysy kart), nie „Ładuję…”.
  4. Grupowane listy: kolejne `.list-item` / `.pick-row` łączą się w jeden blok z cienkimi liniami; ustawienia w `.card.grouped` z liniami między polami. Nagłówki zwijanych sekcji Profilu zostają duże (mały podpis wyglądał tam pusto).
  5. `<CountUp>` (`src/Num.jsx`) tylko w podsumowaniu po treningu (cztery statystyki, 0,9 s, wyłączone przy „ogranicz ruch”). Nigdzie indziej (decyzja właściciela 14.12).
  6. Każdy klikalny kafelek lekko się wciska (`scale(0.98)`).
  7. Pusty stan = `<Empty icon text>`: ikona w kółku + jedno zdanie (+ przycisk).
  8. Awatary: rozmiary 32 (listy) / 40 (nagłówek, feed) / 72 (profil), cienka obwódka `--line-strong`.
- **Zdjęcie profilowe (14.12):** po wyborze pliku kadrowanie (`AvatarCrop`): przesuwanie, przybliżanie dwoma palcami / suwakiem / kółkiem, okrągły podgląd, zapis 480×480 JPEG.
- **Pasek dolny na iPhonie (14.12):** przyciski kończą się tak, żeby kreska iPhone'a była na środku między nimi a dolną krawędzią ekranu (`max(--sp-4, safe-area − 13px)`).
- **Ikony (15.12):** zamiast emoji kolorowe ikony SVG z gradientem (`src/Icon.jsx`: ogień, puchar, mięsień, konfetti). Nowe ikony w aplikacji dodawać tam, nie jako emoji.
- **Rekordy (15.12):** w podsumowaniu złota karta „N nowych rekordów” (ćwiczenie, szac. max, +kg); w trakcie treningu złoty puchar w miejscu numeru serii z rekordem.
- **Przerwa (15.12):** duży licznik (`--fs-6xl`), tyknięcia na 3-2-1 i dwa tony na koniec (`src/beep.js`).
- **Talerze i zwinięte ćwiczenia (15.12):** kalkulator talerzy pod serią sztangi (po kliknięciu w pole kg): rysunek strony gryfu + liczby na „pigułkach” w kolorach talerzy (25 czerwony, 20 niebieski, 15 żółty, 10 zielony, 5 biały, 2,5 czarny, 1,25 i mniejsze srebrne), tekst na pigułce ciemny albo biały dla kontrastu. Skończone ćwiczenie zwija się do linijki: znaczek (✓ albo złoty puchar przy rekordzie), „3 serie · 30 kg × 7, 7, 6”, strzałka w dół.

## 7. Zasady z UI/UX Pro Max (15.12)

Źródło: skill „UI/UX Pro Max” (nextlevelbuilder/ui-ux-pro-max-skill, licencja MIT), lista „Pre-Delivery Checklist” i „Quick Reference” §1–§3. Stosować przy każdej zmianie wyglądu, razem z listą z części 0:

1. **Kontrast:** zwykły tekst ≥ 4,5:1, duży (≥ 24 px albo ≥ 18,7 px pogrubiony) ≥ 3:1; ikony niosące znaczenie ≥ 3:1. Ciemny i jasny motyw sprawdzać osobno.
2. **Dotyk:** każdy klikalny element ≥ 44×44 px (jak mały wizualnie, to niewidoczny większy obszar `::after`, jak `.btn.small`, `.chip`, `.react`, `.avatar`, `.linklike`); min. 8 px między celami; reakcja na dotyk ≤ 100 ms (`:active`), bez przesuwania układu.
3. **Ikony:** żadnych emoji jako ikon (tylko `src/Icon.jsx` / SVG); jeden styl ikon na danym poziomie; ikony obok tekstu ukryte przed czytnikiem (`aria-hidden`), same ikony w przyciskach z `aria-label`.
4. **Wydajność:** obrazki webp, rezerwowane miejsce (szkielety, stałe wysokości), żadnych skoków treści; ciężkie liczenie poza otwieraniem ekranu.
5. **Ruch:** każda animacja wyłączona przy „ogranicz ruch”; wyjście szybsze niż wejście; jedna animacja = jedno znaczenie.
6. **Formularze:** widoczna etykieta (nie sam placeholder), błąd przy polu, przycisk w trakcie zapisu zablokowany z „Zapisuję…”.
7. **Bezpieczne obszary:** nic klikalnego pod wycięciem ani przy kresce iPhone'a; lista nie chowa się pod paskami (`--hdr-h`, `--nav-h`).
8. **Offline:** jasny komunikat i działanie bez sieci (karta „Czeka na internet”).

Wynik pierwszego audytu (15.12, 375 px, 4 zakładki): emoji tylko w treściach wpisanych przez ludzi (imiona, opisy) – zostają; poprawione obszary dotyku zdjęcia w nagłówku (40 px), zakładek-pigułek (37 px), reakcji (36 px) i imion-linków (32 px); kontrast: pigułka „Regeneruje” miała 3,9:1 (za mało przy 12 px) – kolor rozjaśniony do ok. 5,7:1; reszta tekstów bez błędów.

## 8. Pięć zasad (15.12, od właściciela)

1. **Koncentryczne zaokrąglenia:** promień wewnętrzny = zewnętrzny − odstęp. Karta `--r-card` 24 px, padding 16 → pola, przyciski, bloki w karcie `--r-in-card` 8 px (reguła w `styles.css`). Pigułki (`--r-pill`) zostają pigułkami.
2. **Siatka co 4 px:** odstępy tylko 4/8/12/16/20/24/32 (`--sp-2…10`); `--sp-3` = 8 (było 6), `--sp-5` = 12 (było 10); 2 px (`--sp-1`) tylko na drobne wyrównania.
3. **Głębia z trzech warstw:** cienie `--elev-*` = ostry blisko + miękki średni + szeroki daleki (+ jasna krawędź u góry w ciemnym motywie).
4. **Wysokość powierzchni:** w ciemnym motywie im wyżej, tym jaśniej: tło `--bg` #090909 < karta #1c1c1e < okna/menu/listy wyboru `--menu-bg` #2c2c2e (było #1b1b19, ciemniejsze niż karta).
5. **60:30:10:** ~60% neutralne tło, ~30% karty i tekst, ~10% akcent (główny przycisk, „+”, aktywna zakładka, ptaszki, kluczowe liczby). Akcentu nie używać do zwykłych nagłówków, ramek ani tła kart.

- **Paleta ciemna (15.12, ocena):** tło prawie czarne #090909 i karty #1c1c1e to układ jak w ciemnym trybie iOS (systemBackground / secondarySystemBackground) – zostaje (OLED, dobra czytelność, karty wyraźnie oddzielone). Akcent jako wypełnienie musi mieć ≥ 3:1 względem tła: zbyt ciemny akcent wybrany w Profilu jest automatycznie rozjaśniany w tym samym odcieniu (`visibleAccent` w `theme.js`). Własny trening w feedzie: cienka ramka akcentu dookoła zamiast paska z lewej (pasek z jednej strony + zaokrąglenie = krzywo).
- **Udostępnianie przy kilku ekipach (16.12):** wybór ekip nie nad opisem, tylko pod przyciskiem „Cała ekipa”, jako lista z ✓ (ten sam wygląd co „Wybrane osoby”); pod każdą zaznaczoną ekipą jej pole opisu, a pole opisu u góry znika (zostaje tylko aparat). Przy „Wybrane osoby” i przy jednej ekipie opis u góry jak dotąd. Przy jednej ekipie nic się nie pokazuje.
- **Talerze (19.12):** kalkulator używa tylko 20, 10, 5, 2,5, 1,25 kg (+ 1 i 0,5 przy małych talerzykach); bez 25 i 15.

## 9. Przegląd całej aplikacji (24.12)

Każdy ekran obejrzany na 360 i 375 px, w ciemnym i jasnym motywie, z różnymi akcentami i na pustym koncie. Nowe zasady:

1. **Wartość po prawej się nie łamie** (`.li-val`, `.rec-val`), zawija się nazwa po lewej. Kolumna wartości jest zawsze w tym samym miejscu.
2. **Znaki ⋯ × + − w przyciskach tylko jako `src/Glyph.jsx`** (SVG na środku), strzałki tylko `Chevron`.
3. **Opisy na jaśniejszych powierzchniach** (okna, menu, pasek przerwy) mają jaśniejsze `--mute`; na kolorowej karcie planu podpis to `--text` 82%.
4. **Awatar bez zdjęcia jest neutralny**, numery miejsc i wyniki w rankingu też (`--text`). Rekordy zawsze w złocie (`--gold`), nie w akcencie.
5. **Masa ciała bez dodatku** to „10 powt.”, nie „0 kg × 10” (`setText` w `src/lib.js`).
6. **Rekordy ekipy:** jeden blok na partię; po lewej ćwiczenie, osoba i „Twój”, po prawej wynik.
7. **Nazwa obok miniatury** zawija się obok niej, nigdy pod nią (`.ex-name`).
8. **Bez paska koloru z jednej strony karty** (także w edycji planu: kolor pokazuje kropka przy nazwie). Siedem dni tygodnia w jednym rzędzie.
9. **Uważać na wspólne nazwy klas:** `.ring` i `.unit` trafiały w obce style (wielkie kółko przy pominiętym dniu, „kg” w osobnej linii). Reguły typu `.x span` pisać z `>`.

## 10. Typografia (24.12)

Źródła: Apple HIG (Typography), WCAG 2.2 (1.4.12 Text Spacing), Butterick „Practical Typography”, polskie normy składu (BN-76/7440-02, PN-68/N-01050).

1. **Wielkość:** nic poniżej 11 px (minimum Apple dla iPhone'a), pola wpisywania 16 px.
2. **Interlinia (tokeny):** nagłówki i liczby `--lh-tight` 1,1; przyciski i etykiety `--lh-snug` 1,3; opisy i akapity `--lh-body` 1,45. Nigdy w px.
3. **Światło liter:** małe wersaliki `--track-caps` 0,06em, duże `--track-caps-lg` 0,015em. Zwykły tekst bez zmian.
4. **Prawdziwe odmiany czcionki:** `font-synthesis: none`; pochylenie „BEYOND” i nazwy poziomu to osobny plik Barlow Condensed 800 Italic. Dostępne grubości: Barlow 400/500/600, Barlow Condensed 600/700/800.
5. **Czcionka wąska tylko dla nagłówków i dużych liczb.** Przełączniki (`.seg`) mają tę samą czcionkę co zakładki (`.tabs`).
6. **Cyfry równej szerokości** w każdej kolumnie liczb i przy licznikach; liczby w kolumnie do prawej.
7. **Twarda spacja:** liczba i jednostka („80 kg”), „RIR 2”, „×” w serii, jednoliterowe słowa. Półpauza i kropka „·” nigdy nie zaczynają wiersza. Teksty przez `t()` robią to same (`typo()`); sklejane ręcznie: `\u00A0`.
8. **Tysiące:** odstęp dopiero od pięciu cyfr: 4920, ale 12 450 (`fmt`).
9. **Miesiące i dni małą literą**; wielka tylko na początku wiersza (`.cap-first`, nie `text-transform: capitalize`).
10. **Bez samotnych słów:** nazwy i tytuły `text-wrap: balance`, akapity `pretty`.
11. **Wyrównanie:** tekst do lewej; do środka tylko krótkie rzeczy (pusty stan, podpis pod grafiką). Bez justowania.
12. **Odporność:** przy odstępach z WCAG (interlinia 1,5, litery 0,12em, słowa 0,16em) żaden tekst nie może się uciąć.

## 11. Wygląd jak w dużych aplikacjach (24.12)

Właściciel oddał decyzję („zdaję się na ciebie, ma wyglądać mega profesjonalnie”). Wzorce: Apple HIG, Hevy, Strong, Strava. Ta część zastępuje wcześniejsze ustalenia, gdy są sprzeczne.

1. **Jedna czcionka:** Inter wszędzie (systemowa na iPhonie właściciela była za gruba i za szeroka). Hierarchię robi wielkość i grubość 400 / 500 / 600; **700 i więcej nie używamy**. Odstępy liter: tekst −0,011em, duże napisy −0,022em. Zastępuje punkty 4–5 części 10.
2. **Skala dużych rozmiarów:** xl 20, 2xl 22, 3xl 24, 4xl 28, 5xl 30, 6xl 32, 7xl 48. Pola serii 18.
3. **Nagłówek ekranu:** tytuł do lewej, 32 px. Logo i BEYOND tylko na Start, na innych zakładkach sam tytuł.
4. **Bez zbędnych podpisów:** pole, które samo mówi, czym jest (wybór osoby), nie ma etykiety; zostaje `aria-label`.
5. **Wynik siły:** duża liczba „80/100” po lewej, poziom w pigułce po prawej, pod spodem skala.
6. **Karta w Ekipie:** osoba i data, tytuł, opis na całą szerokość, statystyki w kolumnach, partie, rekordy z pucharem. Zastępuje układ dwukolumnowy i znaczek REKORD przy każdej linijce.
7. **Kolor niesie liczba, nie tło:** podsumowanie = kolor zmiany. Wyjątki: karta planu na Start i **podium w rankingu: całe tło złote / srebrne / brązowe (decyzja właściciela)**.
8. **Dolny pasek:** aktywna zakładka tylko kolorem ikony i podpisu, bez kreski.
9. **Edycja planu:** nazwa, zamiana i usuwanie w pierwszym rzędzie; serie i zakres w drugim.
10. **Wzrost zielony (`--up`), spadek czerwony (`--danger`)**, nigdy w kolorze akcentu.

## 12. Spokojny Start (24.12)

Właściciel: „coś mi tu mega nie gra, coś jest brzydkie”. Przyczyny i zasady na przyszłość (ważniejsze niż wcześniejsze części):

1. **Główny przycisk nigdy na tle w tym samym kolorze.** Karta planu jest neutralna; kolor treningu to mała kropka, postęp tygodnia to kreski (cały tydzień = złote), „Zrobione” na zielono.
2. **Bez pudełek w pudełkach:** partie jako zwykła szara linijka, trzy pierwsze i „+2”.
3. **Kolory stanu stonowane:** `--rec-ok`, `--rec-mid`, `--rec-low` zamiast czystego #008000 / #FFFF00 / #8B0000. Status to kolorowy tekst („za ok. 11 h”), nie pigułka.
4. **Najpierw najważniejsze:** szczegóły („ostatnio 2 dni temu, 4 serie”) i zastrzeżenie o szacunku dopiero po „Zobacz więcej”.
5. **Szarości bez odcienia:** `--text` #f5f5f7, `--mute` #98989f. Tło płaskie #090909, bez poświaty, takie samo jak pasek telefonu.
6. **Karty bez ramki w ciemnym motywie** (`--card-line`), promień 20, elementy w środku 12. Bez jasnej kreski u góry kart i przycisków.
7. **Dni tygodnia:** wybrany dzień to kółko na liczbie, nie duża pigułka.
8. **BEYOND raz:** na Start sam napis, bez obrazka logo z tym samym napisem.

## 13. Wygląd ze zrzutów właściciela (24.12) — obowiązuje, ważniejszy niż części 11–12

Właściciel przysłał zrzuty aplikacji, której wygląd mu się podoba: „ma być wzięty sam wygląd”, **bez zmiany funkcji, układu i informacji**. Bierzemy styl (barwy, promienie, proporcje), nie grafiki, ikony ani logo.

1. **Warstwy (ciemny):** tło `--bg` #1c1c1d, karta #252526, tor zakładek i dolny pasek `--track` / `--nav-bg` #131314 (ciemniej niż tło), okna #303032. Płasko: bez cieni, bez ramek kart.
2. **Kształty:** karty 28 px, padding 20, odstęp 8; zakładki, przełączniki, przyciski i chipy to pigułki; miniatury zaokrąglone 26%.
3. **Dwie czcionki o różnych rolach:** `--hero` (Barlow Condensed 600) tylko dla tytułu ekranu, nazwy treningu na karcie planu, okien i liczb-bohaterów (wynik, przerwa, czas). Cała reszta Inter 400 / 500 / 600; 700 tylko nagłówki sekcji.
4. **Zakładka wybrana:** pigułka z obwódką w akcencie i delikatną poświatą od dołu, tekst biały.
5. **Karta planu:** gradient w kolorze treningu (zrobiony = zielony, cały tydzień = złoty, dzień wolny = akcent; bez czerwieni dla „niezrobiony”), biały tekst, biały przycisk.
6. **Dni tygodnia:** wybrany dzień = duża biała pigułka, liczby białe, kropki 8 px (pominięty = obwódka).
7. **Dolny pasek:** unosząca się pigułka, aktywna zakładka = czarna pigułka z białą ikoną i podpisem; „+” okrągły. Treść miękko znika pod paskiem i nagłówkiem.
8. **Regeneracja:** wszystkie opisy widoczne jak dawniej, stan w stonowanej pigułce.
9. Na Start znowu logo i BEYOND.

## 14. Poziomy cienia (24.12, właściciel)

Cień leciutki, prawie niezauważalny. Im głębiej leży warstwa, tym większy i bardziej miękki cień: karta na tle `--elev-card` > karta w karcie albo w oknie `--elev-mid` > pole, przycisk, miniatura na karcie `--elev-btn`. Przezroczyste elementy (przycisk z samą obwódką, zrobiona seria) bez cienia. Zmienia punkt „bez cieni” z części 13.

Tło ciemnego motywu przyciemnione do #131315 (właściciel 24.12: „żeby było widać ten cień”), karta #252526, tor i dolny pasek #1b1b1d. Na ciemniejszym tle czarny cień słabnie, więc jest odpowiednio mocniejszy (0,5 / 0,22 / 0,26).
