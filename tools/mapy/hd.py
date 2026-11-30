# Wersje HD sylwetek do wyświetlania (3× większe): obrazek powiększony gładko (Lanczos + lekkie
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
    Image.fromarray(out).save(f'public/body/hd/{key}_map.png', optimize=True)
    print(key, end=' ')
print()
