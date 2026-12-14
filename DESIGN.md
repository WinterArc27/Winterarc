# BEYOND: system projektowy

Jedno źródło zasad wyglądu i działania aplikacji. Wzór to aplikacja Stronger: ciemno, dużo powietrza, duże liczby, obsługa jedną ręką na siłowni. Nowy ekran albo element powstaje z tego, co jest niżej. Jeśli czegoś tu brakuje, najpierw dopisz zasadę, potem buduj.

## 1. Design tokens

Wszystkie w `:root` w `src/styles.css`. Kolory akcentu wylicza `src/theme.js` z wyboru w Profilu. W CSS nie wpisujemy liczb ani kolorów na sztywno, tylko `var(--…)`.

### Kolory

| Token | Ciemny | Do czego |
|---|---|---|
| `--bg` | `#090909` | tło aplikacji |
| `--card` / `--card-solid` | `#1c1c1e` | karty, wiersze list, kafelki |
| `--fill`, `--fill-2`, `--fill-3`, `--fill-4` | biel 4 / 6 / 8 / 16% | pola, przyciski drugorzędne, stany wciśnięcia |
| `--line` | biel 8% | obramowania kart i pól |
| `--text` | `#f3f3ee` | tekst główny |
| `--mute` | `#8f8f88` | opisy, podpisy, podpowiedzi |
| `--lime` | akcent (domyślnie `#b6ff2e`) | główne działanie, zaznaczenie, wyróżnione liczby |
| `--lime-soft`, `--line-lime`, `--accent-glow` | akcent 14 / 40 / 30% | tło wybranego, obwódka wybranego, poświata |
| `--accent-text` | akcent czytelny na tle | napisy w kolorze akcentu |
| `--on-accent` | `#0b0b0b` | tekst na przycisku w kolorze akcentu |
| `--danger` | `#ff6b5c` | usuwanie, regres, pominięty dzień |
| `--done` | `#2fbf71` | zrobione, progres |
| `--gold` | `#d6b66f` | rekord, cały tydzień zrobiony, 1. miejsce |

Kolory poziomów siły (Nowicjusz → Bóg) są stałe, opisane w `CLAUDE.md`, i służą tylko do sylwetki, poziomów i wyników 0–100.

### Odstępy (`--sp-*`)

`2 · 4 · 6 · 8 · 10 · 12 · 16 · 20 · 24 · 32` px = `--sp-1` … `--sp-10`.

- W środku elementu (ikona–tekst, liczba–jednostka): `--sp-2` … `--sp-3`.
- Między wierszami listy: `--sp-4`. Między kartami: `--sp-5`.
- Wcięcie karty: 14–16 px. Margines ekranu: 16 px (`.content`).
- Nad nagłówkiem sekcji większy odstęp niż pod nim (nagłówek należy do treści pod nim).

### Zaokrąglenia (`--r-*`)

`--r-xs` 4 (znaczniki, paski) · `--r-sm` 8 (małe przyciski, miniatury) · `--r-md` 12 (pola, wiersze list, przyciski) · `--r-lg` 16 (karty) · `--r-xl` 20 (kafelki, okna) · `--r-pill` (chipy, odznaki). Element w środku ma mniejsze zaokrąglenie niż jego karta.

### Tekst (`--fs-*`)

| Token | px | Do czego |
|---|---|---|
| `--fs-2xs` | 11 | drobne etykiety, znaczniki |
| `--fs-xs` | 12 | podpisy pod liczbami, legenda |
| `--fs-sm` | 13 | opisy, tekst `.mute.small` |
| `--fs-md` | 14 | tekst w kartach, chipy, notatki |
| `--fs-base` | 15 | przyciski, wiersze list |
| `--fs-input` | 16 | pola wpisywania (mniej = iPhone powiększa stronę) |
| `--fs-lg` | 18 | tytuły kart |
| `--fs-xl` | 22 | liczby w statystykach |
| `--fs-2xl` | 24 | nagłówki sekcji |
| `--fs-3xl` | 30 | duże liczby i wyniki |

Czcionki: `--display` (Barlow Condensed) na nagłówki, liczby i wyniki; `--body` (Barlow) na resztę. Liczby zawsze cyframi równej szerokości (`tabular-nums`).

### Ruch, cienie, warstwy

- `--t-fast` 0,1 s (wciśnięcie), `--t-base` 0,18 s (pojawienie się), `--ease`. Animacja tylko w odpowiedzi na działanie; przy `prefers-reduced-motion` wyłączona.
- `--shadow-1`, `--shadow-2`: w ciemnym motywie głębię robi jaśniejsza karta, nie cień.
- `--z-nav` 20, `--z-modal` 100, `--z-toast` 200.

## 2. UI Guidelines (wygląd)

1. **Hierarchia przez jasność:** tło `--bg` → karta `--card` → pole `--fill-2`. Każdy poziom wyżej jest trochę jaśniejszy. Nie kładziemy karty na karcie w tym samym kolorze.
2. **Jeden akcent na ekranie, jedno główne działanie.** Kolor akcentu ma przycisk główny (`.btn.primary`), wybrany element i najważniejsza liczba. Reszta jest neutralna.
3. **Liczby są bohaterem:** ciężar, powtórzenia i wynik pisane `--display`, duże. Jednostka mniejsza i `--mute`.
4. **Tekst:** zawsze przez `t()`, który daje twarde spacje (`typo()`). Nagłówki `text-wrap: balance`, akapity `pretty`. Bez wersalików w zdaniach, bez kropki na końcu etykiet.
5. **Ikony:** obrysowe SVG o grubości 2, w kolorze tekstu; emoji tylko w treściach społecznościowych (🔥 💪 🏆 👋).
6. **Stany:** wybrany = `--lime-soft` + `--line-lime`; wyłączony = `opacity: 0.45`; błąd = `--danger`; pusty stan = jedno zdanie `--mute` + działanie, jeśli jest.
7. **Siatka:** jedna kolumna, maks. 520 px szerokości, margines 16 px. Wiersz listy: miniatura/ikona po lewej, treść, wartość albo strzałka po prawej.
8. **Jasny motyw:** te same tokeny mają jasne wartości w `:root[data-theme='light']`; nowy element musi działać w obu.

9. **Krawędzie:** nic nie wystaje poza swoje miejsce (pasek, kartę, okno). Przycisk „+” siedzi w całości w dolnym pasku, a wyróżnia go kolor akcentu i kształt. Elementy nie kończą się „prawie” równo z krawędzią innego: albo są równo, albo mają odstęp `--sp-4` lub więcej. Tekst zawijany obok znacznika zaczyna się pod tekstem, nie pod znacznikiem (`.pr-line`). Zakładki przewijane w bok wygasają przy krawędzi.
10. **Pigułka czy prostokąt:** `--r-pill` tylko dla krótkich etykiet w jednej linijce (`white-space: nowrap`). Pole z tekstem, który może się zawinąć (np. partie treningu w karcie planu `.plan-meta`), to jedno pole z zaokrągleniem `--r-md`, bo pełna pigułka przy dwóch linijkach wygląda krzywo.
11. **Etykieta stanu mniejsza niż to, czego dotyczy:** stan („Gotowe”, „Regeneruje”) to mała pigułka w kolorze stanu, nazwa partii lub ćwiczenia zostaje najważniejsza.
12. **Dwie kolumny w karcie:** gdy obok tytułu jest wolne miejsce, opis idzie w prawą kolumnę (granica na środku, `.feed-sum.split`: w Ekipie nazwa treningu | opis dla ekipy); bez tytułu opis zajmuje całą szerokość.

## 3. UX Guidelines (wygoda)

1. **Jedna ręka, siłownia:** pola serii i ptaszek co najmniej 44×44 px, ważne przyciski w dolnej połowie ekranu, minimum pisania (podpowiedzi, ptaszek przepisuje wartości).
2. **Klawiatura:** pola 16 px; przy pisaniu dolny pasek znika, a lista przesuwa się tylko wtedy, gdy pole jest schowane (`src/main.jsx`). Pola liczbowe mają `inputMode="decimal"` / `numeric`.
3. **Bez utraty danych:** zapis automatyczny tam, gdzie się da; usuwanie i porzucenie zawsze przez `confirmDialog`; nietknięty trening może zniknąć sam.
4. **Natychmiastowa odpowiedź:** każde stuknięcie daje reakcję (wciśnięcie, zmiana koloru, wibracja przy rekordzie). Ładowanie = szkielet albo przygaszony tekst, nie pusty ekran.
5. **Wyjaśniaj na miejscu:** krótki opis + „?” (`src/Info.jsx`) zamiast długich tekstów. Pierwsze użycie funkcji = jedna karta „Jak działa…” z „Rozumiem”.
6. **Przewidywalna nawigacja:** 4 zakładki + „+” na środku; okna zamyka „×” albo strzałka wstecz w tym samym miejscu; powrót wraca tam, skąd się przyszło.
7. **Uczciwe liczby:** szacunki opisane jako szacunki; maszyna nigdy nie udaje wolnego ciężaru (zasady w `CLAUDE.md`).
8. **Motywacja bez nachalności:** rekordy, trofea, podium i serie tygodni pokazujemy w chwili sukcesu; każde wyskakujące okno da się wyłączyć w Profilu.
9. **Prywatność:** waga, plan i zdjęcia sylwetki widzi tylko właściciel; udostępnianie zawsze z wyborem odbiorców.

## 4. Component Library

Gotowe elementy. Zanim zrobisz nowy, użyj albo rozszerz istniejący.

| Element | Gdzie | Użycie |
|---|---|---|
| Przycisk | `.btn`, `.btn.primary`, `.btn.block`, `.btn.danger`, `button.link` | główne działanie = `primary`, reszta zwykły |
| Karta | `.card`, `.card.hot` | grupa treści; `hot` = wyróżniona lewym paskiem |
| Wiersz listy | `.list-item` (`.picked`) | ćwiczenie, osoba, trening; cały wiersz klikalny |
| Nagłówek sekcji | `.section-title` (`.with-icon`) | tytuł grupy, kolor akcentu |
| Chip | `.chip` (`.on`), `.chips` | filtry, szybki wybór, przewijane w bok |
| Zakładki / przełącznik | `.tabs`, `.seg` | 2–4 widoki jednego ekranu |
| Pole | `input`, `textarea.note`, `label.field` | podpis nad polem, 16 px; notatka rośnie sama (`src/autoGrow.js`) |
| Lista wyboru | `src/Select.jsx` | zamiast systemowego `<select>` |
| Potwierdzenie | `confirmDialog`, `askSwap` w `src/Confirm.jsx` | usuwanie, porzucanie, wybór z 2–3 opcji |
| Okno | `.modal` | pełny ekran od dołu, wysokość widocznej części |
| Podpowiedź | `src/Info.jsx` | opis + „?” |
| Avatar | `src/Avatar.jsx` | zdjęcie profilowe w kółku |
| Miniatura ćwiczenia | `src/ExThumb.jsx` | biały kwadrat 32–44 px |
| Ikona partii | `src/GroupIcon.jsx` | wycinek sylwetki z podświetloną partią |
| Sylwetka | `src/Figure.jsx`, `src/MiniFigure.jsx` | poziomy siły, trenowane partie |
| Medal | `src/Medal.jsx` | trofea (4 kształty × 4 poziomy) |
| Mini-wykres | `src/Spark.jsx` | trend w wierszu listy |
| Podgląd zdjęcia | `src/Lightbox.jsx` | pełny ekran, szczypanie, w dół = zamknij |
| Powiadomienie | `.pr-toast` | krótki sukces u góry, sam znika |
| Znacznik | `.new-pill`, znaczniki A1/2:1 | krótka informacja przy nazwie |

## 5. Zasady zmian

- Nowy CSS: tylko tokeny. Brakuje wartości → dodaj token tutaj i w `:root`, nie wpisuj liczby.
- Nowy tekst: `t()` + wpis w `src/en2.js`.
- Każda zmiana wyglądu: sprawdzić ciemny i jasny motyw, iPhone z klawiaturą, `prefers-reduced-motion`.
