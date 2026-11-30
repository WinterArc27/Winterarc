# Podział obrazka sylwetki na „kawałki” (mięśnie oddzielone ciemnymi liniami) + bariery.
import json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
SRC = 'public/body'
CONF = 'tools/mapy/zones.json'

def load(key):
    b = np.array(Image.open(f'{SRC}/{key}.webp').convert('RGBA')).astype(float)
    return b

def masks(key, conf):
    b = load(key)
    alpha = b[..., 3] > 128
    L = b[..., 0]
    c = conf.get(key, {})
    if key.startswith('w'):
        # obrazki kobiet: linie słabe, więc linia = wyraźnie ciemniej niż otoczenie
        loc = ndi.uniform_filter(L, 9)
        line = (L < loc - c.get('contrast', 7)) | (L < 30)
    else:
        line = L < c.get('line', 34)
    body = alpha & ~line
    # bariery (dorysowane linie podziału tam, gdzie na obrazku ich nie ma)
    bar = Image.new('L', (b.shape[1], b.shape[0]), 0)
    d = ImageDraw.Draw(bar)
    cx = c.get('cx', 165)
    for pl in c.get('bars', []):
        pts = [tuple(p) for p in pl]
        d.line(pts, fill=255, width=2)
        if c.get('sym', True):
            d.line([(2 * cx - x, y) for x, y in pts], fill=255, width=2)
    bar = np.array(bar) > 0
    body &= ~bar
    return b, alpha, line | bar, body

def pieces(body):
    lab, n = ndi.label(body)
    return lab, n
