# Mapa partii z „kawałków” obrazka: każdy kawałek dostaje partię z punktu-ziarna (zones.json),
# kawałki bez ziarna zostają bez koloru. Ziarna i bariery podane dla lewej połowy są lustrzane.
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools/mapy')
from pieces import SRC, CONF, masks, pieces
GROUPS = ['Klatka', 'Plecy', 'Barki', 'Biceps', 'Triceps', 'Przedramiona', 'Brzuch', 'Czworogłowe', 'Dwugłowe uda', 'Pośladki', 'Łydki']
NONE = len(GROUPS)  # „Brak”: głowa, dłonie, stopy, szyja, krocze… (bez koloru)

def center(alpha):
    xs = np.where(alpha.any(0))[0]
    return (xs[0] + xs[-1]) / 2

def build(key, conf, out_dir, verbose=True):
    c = conf[key]
    b, alpha, line, body = masks(key, {**conf, key: {**c, 'cx': c.get('cx') or center(b_alpha(key))}})
    cx = c.get('cx') or center(alpha)
    lab, n = pieces(body)
    H, W = lab.shape
    seedlab = {}
    seedpts = []  # (kawałek, partia, x, y)
    allseeds = [(g, pts, c.get('sym', True)) for g, pts in c['seeds'].items()]
    allseeds += [(g, pts, False) for g, pts in c.get('extra', {}).items()]  # bez lustra
    for g, pts, sym in allseeds:
        gi = NONE if g == 'Brak' else GROUPS.index(g)
        for x, y in pts:
            for xx in ([x, 2 * cx - x] if sym else [x]):
                xi, yi = int(round(xx)), int(round(y))
                p = lab[yi, xi] if 0 <= yi < H and 0 <= xi < W else 0
                if p == 0:
                    # ziarno trafiło w linię: najbliższy kawałek w promieniu 4 px
                    ys, xs = np.mgrid[max(0, yi - 4):yi + 5, max(0, xi - 4):xi + 5]
                    cand = lab[ys, xs]
                    if (cand > 0).any():
                        k = np.argmin(np.where(cand > 0, (ys - yi) ** 2 + (xs - xi) ** 2, 1e9))
                        p = cand.ravel()[k]
                if p == 0:
                    if verbose: print(f'  {key}: ziarno {g} {xi},{yi} poza ciałem')
                    continue
                seedlab.setdefault(p, set()).add(gi)
                seedpts.append((p, gi, xi, yi))
    new = np.full((H, W), -1)
    # granice tam, gdzie obrazek ma krawędź: gradient + ciemność
    from skimage.segmentation import watershed
    from skimage.filters import sobel
    Ls = ndi.gaussian_filter(b[..., 0], c.get('blur', 1.0))
    elev = sobel(Ls) * c.get('grad', 4.0) + (255 - Ls) * 0.15
    for p, gs in seedlab.items():
        sel = lab == p
        if len(gs) == 1:
            new[sel] = next(iter(gs))
            continue
        # kawałek z kilkoma partiami: podział po krawędziach obrazka (watershed od ziaren)
        mk = np.zeros((H, W), int)
        for pp, gi, xi, yi in seedpts:
            if pp != p:
                continue
            yy, xx = np.ogrid[:H, :W]
            mk[((yy - yi) ** 2 + (xx - xi) ** 2 <= 4) & sel] = gi + 1
        ws = watershed(elev, mk, mask=sel)
        new[sel] = ws[sel] - 1
    new[new == NONE] = -1
    # drobne kawałki bez ziarna w środku partii (plamki) -> partia dookoła
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    for p in range(1, n + 1):
        if p in seedlab or sizes[p] > 60:
            continue
        sel = lab == p
        ring = ndi.binary_dilation(sel, iterations=3) & ~sel
        v = new[ring]
        v = v[v >= 0]
        if len(v) and (np.bincount(v).max() / max(1, ring.sum())) > 0.6:
            new[sel] = np.bincount(v).argmax()
    # linie między kawałkami tej samej partii też mają kolor (bez dłoni/głowy: tylko ciemne linie)
    L = b[..., 0]
    # jednolite ciemne plamy (głowa, dłonie, stopy) nigdy nie dostają koloru
    mid = alpha & (L >= 24) & (L < 35)
    solid = ndi.binary_opening(mid, iterations=2)
    solid = ndi.binary_dilation(solid, iterations=1) & mid
    fillable = alpha & (new < 0) & line & ~solid
    for _ in range(c.get('fill_iter', 3)):
        votes = np.zeros((H, W, len(GROUPS)), np.int16)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                sh = np.roll(np.roll(new, dy, 0), dx, 1)
                for g in range(len(GROUPS)):
                    votes[..., g] += sh == g
        tot = votes.sum(-1)
        ok = fillable & (new < 0) & (tot >= 2) & (votes.max(-1) == tot)
        new[ok] = votes.argmax(-1)[ok]
    outm = np.zeros((H, W, 4), np.uint8)
    m = new >= 0
    outm[..., 0][m] = (10 + 20 * new[m]).astype(np.uint8)
    outm[..., 3][m] = 255
    Image.fromarray(outm).save(f'{out_dir}/{key}_map.png')

def b_alpha(key):
    return np.array(Image.open(f'{SRC}/{key}.webp').convert('RGBA'))[..., 3] > 128

if __name__ == '__main__':
    conf = json.load(open(CONF))
    out = sys.argv[1]
    keys = sys.argv[2:] or list(conf)
    for k in keys:
        build(k, conf, out)
    print('ok')
