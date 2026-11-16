import os, json, shutil
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import cairosvg
from PIL import Image

# ---- brand parameters (edit here, re-run to regenerate everything) ----
NAVY, TEAL, GOLD, WHITE, BLACK = '#0E2A47', '#0F6B6B', '#F2B33D', '#FFFFFF', '#111111'
MUTED_L, MUTED_D = '#4D6478', '#9FB5B5'
TAGLINE = 'Discover. Connect. Create.'
TRACK = -25            # wordmark letter-spacing (1000 = 1em)
BT_SIZE = 1450         # backtick accent size
BT_GAP = 36            # gap between d and backtick
FONT = '/home/claude/font/package/files/inter-latin-%d-normal.woff'
OUT = '/home/claude/out'

F = {w: TTFont(FONT % w) for w in (600, 800)}

def glyph(w, ch, x, size=1000, y=0):
    f = F[w]; gs = f.getGlyphSet(); n = f.getBestCmap()[ord(ch)]
    s = size / f['head'].unitsPerEm
    m = (s, 0, 0, -s, x, y)
    p = SVGPathPen(gs, ntos=lambda v: '%.1f' % v); gs[n].draw(TransformPen(p, m))
    b = BoundsPen(gs); gs[n].draw(TransformPen(b, m))
    return p.getCommands(), b.bounds, f['hmtx'][n][0] * s

def run(w, text, size=1000, track=0, x0=0):
    x, parts = x0, []
    for ch in text:
        if ch == ' ':
            x += 0.25 * size; continue
        d, b, a = glyph(w, ch, x, size); parts.append((ch, d, b)); x += a + track
    return parts, x

def union(bs):
    bs = [b for b in bs if b]
    return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))

def wordmark(letter, check, dot):
    parts, x = run(800, 'hadu', 1000, TRACK)
    dp, dx = glyph(800, '.', x, 1000)[:2]
    d_b = [p for p in parts if p[0] == 'd'][0][2]
    top = d_b[1]
    _, gb0, _ = glyph(800, '`', 0, BT_SIZE)
    tx = (d_b[2] - 95) - (gb0[0] + gb0[2]) / 2
    ty = (top - BT_GAP) - gb0[3]
    gd, gb, _ = glyph(800, '`', tx, BT_SIZE, ty)
    inner = ''.join('<path d="%s" fill="%s"/>' % (d, letter) for _, d, _ in parts)
    inner += '<path d="%s" fill="%s"/>' % (gd, check)
    inner += '<path d="%s" fill="%s"/>' % (dp, dot)
    return inner, union([p[2] for p in parts] + [dx, gb])

def symbol(letter, dot):
    parts, x = run(800, 'h', 1000, 0)
    dp, db, _ = glyph(800, '.', x + 20, 1000)
    inner = '<path d="%s" fill="%s"/><path d="%s" fill="%s"/>' % (parts[0][1], letter, dp, dot)
    return inner, union([parts[0][2], db])

def tagtext(color, width):
    parts, x = run(600, TAGLINE, 100, 4)
    s = width / (union([p[2] for p in parts])[2])
    parts, x = run(600, TAGLINE, 100 * s, 4 * s)
    return ''.join('<path d="%s" fill="%s"/>' % (d, color) for _, d, _ in parts), union([p[2] for p in parts])

def svg(inner, bb, pad=0.08, bg=None, rx=0):
    w, h = bb[2] - bb[0], bb[3] - bb[1]; p = pad * max(w, h)
    vb = (bb[0] - p, bb[1] - p, w + 2 * p, h + 2 * p)
    r = '<rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" fill="%s"/>' % (*vb, bg) if bg else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.0f %.0f %.0f %.0f" width="%.0f" height="%.0f">%s%s</svg>' % (*vb, vb[2], vb[3], r, inner)

def place(inner, bb, cx, cy, tw=None, th=None):
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    s = (tw / w) if tw else (th / h)
    tx = cx - s * (bb[0] + w / 2); ty = cy - s * (bb[1] + h / 2)
    return '<g transform="translate(%.2f %.2f) scale(%.4f)">%s</g>' % (tx, ty, s, inner)

def stacked(letter, check, dot, tag):
    wi, wb = wordmark(letter, check, dot); ww = wb[2] - wb[0]
    ti, tb = tagtext(tag, ww * 0.92)
    tx = (wb[0] + ww / 2) - (tb[0] + (tb[2] - tb[0]) / 2); ty = 230 - tb[1]
    inner = wi + '<g transform="translate(%.1f %.1f)">%s</g>' % (tx, ty, ti)
    return inner, union([wb, (tb[0] + tx, tb[1] + ty, tb[2] + tx, tb[3] + ty)])

def inline(letter, check, dot, tag):
    wi, wb = wordmark(letter, check, dot)
    ti, tb = tagtext(tag, 1500)
    tx = wb[2] + 330 - tb[0]; ty = -215 - (tb[1] + tb[3]) / 2 + 0
    rule = '<rect x="%.0f" y="-560" width="22" height="560" rx="11" fill="%s" opacity=".6"/>' % (wb[2] + 150, tag)
    inner = wi + rule + '<g transform="translate(%.1f %.1f)">%s</g>' % (tx, ty, ti)
    return inner, union([wb, (tb[0] + tx, tb[1] + ty, tb[2] + tx, tb[3] + ty)])

def tile(letter, dot, bg, frac=0.58, rounded=True, size=512):
    si, sb = symbol(letter, dot)
    g = place(si, sb, size / 2, size / 2 + size * 0.01, tw=size * frac)
    r = '<rect width="%d" height="%d" rx="%d" fill="%s"/>' % (size, size, size * 0.22 if rounded else 0, bg)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s%s</svg>' % (size, size, size, size, r, g)

def save(path, s, png=None):
    p = os.path.join(OUT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p + '.svg', 'w').write(s)
    if png: cairosvg.svg2png(bytestring=s.encode(), write_to=p + '.png', output_width=png)

def savepng(path, s, w, h=None):
    p = os.path.join(OUT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    cairosvg.svg2png(bytestring=s.encode(), write_to=p, output_width=w, output_height=h)

shutil.rmtree(OUT, ignore_errors=True)
# (name, letters, check, dot, tagline colour)
V = [('color-light', NAVY, GOLD, TEAL, MUTED_L), ('color-dark', WHITE, GOLD, GOLD, MUTED_D),
     ('white', WHITE, WHITE, WHITE, WHITE), ('navy', NAVY, NAVY, NAVY, NAVY),
     ('black', BLACK, BLACK, BLACK, BLACK), ('teal', TEAL, TEAL, TEAL, TEAL)]
for n, l, c, d, t in V:
    save('1-wordmark/hadu-wordmark-' + n, svg(*wordmark(l, c, d)), 2400)
    if n != 'teal':
        save('2-tagline-lockups/hadu-stacked-' + n, svg(*stacked(l, c, d, t)), 2400)
        save('2-tagline-lockups/hadu-horizontal-' + n, svg(*inline(l, c, d, t)), 3000)
for n, l, d in [('color-light', NAVY, TEAL), ('color-dark', WHITE, GOLD), ('white', WHITE, WHITE),
                ('navy', NAVY, NAVY), ('black', BLACK, BLACK), ('teal', TEAL, TEAL)]:
    save('3-symbol/hadu-symbol-' + n, svg(*symbol(l, d)), 1024)
TILES = [('teal', WHITE, GOLD, TEAL), ('navy', WHITE, GOLD, NAVY), ('gold', NAVY, TEAL, GOLD),
         ('white', NAVY, TEAL, WHITE), ('black', WHITE, GOLD, BLACK)]
for n, l, d, bg in TILES:
    save('3-symbol/tiles/hadu-tile-' + n, tile(l, d, bg), 1024)
# app icons
ic = '4-app-icons/'
for s in (16, 32, 48, 64, 128, 256):
    savepng(ic + 'favicon-%d.png' % s, tile(WHITE, GOLD, TEAL), s)
big = Image.open(OUT + '/' + ic + 'favicon-256.png').convert('RGBA')
big.save(OUT + '/' + ic + 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
save(ic + 'icon', tile(WHITE, GOLD, TEAL))
square = tile(WHITE, GOLD, TEAL, 0.55, False)
savepng(ic + 'apple-touch-icon-180.png', square, 180)
savepng(ic + 'android-chrome-192.png', tile(WHITE, GOLD, TEAL), 192)
savepng(ic + 'android-chrome-512.png', tile(WHITE, GOLD, TEAL), 512)
savepng(ic + 'maskable-512.png', tile(WHITE, GOLD, TEAL, 0.44, False), 512)
savepng(ic + 'play-store-512.png', tile(WHITE, GOLD, TEAL, 0.55, False), 512)
# social + marketing
def board(W, H, bg, inner, bb, cx, cy, tw):
    g = place(inner, bb, cx, cy, tw=tw)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d"><rect width="%d" height="%d" fill="%s"/>%s</svg>' % (W, H, W, H, W, H, bg, g)
so = '5-social/'
savepng(so + 'avatar-1024.png', tile(WHITE, GOLD, TEAL, 0.5, False), 1024)
savepng(so + 'avatar-navy-1024.png', tile(WHITE, GOLD, NAVY, 0.5, False), 1024)
si, sb = stacked(WHITE, GOLD, GOLD, MUTED_D)
savepng(so + 'og-image-1200x630.png', board(1200, 630, NAVY, si, sb, 600, 315, 700), 1200)
si2, sb2 = stacked(WHITE, GOLD, GOLD, '#D9E6E6')
savepng(so + 'banner-1500x500.png', board(1500, 500, TEAL, si2, sb2, 750, 250, 760), 1500)
savepng(so + 'play-feature-graphic-1024x500.png', board(1024, 500, NAVY, si, sb, 512, 250, 560), 1024)
# Next.js drop-in
nj = '6-nextjs-drop-in/'
os.makedirs(OUT + '/' + nj + 'app', exist_ok=True); os.makedirs(OUT + '/' + nj + 'public/icons', exist_ok=True)
shutil.copy(OUT + '/' + ic + 'icon.svg', OUT + '/' + nj + 'app/icon.svg')
shutil.copy(OUT + '/' + ic + 'favicon.ico', OUT + '/' + nj + 'app/favicon.ico')
shutil.copy(OUT + '/' + ic + 'apple-touch-icon-180.png', OUT + '/' + nj + 'app/apple-icon.png')
shutil.copy(OUT + '/' + so + 'og-image-1200x630.png', OUT + '/' + nj + 'app/opengraph-image.png')
for f in ('android-chrome-192.png', 'android-chrome-512.png', 'maskable-512.png'):
    shutil.copy(OUT + '/' + ic + f, OUT + '/' + nj + 'public/icons/' + f)
json.dump({'name': 'Hadu', 'short_name': 'Hadu', 'description': TAGLINE, 'start_url': '/', 'display': 'standalone',
           'background_color': NAVY, 'theme_color': TEAL,
           'icons': [{'src': '/icons/android-chrome-192.png', 'sizes': '192x192', 'type': 'image/png'},
                     {'src': '/icons/android-chrome-512.png', 'sizes': '512x512', 'type': 'image/png'},
                     {'src': '/icons/maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]},
          open(OUT + '/' + nj + 'app/manifest.webmanifest', 'w'), indent=2)
print(sum(len(f) for _, _, f in os.walk(OUT)), 'files')
