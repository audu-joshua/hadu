import re, random
exec(open('/home/claude/build_logos.py').read())
MK = OUT + '/7-mockups/'

def T(text, size, color, x, y, w=800, anchor='start', track=0, op=1):
    parts, _ = run(w, text, 1000, track)
    wd = union([p[2] for p in parts])[2]; s = size / 1000
    if anchor == 'middle': x -= wd * s / 2
    elif anchor == 'end': x -= wd * s
    return '<g transform="translate(%.1f %.1f) scale(%.4f)" opacity="%s">%s</g>' % (
        x, y, s, op, ''.join('<path d="%s" fill="%s"/>' % (d, color) for _, d, _ in parts))

def R(x, y, w, h, r, fill, op=1, extra=''):
    return '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s" opacity="%s" %s/>' % (x, y, w, h, r, fill, op, extra)

def shadow(x, y, w, h, r, n=6):
    return ''.join(R(x - i * 2, y + 6 + i * 3, w + i * 4, h, r + i, '#0E2A47', 0.05) for i in range(n))

def tile_in(x, y, size, bg=TEAL, l=WHITE, d=GOLD):
    t = tile(l, d, bg, 0.58, True, 512)
    inner = re.sub(r'^<svg[^>]*>|</svg>$', '', t)
    return '<g transform="translate(%.1f %.1f) scale(%.4f)">%s</g>' % (x, y, size / 512, inner)

def logo(inner_bb, cx, cy, tw):
    return place(inner_bb[0], inner_bb[1], cx, cy, tw=tw)

def canvas(W, H, body, bg='#E6EEEE'):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s%s</svg>' % (W, H, W, H, R(0, 0, W, H, 0, bg), body)

WM_L, WM_D, WM_W = wordmark(NAVY, GOLD, TEAL), wordmark(WHITE, GOLD, GOLD), wordmark(WHITE, WHITE, WHITE)
ST_D = stacked(WHITE, GOLD, GOLD, MUTED_D)

def phone(x, y, w, h, screen, content):
    return (shadow(x, y, w, h, 56) + R(x, y, w, h, 56, NAVY) +
            '<clipPath id="c%d"><rect x="%.0f" y="%.0f" width="%.0f" height="%.0f" rx="44"/></clipPath>' % (x, x + 12, y + 12, w - 24, h - 24) +
            '<g clip-path="url(#c%d)">%s%s</g>' % (x, R(x + 12, y + 12, w - 24, h - 24, 0, screen), content) +
            R(x + w / 2 - 55, y + 24, 110, 28, 14, '#050E18'))

def qr(x, y, size, n=25):
    random.seed(7); c = size / n; out = ''
    def finder(ox, oy):
        return R(x + ox * c, y + oy * c, 7 * c, 7 * c, 0, NAVY) + R(x + (ox + 1) * c, y + (oy + 1) * c, 5 * c, 5 * c, 0, WHITE) + R(x + (ox + 2) * c, y + (oy + 2) * c, 3 * c, 3 * c, 0, NAVY)
    for i in range(n):
        for j in range(n):
            if (i < 8 and j < 8) or (i > n - 9 and j < 8) or (i < 8 and j > n - 9): continue
            if random.random() > 0.52: out += R(x + i * c, y + j * c, c + .4, c + .4, 0, NAVY)
    return out + finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7)

# 1. Home screen with app icon
b = ''
cols = ['#F2B33D', '#7FB5B5', '#FFFFFF', '#9FB5D0', '#C8D8D8', '#E8C9A0', '#B8C7E0', '#A5C9B8']
grid = [(c, r) for r in range(4) for c in range(4)]
for k, (c, r) in enumerate(grid):
    ix, iy = 500 + 22 + c * 86 + 14, 220 + r * 124
    if (c, r) == (1, 1):
        b += tile_in(ix, iy, 64) + T('Hadu', 15, WHITE, ix + 32, iy + 90, 600, 'middle')
    else:
        b += R(ix, iy, 64, 64, 15, cols[k % len(cols)], 0.55) + R(ix + 12, iy + 76, 40, 8, 4, WHITE, 0.45)
for c in range(4):
    b += R(500 + 36 + c * 86, 780, 64, 64, 15, WHITE, 0.3)
b += T('9:41', 20, WHITE, 540, 80 + 20, 600)
wall = '<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient></defs>' % (TEAL, NAVY)
body = wall + phone(500, 60, 400, 880, 'url(#w)', b)
body += T('Your icon, on the home screen', 34, NAVY, 700, 990, 800, 'middle')
save('7-mockups/01-app-icon-home-screen', canvas(1400, 1040, body), 1400)

# 2. Ticket + scanner
t = R(530 - 372, 0, 1, 1, 0, WHITE, 0)
ticket = R(0, 0, 360, 780, 0, '#F4F8F8') + R(0, 0, 360, 190, 0, NAVY)
ticket += logo(WM_D, 180, 112, 120) + T('Discover. Connect. Create.', 12, MUTED_D, 180, 160, 600, 'middle')
ticket += R(24, 150, 312, 560, 22, WHITE) + '<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient></defs>' % (TEAL, NAVY)
ticket += R(24, 150, 312, 130, 22, 'url(#f)') + R(24, 240, 312, 40, 0, WHITE) + R(24, 150, 312, 90, 22, 'url(#f)') + '<circle cx="290" cy="195" r="26" fill="%s"/>' % GOLD
ticket += R(40, 236, 96, 26, 13, GOLD) + T('GENERAL', 13, NAVY, 88, 255, 800, 'middle')
ticket += T('Sunset Live Session', 26, NAVY, 40, 310) + T('Sat 21 Nov · 6 PM', 16, MUTED_L, 40, 342, 600) + T('Jimeta Riverside, Yola', 16, MUTED_L, 40, 366, 600)
ticket += qr(90, 396, 180) + T('HDU-7K2Q-48', 16, NAVY, 180, 618, 800, 'middle', 40) + T('Show this at the gate', 13, MUTED_L, 180, 650, 600, 'middle')
scan = R(0, 0, 360, 780, 0, '#12873F') + '<path d="M110 340 L160 392 L255 276" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>'
scan += T('VALID', 56, WHITE, 180, 500, 800, 'middle') + T('Amina B. · General · 1 of 2', 16, WHITE, 180, 540, 600, 'middle') + T('Gate A', 14, WHITE, 180, 566, 600, 'middle', 0, .85)
body = phone(220, 60, 384, 804, WHITE, '<g transform="translate(232 72)">%s</g>' % ticket) + phone(700, 60, 384, 804, WHITE, '<g transform="translate(712 72)">%s</g>' % scan)
body += T('Digital ticket', 30, NAVY, 412, 930, 800, 'middle') + T('Scanner result', 30, NAVY, 892, 930, 800, 'middle')
save('7-mockups/02-ticket-and-scanner', canvas(1300, 990, body), 1300)

# 3. Website
b = R(110, 70, 1180, 760, 20, '#fff') + shadow(110, 70, 1180, 760, 20) + R(110, 70, 1180, 760, 20, WHITE)
b += R(110, 70, 1180, 56, 20, '#E3EBEB') + R(110, 100, 1180, 26, 0, '#E3EBEB')
for i, c in enumerate(['#F2B33D', '#C8D8D8', '#C8D8D8']): b += '<circle cx="%d" cy="98" r="7" fill="%s"/>' % (138 + i * 24, c)
b += R(520, 82, 360, 32, 16, WHITE) + T('hadutickets.com', 15, MUTED_L, 700, 104, 600, 'middle')
b += logo(WM_L, 220, 190, 112) + T('Explore', 17, NAVY, 780, 196, 600) + T('For organisers', 17, NAVY, 870, 196, 600)
b += R(1020, 166, 188, 44, 22, NAVY) + T('Find an event', 16, WHITE, 1100, 194, 600, 'middle') + '<path d="M1170 197 L1182 185 M1172 185 L1182 185 L1182 195" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
b += T('Discover.', 96, NAVY, 170, 380) + T('Connect.', 96, TEAL, 170, 480) + T('Create.', 96, NAVY, 170, 580)
b += T('Find events in Yola and book in seconds.', 22, MUTED_L, 172, 640, 600)
b += R(170, 676, 190, 52, 26, TEAL) + T('Explore events', 18, WHITE, 265, 710, 600, 'middle') + R(380, 676, 190, 52, 26, '#E3EBEB') + T('For organisers', 18, NAVY, 475, 710, 600, 'middle')
b += '<defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient></defs>' % (TEAL, NAVY)
for i, (x, y, c) in enumerate([(780, 300, 'url(#g1)'), (990, 360, GOLD), (880, 520, NAVY)]):
    b += R(x, y, 200, 240, 22, c) + R(x + 18, y + 170, 120, 14, 7, WHITE if c != GOLD else NAVY, .9) + R(x + 18, y + 196, 80, 10, 5, WHITE if c != GOLD else NAVY, .55) + '<circle cx="%d" cy="%d" r="22" fill="%s"/>' % (x + 160, y + 40, GOLD if c != GOLD else TEAL)
save('7-mockups/03-website-header-and-hero', canvas(1400, 900, b), 1400)

# 4. Business cards
def card(x, y, ang, body):
    return '<g transform="rotate(%d %d %d)">%s</g>' % (ang, x + 350, y + 200, shadow(x, y, 700, 400, 24) + body)
front = R(120, 120, 700, 400, 24, NAVY) + logo(ST_D, 470, 320, 440)
back = R(540, 460, 700, 400, 24, WHITE) + tile_in(580, 500, 84) + T('Your Name', 40, NAVY, 580, 660) + T('Founder', 22, MUTED_L, 582, 696, 600)
back += T('hello@hadutickets.com', 22, TEAL, 582, 770, 600) + T('hadutickets.com', 22, NAVY, 582, 804, 600) + R(1060, 480, 6, 340, 3, GOLD)
save('7-mockups/04-business-cards', canvas(1400, 1000, card(120, 120, -5, front) + card(540, 460, 4, back).replace(shadow(540, 460, 700, 400, 24), shadow(540, 460, 700, 400, 24)) if False else card(120, 120, -5, front.replace(shadow(120, 120, 700, 400, 24), '')) + card(540, 460, 4, back)), 1400)

# 5. Wristband + stub
b = shadow(80, 130, 1240, 190, 40) + R(80, 130, 1240, 190, 40, TEAL) + R(80, 130, 1240, 20, 10, GOLD) + R(80, 300, 1240, 20, 10, GOLD)
for i in range(3): b += logo(WM_W, 330 + i * 370, 225, 190)
b += '<circle cx="130" cy="225" r="14" fill="#E6EEEE"/><circle cx="1270" cy="225" r="14" fill="#E6EEEE"/>'
b += shadow(280, 470, 840, 300, 26) + R(280, 470, 840, 300, 26, NAVY) + R(900, 470, 220, 300, 26, GOLD) + R(880, 470, 40, 300, 0, GOLD)
b += '<line x1="900" y1="490" x2="900" y2="750" stroke="#0E2A47" stroke-width="4" stroke-dasharray="12 10"/>'
b += logo(ST_D, 520, 620, 380) + T('ADMIT', 34, NAVY, 1010, 600, 800, 'middle', 60) + T('ONE', 34, NAVY, 1010, 648, 800, 'middle', 60) + T('No. 0048', 18, NAVY, 1010, 700, 600, 'middle')
save('7-mockups/05-wristband-and-ticket-stub', canvas(1400, 900, b), 1400)

# 6. Social post
b = R(0, 0, 1080, 1080, 0, TEAL) + '<circle cx="980" cy="120" r="260" fill="%s"/>' % GOLD + '<circle cx="980" cy="120" r="150" fill="%s" opacity=".35"/>' % TEAL
b += tile_in(80, 80, 120, NAVY) + T('Discover.', 170, WHITE, 80, 520) + T('Connect.', 170, WHITE, 80, 690) + T('Create.', 170, GOLD, 80, 860)
b += logo(WM_W, 215, 990, 150) + T('hadutickets.com', 30, WHITE, 1000, 1000, 600, 'end')
save('7-mockups/06-social-post', b.join(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">', '</svg>']), 1080)
print('mockups done')
