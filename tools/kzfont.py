"""Собирает недостающие казахские буквы из деталей Unbounded (OFL) в отдельный маленький шрифт."""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools import subset

SRC, OUTDIR = sys.argv[1], sys.argv[2]
NAME = 'Unbounded KZ'

def build(weight):
    f = instantiateVariableFont(TTFont(SRC), {'wght': weight})
    gs = f.getGlyphSet(); cm = f.getBestCmap()
    g = lambda ch: cm[ord(ch)] if len(ch) == 1 else ch
    def bounds(ch):
        p = BoundsPen(gs); gs[g(ch)].draw(p); return p.bounds
    def tail(ch):
        p = DecomposingRecordingPen(gs); gs[g(ch)].draw(p)
        pts = [pt for _, a in p.value for pt in a]
        low = [(x, y) for x, y in pts if y < 40 and x > bounds(ch)[0] + 50]
        xl = min(x for x, _ in low); xr = max(x for x, _ in low); yb = min(y for _, y in low)
        yt = max(y for x, y in low if abs(x - xl) < 1)
        R = max(x for x, y in low if abs(y) < 1)
        adv = gs[g(ch)].width
        return dict(dl=xl - R, dt=yt, dr=xr - R, db=yb, rsb=adv - xr)

    capStem = bounds('I')[2] - bounds('I')[0]
    lowStem = bounds('dotlessi')[2] - bounds('dotlessi')[0]
    hy = bounds('hyphen'); bar = hy[3] - hy[1]
    cap = f['OS/2'].sCapHeight; xh = bounds('x')[3]
    desc = bounds('p')[1]
    T, t = tail('Ц'), tail('ц')

    new = {}
    def make(cp, base, adv, extra=(), dx=0, sy=1.0):
        pen = TTGlyphPen(gs)
        if base:
            gs[g(base)].draw(TransformPen(pen, (1, 0, 0, sy, dx, 0)))
        for poly in extra:
            pen.moveTo(poly[0])
            for pt in poly[1:]: pen.lineTo(pt)
            pen.closePath()
        new[cp] = (pen.glyph(), round(adv))
    rect = lambda x0, y0, x1, y1: [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]   # по часовой
    def tailpoly(R, tt): return [(R + tt['dl'], tt['dt']), (R, 0), (R + tt['dr'], tt['db']), (R + tt['dl'], tt['db'])]

    # готовые формы из самого шрифта
    make(0x04D8, 'uni018F', gs['uni018F'].width)      # Ә = Ə
    make(0x04D9, 'uni0259', gs['uni0259'].width)      # ә = ə
    make(0x04E8, 'uni019F', gs['uni019F'].width)      # Ө = Ɵ
    make(0x04E9, 'uni0275', gs['uni0275'].width)      # ө = ɵ
    make(0x04AE, 'Y', gs['Y'].width)                  # Ү = Y
    make(0x04BB, 'h', gs['h'].width)                  # һ = h
    hb = bounds('h'); make(0x04BA, 'h', gs['h'].width, sy=cap / hb[3])   # Һ = h высотой с заглавную

    # Қ қ Ң ң — хвостик как у Ц ц
    for cp, base, tt in ((0x049A, 'К', T), (0x049B, 'к', t), (0x04A2, 'Н', T), (0x04A3, 'н', t)):
        R = bounds(base)[2]
        make(cp, base, R + tt['dr'] + tt['rsb'], [tailpoly(R, tt)])

    # Ғ ғ — перекладина через стойку
    for cp, base, h, stem in ((0x0492, 'Г', cap, capStem), (0x0493, 'г', xh, lowStem)):
        b = bounds(base); dx = round(stem * 0.6)
        x0 = b[0]; x1 = b[0] + dx + stem * 2.15; yc = h * 0.47
        make(cp, base, gs[g(base)].width + dx, [rect(x0, yc - bar / 2, x1, yc + bar / 2)], dx=dx)

    # ү — v со стойкой вниз; Ұ ұ — с перекладиной
    vb = bounds('v'); vc = (vb[0] + vb[2]) / 2
    stemU = rect(vc - lowStem / 2, desc, vc + lowStem / 2, bar * 1.2)
    make(0x04AF, 'v', gs['v'].width, [stemU])
    yb = bounds('Y'); yc_ = (yb[0] + yb[2]) / 2; w = capStem / 2 + capStem * 0.85
    make(0x04B0, 'Y', gs['Y'].width, [rect(yc_ - w, cap * 0.27 - bar / 2, yc_ + w, cap * 0.27 + bar / 2)])
    w = lowStem / 2 + lowStem * 0.8; yc2 = desc * 0.42
    make(0x04B1, 'v', gs['v'].width, [stemU, rect(vc - w, yc2 - bar * .45, vc + w, yc2 + bar * .45)])

    # записать в шрифт
    order = f.getGlyphOrder()
    names = {cp: 'uni%04X' % cp for cp in new}
    f.setGlyphOrder(order + list(names.values()))
    for cp, (glyph, adv) in new.items():
        n = names[cp]; f['glyf'][n] = glyph
        glyph.recalcBounds(f['glyf'])
        f['hmtx'][n] = (adv, getattr(glyph, 'xMin', 0))
    for tb in f['cmap'].tables:
        if tb.isUnicode():
            for cp, n in names.items(): tb.cmap[cp] = n
    # оставить только новые буквы
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = []; opts.name_IDs = ['*']
    opts.notdef_outline = True; opts.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'STAT']
    sub = subset.Subsetter(opts); sub.populate(unicodes=list(new)); sub.subset(f)
    nm = f['name']
    for rec in list(nm.names):
        if rec.nameID in (1, 3, 4, 6, 16, 17, 21, 22, 25): nm.removeNames(nameID=rec.nameID)
    style = {400: 'Regular', 500: 'Medium', 600: 'SemiBold'}[weight]
    nm.setName(NAME, 1, 3, 1, 0x409); nm.setName(style, 2, 3, 1, 0x409)
    nm.setName(f'{NAME} {style}', 4, 3, 1, 0x409); nm.setName(f'UnboundedKZ-{style}', 6, 3, 1, 0x409)
    nm.setName(f'{NAME} {style}; Kazakh letters built from Unbounded (OFL)', 3, 3, 1, 0x409)
    f.flavor = 'woff2'
    out = f'{OUTDIR}/unbounded-kz-{weight}.woff2'; f.save(out)
    print(weight, 'stem', round(capStem), round(lowStem), 'bar', round(bar), '->', out)

for w in (400, 500, 600):
    build(w)
