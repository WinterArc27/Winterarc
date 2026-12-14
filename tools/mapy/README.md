# Mapy partii do ludzika

Skrypty, które robią `public/body/*_map.png` (kolor partii na sylwetce) z obrazków właściciela.
Obrazków nie zmieniają.

- `pieces.py` dzieli obrazek na „kawałki”: mięśnie oddzielone ciemnymi liniami (u kobiet linie są słabe,
  więc liczy się kontrast z otoczeniem) plus `bars`, czyli dorysowane linie podziału tam, gdzie
  obrazek ich nie ma (łokieć, nadgarstek, kolano, kostka, fałd pośladka).
- `assign.py` daje każdemu kawałkowi partię z punktów `seeds` w `zones.json` (podane dla lewej połowy,
  lustrzane na prawą; `extra` bez lustra; `Brak` = bez koloru: głowa, dłonie, stopy). Kawałek z kilkoma
  partiami dzieli się po krawędziach obrazka (watershed).

Uruchomienie z katalogu repozytorium (Python z numpy, scipy, scikit-image, Pillow):

    python3 tools/mapy/assign.py public/body            # wszystkie
    python3 tools/mapy/assign.py public/body front3     # jeden

Po każdej zmianie map uruchom też `python3 tools/mapy/hd.py`: robi wersje 3× większe w `public/body/hd/`
(obrazek gładko powiększony i lekko wyostrzony, mapa z wygładzonymi granicami). Aplikacja wyświetla wersje HD.


Aplikacja wczytuje mapy jako bezstratny WebP: `public/body/hd/*_map.webp` (robi `hd.py`) i `public/body/{front,back,wfront,wback}2_map.webp` (mała sylwetka; po zmianie map: `python3 -c "from PIL import Image; Image.open('X_map.png').save('X_map.webp', lossless=True, exact=True, quality=100)"`). PNG w `public/body/` zostają jako źródło.
