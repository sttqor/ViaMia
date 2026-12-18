"""Цифры в стиле часов (ромб-ноль, изломы) — для сайта и телефона.

Берёт метрики Manrope из mobile/node_modules, рисует цифры 0–9 и пишет шрифты только из цифр:
  public/fonts/osh-digits-{500,700,800}.woff — сайт (unicode-range в src/index.css: все цифры сами);
  mobile/assets/fonts/osh-digits-{500,700,800}.ttf — телефон (mobile/lib/OshText.js подменяет цифры в любом Text).
Запуск: python scripts/make-digits.py  (нужен pip install fonttools)
Поменять рисунок цифры — правьте DIGITS ниже и запустите снова.
"""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "mobile/node_modules/@expo-google-fonts/manrope")
WEIGHTS = {"500Medium": (500, 150), "700Bold": (700, 190), "800ExtraBold": (800, 215)}  # толщина штриха

# Ломаные в клетке 520×700 (y вверх). Замкнутые — первая точка повторяется в конце.
D = lambda *p: [list(p)]
DIGITS = {
    # как на часах: ноль, 6, 8, 9 — ромбы; 3 — зигзаг; 7 — длинная косая; у 1 — флажок
    "zero": D((260, 700), (490, 350), (260, 0), (30, 350), (260, 700)),
    "one": D((150, 590), (300, 700), (300, 0)),
    "two": D((60, 540), (260, 700), (460, 540), (60, 0), (480, 0)),
    "three": D((60, 700), (440, 700), (220, 420), (460, 210), (260, 0), (50, 110)),
    "four": D((390, 0), (390, 700), (40, 220), (500, 220)),
    "five": D((440, 700), (120, 700), (90, 420), (280, 460), (460, 240), (260, 0), (60, 100)),
    "six": [[(420, 700), (110, 290)], [(260, 460), (460, 230), (260, 0), (60, 230), (260, 460)]],
    "seven": D((40, 700), (480, 700), (160, 0)),
    "eight": [[(260, 700), (430, 545), (260, 390), (90, 545), (260, 700)],
              [(260, 390), (470, 195), (260, 0), (50, 195), (260, 390)]],
    "nine": [[(260, 700), (460, 470), (260, 240), (60, 470), (260, 700)], [(410, 410), (100, 0)]],
}


def _offset(pts, d, closed):
    """Линия, сдвинутая на d влево, с острыми (митровыми) углами."""
    n = len(pts)
    segs = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
        L = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
        nx, ny = -(y2 - y1) / L * d, (x2 - x1) / L * d
        segs.append(((x1 + nx, y1 + ny), (x2 + nx, y2 + ny)))
    out = []
    m = len(segs)
    for i in range(m):
        if not closed and i == 0:
            out.append(segs[0][0])
        if not closed and i == m - 1:
            out.append(segs[i][1])
            break
        a, b = segs[i], segs[(i + 1) % m]
        p = _cross(a, b)
        corner = pts[(i + 1) % n]
        if p is None or ((p[0] - corner[0]) ** 2 + (p[1] - corner[1]) ** 2) ** 0.5 > 4 * abs(d):
            out += [a[1], b[0]]  # слишком острый угол — срез
        else:
            out.append(p)
    return out


def _cross(a, b):
    (x1, y1), (x2, y2) = a
    (x3, y3), (x4, y4) = b
    den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if abs(den) < 1e-9:
        return None
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den
    return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))


def _area(p):
    return sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))


def _contour(pen, p, clockwise):
    if (_area(p) < 0) != clockwise:  # _area<0 — по часовой (y вверх)
        p = p[::-1]
    pen.moveTo(tuple(map(round, p[0])))
    for q in p[1:]:
        pen.lineTo(tuple(map(round, q)))
    pen.closePath()


def stroke(pen, pts, w):
    """Штрих ломаной толщиной w: замкнутая — кольцо (внешний и внутренний контур), открытая — один контур."""
    closed = pts[0] == pts[-1]
    if closed:
        pts = pts[:-1]
        a, b = _offset(pts, w / 2, True), _offset(pts, -w / 2, True)
        outer, inner = (a, b) if abs(_area(a)) > abs(_area(b)) else (b, a)
        _contour(pen, outer, True)
        _contour(pen, inner, False)
    else:
        _contour(pen, _offset(pts, w / 2, False) + _offset(pts, -w / 2, False)[::-1], True)


def draw(font, name, lines, w):
    cap = font["OS/2"].sCapHeight
    adv, _ = font["hmtx"][name]
    pad = w / 2
    inner = cap - 2 * pad  # штрих целиком внутри высоты прописной
    k = inner / 700
    off = (adv - 520 * k) / 2
    pen = TTGlyphPen(None)
    for line in lines:
        pts = [(off + x * k, pad + y * k) for x, y in line]
        stroke(pen, pts, w)
    g = pen.glyph()
    font["glyf"][name] = g
    g.recalcBounds(font["glyf"])
    font["hmtx"][name] = (adv, g.xMin)


def main():
    os.makedirs(os.path.join(ROOT, "mobile/assets/fonts"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "public/fonts"), exist_ok=True)
    for key, (weight, w) in WEIGHTS.items():
        font = TTFont(os.path.join(SRC, key, f"Manrope_{key}.ttf"))
        order = set(font.getGlyphOrder())
        for name, lines in DIGITS.items():
            for g in (name, name + ".tf"):  # обычные и моноширинные цифры
                if g in order:
                    draw(font, g, lines, w)
        opts = subset.Options()
        opts.layout_features = []
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=range(0x30, 0x3A))
        sub.subset(font)
        font.save(os.path.join(ROOT, f"mobile/assets/fonts/osh-digits-{weight}.ttf"))
        font.flavor = "woff"
        font.save(os.path.join(ROOT, f"public/fonts/osh-digits-{weight}.woff"))
        print("ok", key)


if __name__ == "__main__":
    main()
