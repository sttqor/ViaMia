"""Цифры и заглавные буквы в стиле часов (изломы, острые верх и низ) — для сайта и телефона.

Берёт метрики Manrope из mobile/node_modules, рисует цифры 0–9 и пишет шрифты только из цифр:
  public/fonts/etno-digits-{500,700,800}.woff — сайт (unicode-range в src/index.css: все цифры сами);
  mobile/assets/fonts/etno-digits-{500,700,800}.ttf — телефон (mobile/lib/osh-text/OshText.js подменяет цифры в любом Text).
Запуск: python scripts/make-digits.py  (нужен pip install fonttools)
Буквы А–Я, A–Z и кыргызские Ө Ү Ң — шрифт «Этно», etno-700 (заголовки и слова в «Советах»); строчные рисуются как заглавные.
Поменять рисунок — правьте DIGITS / LETTERS ниже и запустите снова.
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
    # как на часах, но читается сразу: у 0, 6, 8, 9 прямые бока (чистый ромб иностранцы принимали за ошибку: «1◊:◊◊»)
    "zero": D((260, 700), (450, 555), (450, 145), (260, 0), (70, 145), (70, 555), (260, 700)),
    "one": D((150, 590), (300, 700), (300, 0)),
    "two": D((60, 540), (260, 700), (460, 540), (60, 0), (480, 0)),
    "three": D((70, 600), (250, 700), (420, 600), (420, 480), (210, 385), (450, 280), (450, 130), (255, 0), (55, 110)),
    "four": D((390, 0), (390, 700), (40, 220), (500, 220)),
    "five": D((440, 700), (120, 700), (90, 420), (280, 460), (460, 240), (260, 0), (60, 100)),
    "six": D((430, 610), (260, 700), (70, 555), (70, 145), (260, 0), (450, 135), (450, 290), (260, 425), (70, 290)),
    "seven": D((40, 700), (480, 700), (160, 0)),
    "eight": [[(260, 700), (425, 610), (425, 475), (260, 385), (95, 475), (95, 610), (260, 700)],
              [(260, 385), (455, 285), (455, 110), (260, 0), (65, 110), (65, 285), (260, 385)]],
    "nine": D((90, 90), (260, 0), (450, 145), (450, 555), (260, 700), (70, 565), (70, 410), (260, 275), (450, 410)),
}


# Буквы: (ширина клетки, линии). Одинаковые в кириллице и латинице записаны одним ключом.
_C = [(450, 560), (260, 700), (30, 350), (260, 0), (450, 140)]
_O = [(260, 700), (490, 350), (260, 0), (30, 350), (260, 700)]
_P = [(60, 0), (60, 700), (290, 700), (460, 510), (290, 320), (60, 320)]
_ROOF = [(50, 0), (50, 420), (250, 700), (450, 420), (450, 0)]
_E = [[(430, 700), (60, 700), (60, 0), (430, 0)], [(60, 350), (380, 350)]]
_I = [[(60, 0), (60, 700)], [(440, 0), (440, 700)], [(60, 90), (440, 610)]]
_SOFT = [(60, 700), (60, 0), (290, 0), (450, 200), (290, 400), (60, 400)]
LETTERS = {
    "АA": (500, [_ROOF, [(50, 240), (450, 240)]]),
    "Б": (500, D((430, 700), (60, 700), (60, 0), (290, 0), (450, 210), (290, 420), (60, 420))),
    "ВB": (500, [[(60, 390), (60, 700), (270, 700), (410, 545), (270, 390), (60, 390)],
                 [(60, 390), (270, 390), (450, 195), (270, 0), (60, 0), (60, 390)]]),
    "Г": (450, D((60, 0), (60, 700), (420, 700))),
    "Д": (540, [[(100, 130), (100, 450), (270, 700), (440, 450), (440, 130)], [(40, -60), (40, 130), (500, 130), (500, -60)]]),
    "ЕE": (480, _E),
    "Ё": (480, _E + [[(110, 870), (200, 870)], [(300, 870), (390, 870)]]),
    "Ж": (640, [[(320, 0), (320, 700)], [(50, 700), (320, 350), (590, 700)], [(50, 0), (320, 350), (590, 0)]]),
    "З": (500, D((60, 590), (240, 700), (420, 545), (230, 385), (450, 195), (250, 0), (50, 115))),
    "И": (500, _I),
    "Й": (500, _I + [[(160, 870), (340, 870)]]),
    "КK": (490, [[(60, 0), (60, 700)], [(440, 700), (130, 350), (440, 0)]]),
    "Л": (500, [_ROOF]),
    "МM": (620, [[(60, 0), (60, 700)], [(560, 0), (560, 700)], [(60, 630), (310, 290), (560, 630)]]),
    "НH": (500, [[(60, 0), (60, 700)], [(440, 0), (440, 700)], [(60, 350), (440, 350)]]),
    "ОO": (520, [_O]),
    "П": (500, D((60, 0), (60, 700), (440, 700), (440, 0))),
    "РP": (500, [_P]),
    "СC": (490, [_C]),
    "ТT": (500, [[(30, 700), (470, 700)], [(250, 700), (250, 0)]]),
    "У": (510, [[(50, 700), (285, 290)], [(460, 700), (170, 0)]]),
    "Ф": (600, [[(300, 0), (300, 700)], [(300, 610), (540, 350), (300, 90), (60, 350), (300, 610)]]),
    "ХX": (500, [[(50, 700), (450, 0)], [(450, 700), (50, 0)]]),
    "Ц": (560, [[(60, 700), (60, 0), (510, 0), (510, -150)], [(420, 700), (420, 0)]]),
    "Ч": (500, [[(60, 700), (60, 420), (210, 290), (440, 290)], [(440, 700), (440, 0)]]),
    "Ш": (640, [[(60, 700), (60, 0), (580, 0), (580, 700)], [(320, 700), (320, 0)]]),
    "Щ": (700, [[(60, 700), (60, 0), (650, 0), (650, -150)], [(320, 700), (320, 0)], [(570, 700), (570, 0)]]),
    "Ъ": (560, D((20, 700), (140, 700), (140, 0), (360, 0), (510, 200), (360, 400), (140, 400))),
    "Ы": (660, [_SOFT, [(600, 700), (600, 0)]]),
    "Ь": (500, [_SOFT]),
    "Э": (490, [[(40, 560), (230, 700), (460, 350), (230, 0), (40, 140)], [(190, 350), (440, 350)]]),
    "Ю": (660, [[(60, 0), (60, 700)], [(400, 700), (610, 350), (400, 0), (190, 350), (400, 700)], [(60, 350), (190, 350)]]),
    "Я": (500, [[(440, 0), (440, 700), (210, 700), (40, 510), (210, 320), (440, 320)], [(240, 320), (70, 0)]]),
    "D": (510, D((60, 0), (60, 700), (250, 700), (470, 350), (250, 0), (60, 0))),
    "F": (460, [[(430, 700), (60, 700), (60, 0)], [(60, 350), (380, 350)]]),
    "G": (510, [_C + [(450, 340), (290, 340)]]),
    "I": (120, D((60, 0), (60, 700))),
    "J": (440, D((380, 700), (380, 180), (220, 0), (50, 140))),
    "L": (450, D((60, 700), (60, 0), (420, 0))),
    "N": (500, [[(60, 0), (60, 700)], [(440, 0), (440, 700)], [(60, 610), (440, 90)]]),
    "Q": (520, [_O, [(300, 220), (480, 0)]]),
    "R": (500, [_P, [(260, 320), (440, 0)]]),
    "S": (500, D((440, 580), (260, 700), (80, 540), (430, 195), (250, 0), (60, 125))),
    "U": (500, D((60, 700), (60, 190), (250, 0), (440, 190), (440, 700))),
    "V": (500, D((50, 700), (50, 330), (250, 0), (450, 330), (450, 700))),
    "W": (680, D((50, 700), (50, 230), (195, 0), (340, 230), (485, 0), (630, 230), (630, 700))),
    "Y": (500, [[(50, 700), (250, 350), (450, 700)], [(250, 370), (250, 0)]]),
    "Z": (500, D((60, 700), (440, 700), (60, 0), (460, 0))),
    # кыргызские
    "Ө": (520, [_O, [(120, 350), (400, 350)]]),
    "Ү": (500, [[(50, 700), (250, 350), (450, 700)], [(250, 370), (250, 0)]]),
    "Ң": (560, [[(60, 0), (60, 700)], [(60, 350), (440, 350)], [(440, 700), (440, 0), (530, 0), (530, -150)]]),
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


def rename(font, ru, en, style):
    """Имя шрифта внутри файла; авторство и лицензия Manrope (OFL) остаются."""
    for rec in font["name"].names:
        if rec.nameID in (1, 3, 4, 16, 25):
            rec.string = ru if rec.isUnicode() else en
        elif rec.nameID == 6:  # postscript-имя — только латиница
            rec.string = f"{en.replace(' ', '')}-{style}"


def letters():
    """Шрифт «Этно» из заглавных букв; строчные указывают на те же рисунки."""
    key, (weight, w) = "700Bold", WEIGHTS["700Bold"]
    font = TTFont(os.path.join(SRC, key, f"Manrope_{key}.ttf"))
    cmap = font.getBestCmap()
    for chars, (width, lines) in LETTERS.items():
        for ch in chars:
            name = cmap.get(ord(ch))
            if not name:  # в Manrope такой буквы нет (Ң) — заводим
                name = f"uni{ord(ch):04X}"
                font["hmtx"][name] = (0, 0)
                font["glyf"][name] = TTGlyphPen(None).glyph()
                for table in font["cmap"].tables:
                    if table.isUnicode():
                        table.cmap[ord(ch)] = name
            draw(font, name, lines, w, width)
    opts = subset.Options()
    opts.layout_features = []
    sub = subset.Subsetter(opts)
    codes = [ord(ch) for chars in LETTERS for ch in chars]
    sub.populate(unicodes=[0x20, *codes])
    sub.subset(font)
    for table in font["cmap"].tables:
        for code in codes:
            if code in table.cmap:
                table.cmap[ord(chr(code).lower())] = table.cmap[code]
    rename(font, "Этно", "Etno", "Bold")
    font.save(os.path.join(ROOT, f"mobile/assets/fonts/etno-{weight}.ttf"))
    font.flavor = "woff"
    font.save(os.path.join(ROOT, f"public/fonts/etno-{weight}.woff"))
    print("ok letters")


def draw(font, name, lines, w, width=None):
    cap = font["OS/2"].sCapHeight
    adv, _ = font["hmtx"][name]
    pad = w / 2
    inner = cap - 2 * pad  # штрих целиком внутри высоты прописной
    k = inner / 700
    if width:  # буква: ширина своя, по бокам по половине штриха и чуть воздуха
        adv = round(width * k + pad)
    off = (adv - (width or 520) * k) / 2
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
        rename(font, "Этно Цифры", "Etno Digits", str(weight))
        font.save(os.path.join(ROOT, f"mobile/assets/fonts/etno-digits-{weight}.ttf"))
        font.flavor = "woff"
        font.save(os.path.join(ROOT, f"public/fonts/etno-digits-{weight}.woff"))
        print("ok", key)
    letters()


if __name__ == "__main__":
    main()
