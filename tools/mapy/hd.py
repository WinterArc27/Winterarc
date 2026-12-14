# Wersje HD sylwetek do wyświetlania (+ cieniowanie mięśni w kanale G mapy) (3× większe): obrazek powiększony gładko (Lanczos + lekkie
# wyostrzenie), mapa partii powiększona i wygładzona na granicach (bez schodków). Kształt bez zmian.
# Uruchom z katalogu repozytorium po każdej zmianie map: python3 tools/mapy/hd.py
import glob, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
S = 3
os.makedirs('public/body/hd', exist_ok=True)
for f in sorted(glob.glob('public/body/*_map.png')):
    key = os.path.basename(f)[:-8]
    base = Image.open(f'public/body/{key}.webp').convert('RGBA')
    W, H = base.size
    rgb = base.convert('RGB').resize((W * S, H * S), Image.LANCZOS)
    rgb = rgb.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.UnsharpMask(radius=1.5, percent=45, threshold=4))
    a = base.getchannel('A').resize((W * S, H * S), Image.LANCZOS)
    hd = rgb.copy(); hd.putalpha(a)
    hd.save(f'public/body/hd/{key}.webp', quality=88, method=6)
    # mapa: numer partii (−1 = brak) powiększony najbliższym sąsiadem, potem wygładzenie granic
    m = np.array(Image.open(f))
    lab = np.where(m[..., 3] >= 128, np.round((m[..., 0].astype(float) - 10) / 20).astype(int), -1)
    big = np.kron(lab, np.ones((S, S), int))
    labs = [l for l in np.unique(big) if l >= 0]
    best = np.full(big.shape, -1); score = np.zeros(big.shape)
    for l in [-1] + labs:
        sm = ndi.gaussian_filter((big == l).astype(float), S * 0.6)
        upd = sm > score
        best[upd] = l; score[upd] = sm[upd]
    out = np.zeros(big.shape + (4,), np.uint8)
    on = best >= 0
    out[..., 0][on] = (10 + 20 * best[on]).astype(np.uint8)
    out[..., 3][on] = 255
    # kanał G = cieniowanie bryły mięśnia (0–255 ↔ 0–1,5): środek jaśniejszy, brzegi ciemniejsze,
    # światło z góry (górne brzegi jaśniejsze, dolne w cieniu) i mały połysk; liczone na kawałkach
    # oddzielonych liniami obrazka, więc każdy mięsień ma własną „wypukłość”
    L = ndi.gaussian_filter(np.array(hd.convert('L')).astype(float), 1.2)
    inside = on & (L > (40 if key.startswith('w') else 30))
    comp, n = ndi.label(inside)
    d = ndi.distance_transform_edt(inside)
    mx = ndi.maximum(d, comp, index=np.arange(n + 1)); mx[0] = 1
    dn = ndi.gaussian_filter(np.clip(d / np.maximum(mx[comp], 1), 0, 1), 2)
    gy, gx = np.gradient(ndi.gaussian_filter(d, 3))
    light = (gx * 0.25 + gy * 0.97) / (np.hypot(gx, gy) + 1e-6)
    rim = (1 - dn) ** 1.5
    spec = np.exp(-((dn - 0.72) ** 2) / 0.03) * np.clip(light * 0.5 + 0.5, 0, 1) * 0.18
    shade = np.clip(0.78 + 0.42 * np.sqrt(dn) + 0.22 * light * rim + spec, 0.2, 1.45)
    out[..., 1] = np.where(on, np.round(shade / 1.5 * 255), 0).astype(np.uint8)
    # bezstratny WebP z exact=True: piksele (też pod przezroczystością) identyczne jak w PNG, plik ok. 40% mniejszy
    Image.fromarray(out).save(f'public/body/hd/{key}_map.webp', lossless=True, exact=True, quality=100, method=6)
    print(key, end=' ')
print()
