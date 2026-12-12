#!/usr/bin/env python3
"""v10: building / ground textures made from the player's own photos (tools/photo/*.jpg).
usage: python3 tools/photo_textures.py [collage.png]   (with a collage: re-crops the tiles first)
Brand logos on the shop photo are painted over with our own stickers."""
import os, sys, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'photo'); OUT = os.path.join(ROOT, 'tex')
os.makedirs(SRC, exist_ok=True)
R = np.random.default_rng(10)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

TILES = {'panel': (2, 2, 412, 518), 'brick': (417, 2, 852, 548), 'shop': (857, 258, 1253, 548), 'door': (2, 566, 297, 953),
         'win': (303, 566, 593, 953), 'conc': (598, 566, 785, 953), 'red': (790, 566, 950, 953), 'old': (955, 563, 1254, 955),
         'asph': (2, 962, 498, 1252), 'pave': (505, 962, 875, 1252), 'curb': (882, 962, 1252, 1252)}

if len(sys.argv) > 1:
    im = Image.open(sys.argv[1]).convert('RGB')
    for k, b in TILES.items(): im.crop(b).save(os.path.join(SRC, k + '.jpg'), quality=95)

def load(k): return cv2.imread(os.path.join(SRC, k + '.jpg'))[..., ::-1].astype(np.float32) / 255
def save(name, img, q=84):
    if img.dtype != np.uint8: img = np.clip(img * 255 + .5, 0, 255).astype(np.uint8)
    if img.ndim == 3: img = img[..., ::-1]
    cv2.imwrite(os.path.join(OUT, name), img, [cv2.IMWRITE_WEBP_QUALITY, q])
def lum(c): return c[..., 0] * .3 + c[..., 1] * .59 + c[..., 2] * .11
def rs(img, w, h): return cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA if w < img.shape[1] else cv2.INTER_CUBIC)

def seamless(img, edge=.22):
    """offset-blend: the copy shifted by half a tile hides the borders of the original"""
    h, w = img.shape[:2]
    y = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h * edge); x = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w * edge)
    m = np.clip(np.minimum(y[:, None], x[None, :]), 0, 1); m = m * m * (3 - 2 * m)
    sh = np.roll(np.roll(img, h // 2, 0), w // 2, 1)
    return img * m[..., None] + sh * (1 - m[..., None]) if img.ndim == 3 else img * m + sh * (1 - m)

def tile(img, w, h):
    ry, rx = -(-h // img.shape[0]), -(-w // img.shape[1])
    return np.tile(img, (ry, rx, 1) if img.ndim == 3 else (ry, rx))[:h, :w]

def height_of(c, blur=1.2):
    l = lum(c); hp = l - cv2.GaussianBlur(l, (0, 0), 12) + .5
    return cv2.GaussianBlur(hp, (0, 0), blur)

def normal(hgt, s=4.0):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * .5 * s; dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * .5 * s
    n = np.dstack([-dx, dy, np.ones_like(hgt)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5

def maps(name, col, glass=None, ns=5, rough=.9):
    """colour + normal + ORM (r=ao g=rough b=metal) from a photo"""
    hgt = height_of(col); save(name + '_c.webp', col, 86); save(name + '_n.webp', normal(hgt, ns), 82)
    l = lum(col); ao = np.clip(.55 + cv2.GaussianBlur(l, (0, 0), 6) * .9, .5, 1)
    rg = np.clip(rough - (l - .5) * .15, .4, 1); mt = np.zeros_like(l)
    if glass is not None: rg = rg * (1 - glass) + .12 * glass; mt = glass * .5; ao = np.maximum(ao, glass)
    save(name + '_orm.webp', np.dstack([ao, rg, mt]), 82)

def rect_mask(shape, rects, feather=1.5):
    m = np.zeros(shape[:2], np.float32)
    for x0, y0, x1, y1 in rects: m[max(0, int(y0)):int(y1), max(0, int(x0)):int(x1)] = 1
    return cv2.GaussianBlur(m, (0, 0), feather) if feather else m

WARM = [(1, .82, .5), (1, .9, .66), (1, .78, .45), (.75, .88, 1), (1, .95, .8), (1, .68, .36)]
def emissive(col, glass_rects_by_cell, size=1024, p=.45):
    """lit windows for the night: glass pixels of some windows glow with a warm colour"""
    e = np.zeros((size, size, 3), np.float32); l = lum(col)
    for rects in glass_rects_by_cell:
        for r in rects:
            if R.random() > p: continue
            m = rect_mask(col.shape, [r], 0)
            c = np.array(WARM[R.integers(len(WARM))], np.float32) * (.55 + .45 * np.clip(l * 1.6, 0, 1))[..., None]
            e = e * (1 - m[..., None]) + c * m[..., None] * R.uniform(.7, 1)
    return rs(e, 512, 512)

# ---------------------------------------------------------------- PHOTO FACADES (tile = 16m x 14m = 2 bays x 4 floors)
def photo_facade(src, x0, x1, floors, wins, order, tint=(1, 1, 1), sat=1.0):
    """src: photo; floors: [(y0,y1)]; wins: per floor list of glass rects in photo coords; order: floor index per row,col"""
    N = 1024; cw, ch, ov = 512, 256, 24
    col = np.zeros((N, N, 3), np.float32); wsum = np.zeros((N, N), np.float32); glass_cells = []
    gl = np.zeros((N, N), np.float32)
    for r in range(4):
        for c in range(2):
            fi = order[c][r]; fy0, fy1 = floors[fi]
            cell = rs(src[fy0:fy1, x0:x1], cw + 2 * ov, ch)
            sx, sy = (cw + 2 * ov) / (x1 - x0), ch / (fy1 - fy0)
            # horizontal cross-fade with the neighbour cell (wraps around the tile)
            ramp = np.clip(np.minimum(np.arange(cw + 2 * ov), cw + 2 * ov - 1 - np.arange(cw + 2 * ov)) / (2 * ov), 0, 1)
            xs = (np.arange(cw + 2 * ov) + c * cw - ov) % N
            col[r * ch:(r + 1) * ch, xs] += cell * ramp[None, :, None]; wsum[r * ch:(r + 1) * ch, xs] += ramp[None, :]
            rects = [((a - x0) * sx + c * cw - ov, (b - fy0) * sy + r * ch, (cc - x0) * sx + c * cw - ov, (d - fy0) * sy + r * ch) for a, b, cc, d in wins[fi]]
            glass_cells.append(rects); gl = np.maximum(gl, rect_mask(gl.shape, rects, 1))
    col /= np.maximum(wsum, 1e-3)[..., None]
    g = lum(col)[..., None]; col = g + (col - g) * sat; col = np.clip(col * np.array(tint, np.float32), 0, 1)
    return col, gl, glass_cells

def compose_facade(wall, win, win_glass, cols=3, ww=112, wh=126, oy=60):
    """plain wall tile + one photographed window repeated on a grid (3 per 16m, 4 floors)"""
    N = 1024; col = wall.copy(); gl = np.zeros((N, N), np.float32); cells = []
    wimg = rs(win, ww, wh); gx0, gy0, gx1, gy1 = win_glass; sx, sy = ww / win.shape[1], wh / win.shape[0]
    a = np.ones((wh, ww), np.float32); f = 3
    a[:f] *= np.linspace(0, 1, f)[:, None]; a[-f:] *= np.linspace(1, 0, f)[:, None]; a[:, :f] *= np.linspace(0, 1, f)[None]; a[:, -f:] *= np.linspace(1, 0, f)[None]
    for r in range(4):
        for c in range(cols):
            x = int((c + .5) * N / cols - ww / 2); y = r * 256 + oy
            col[y:y + wh, x:x + ww] = col[y:y + wh, x:x + ww] * (1 - a[..., None]) + wimg * a[..., None]
            # soft shadow under the sill
            col[y + wh:y + wh + 10, x:x + ww] *= np.linspace(.7, 1, 10)[:, None, None]
            rc = [(x + gx0 * sx, y + gy0 * sy, x + gx1 * sx, y + gy1 * sy)]
            cells.append(rc); gl = np.maximum(gl, rect_mask(gl.shape, rc, 1))
    return col, gl, cells

def detail_from(src_tile, color, n=1024, scale=1.0, amt=1.0):
    """colour plaster/paint with the grain of a photographed wall"""
    l = lum(src_tile); l = l / max(l.mean(), 1e-3)
    l = seamless(l); t = tile(rs(l, int(l.shape[1] * scale), int(l.shape[0] * scale)), n, n)
    return np.clip(np.array(color, np.float32)[None, None] * (1 + (t[..., None] - 1) * amt), 0, 1)

def mirror_tile(img): return np.concatenate([np.concatenate([img, img[:, ::-1]], 1), np.concatenate([img[::-1], img[::-1, ::-1]], 1)], 0)

def facades():
    panel, brick = load('panel'), load('brick')
    P_FL = [(0, 172), (172, 344), (344, 516)]
    P_W = [[(64, 32, 132, 120), (204, 8, 398, 104)], [(62, 210, 132, 298), (248, 214, 366, 276)], [(62, 380, 132, 468), (246, 382, 368, 466)]]
    B_FL = [(10, 192), (192, 374)]
    B_W = [[(44, 45, 120, 132), (198, 10, 398, 106)], [(44, 230, 120, 318), (185, 205, 398, 290)]]
    sets = {
        0: (brick, 0, 435, B_FL, B_W, [[0, 1, 0, 1], [1, 0, 1, 0]], (1, 1, 1), 1),
        2: (panel, 0, 406, P_FL, P_W, [[0, 1, 2, 0], [1, 2, 0, 1]], (1, 1, 1), 1),
        4: (panel, 0, 406, P_FL, P_W, [[2, 0, 1, 2], [0, 1, 2, 0]], (.86, .92, 1.02), .8),
        8: (panel, 0, 406, P_FL, P_W, [[1, 2, 0, 1], [2, 0, 1, 2]], (1.06, 1.02, .9), 1.1),
    }
    for i, (src, x0, x1, fl, w, order, tint, sat) in sets.items():
        col, gl, cells = photo_facade(src, x0, x1, fl, w, order, tint, sat)
        maps(f'facade{i}', col, gl); save(f'facade{i}_e.webp', emissive(col, cells), 80)
    # red brick + photographed plastic window
    win = load('win'); wcrop = win[32:308, 27:272]; wglass = (15, 23, 220, 245)
    red = load('red'); bt = mirror_tile(red[4:380, 2:158]); wall = tile(rs(bt, int(bt.shape[1] * .62), int(bt.shape[0] * .62)), 1024, 1024)
    col, gl, cells = compose_facade(wall, wcrop, wglass); maps('facade1', col, gl, ns=7); save('facade1_e.webp', emissive(col, cells), 80)
    # concrete panel wall + window (light)
    conc = load('conc'); ct = seamless(rs(conc[4:384, 4:184], 256, 512)); wall = tile(ct, 1024, 1024) * 1.08
    col, gl, cells = compose_facade(np.clip(wall, 0, 1), wcrop, wglass); maps('facade7', col, gl); save('facade7_e.webp', emissive(col, cells), 80)
    # old yellow house: plaster with concrete grain + its framed windows (palettes 3 and 5)
    old = load('old'); owin = old[96:190, 143:205]; oglass = (11, 20, 50, 84)
    for i, c in ((3, (.86, .7, .38)), (5, (.78, .55, .44))):
        wall = detail_from(conc[4:384, 4:184], c, scale=1.4, amt=.8)
        col, gl, cells = compose_facade(wall, owin, oglass, cols=4, ww=92, wh=140, oy=50)
        # cornice line between floors
        for r in range(4): col[r * 256 + 236:r * 256 + 246] *= .82
        maps(f'facade{i}', col, gl); save(f'facade{i}_e.webp', emissive(col, cells), 80)

# ---------------------------------------------------------------- SHOPS (16m x 3.5m strip) + DOORS
def sticker(img, cx, cy, r, text, bg, fg):
    """paints our own round sticker over a brand logo (PIL, in-place on float image)"""
    p = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(p)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=bg, outline=(255, 255, 255), width=max(1, r // 8))
    f = ImageFont.truetype(FONT, max(6, int(r * (1.0 if len(text) < 3 else .62))))
    d.text((cx, cy), text, font=f, fill=fg, anchor='mm')
    return np.asarray(p).astype(np.float32) / 255

def debrand_shop(shop):
    s = shop.copy()
    s[60:92, 74:108] = cv2.GaussianBlur(s[50:102, 64:118], (0, 0), 6)[10:42, 10:44]  # small logo on the wall
    s = sticker(s, 154, 131, 13, '24', (255, 214, 0), (40, 40, 40))
    s = sticker(s, 212, 130, 12, '%', (255, 214, 0), (200, 20, 20))
    s = sticker(s, 334, 110, 12, '24', (255, 214, 0), (40, 40, 40))
    return s

def shelves(w, h, seed):
    """a lit shop interior seen through glass: shelves with colourful goods"""
    rng = np.random.default_rng(seed); img = np.ones((h, w, 3), np.float32) * np.array([.86, .84, .78], np.float32)
    rows = 4; rh = h // rows
    for r in range(rows):
        y0 = r * rh; img[y0 + rh - 5:y0 + rh - 2] = (.55, .5, .45); x = 2
        while x < w - 4:
            bw = int(rng.integers(5, 14)); bh = int(rng.integers(rh // 3, rh - 8)); c = rng.random(3) * .8 + .15
            img[y0 + rh - 5 - bh:y0 + rh - 5, x:x + bw] = c; img[y0 + rh - 5 - bh:y0 + rh - 5 - bh + 2, x:x + bw] *= 1.25; x += bw + int(rng.integers(1, 3))
    g = np.linspace(.0, 1, w)[None, :, None]; img = img * (.78 + .22 * np.sin(g * 3.1)) # lamp falloff
    return np.clip(img, 0, 1)

def glass_over(v, k=.35):
    """window reflection: a diagonal light band and darkening at the top"""
    h, w = v.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    band = np.exp(-((xx / w - yy / h * .6 - .25) ** 2) / .01) * .35 + np.exp(-((xx / w - yy / h * .6 - .55) ** 2) / .003) * .2
    return np.clip(v * (1 - k * (1 - yy / h) * .5)[..., None] + band[..., None] * k, 0, 1)

def text_on(img, x, y, txt, size, fg, bg=None):
    p = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(p); f = ImageFont.truetype(FONT, size)
    if bg: bb = d.textbbox((x, y), txt, font=f, anchor='mm'); d.rectangle([bb[0] - 4, bb[1] - 3, bb[2] + 4, bb[3] + 3], fill=bg)
    d.text((x, y), txt, font=f, fill=fg, anchor='mm'); return np.asarray(p).astype(np.float32) / 255

def shop_strip(variant, shop, conc, red, win):
    """one 16m x 3.5m ground-floor strip (1024 x 256) in one of four styles"""
    W, H = 1024, 256; ppm = W / 16; y0, y1 = 34, H - 50; e = np.zeros((H, W), np.float32)
    if variant == 0:   # corner grocery from the photo
        wall = tile(rs(seamless(rs(shop[4:214, 262:302], 80, 420)), 64, 336), W, H)
        frame = np.array([.55, .57, .6], np.float32); vit = lambda i, w, h: rs(shop[94:203, 308:394], w, h) * (1 + .06 * (i % 2))
        plinth = tile(seamless(rs(shop[224:258, 262:302], 64, 40)), W, 40)
    elif variant == 1: # dark cladding, shelves with goods
        wall = detail_from(conc[4:384, 4:184], (.3, .32, .35), W, scale=1.2, amt=.5)[:H]
        for x in range(0, W, 64): wall[:, x:x + 2] *= .6
        frame = np.array([.15, .15, .17], np.float32); vit = lambda i, w, h: glass_over(shelves(w, h, i + 7))
        plinth = np.ones((40, W, 3), np.float32) * .12
    elif variant == 2: # brick cafe with curtains and an awning
        bt = mirror_tile(red[4:380, 2:158]); wall = tile(rs(bt, int(bt.shape[1] * .5), int(bt.shape[0] * .5)), W, H)
        frame = np.array([.92, .92, .9], np.float32); vit = lambda i, w, h: rs(win[55:277, 42:247], w, h)
        plinth = np.ones((40, W, 3), np.float32) * np.array([.28, .2, .17], np.float32)
    else:              # white boutique: big dark glass, mannequins
        wall = detail_from(conc[4:384, 4:184], (.9, .89, .86), W, scale=1.3, amt=.35)[:H]
        frame = np.array([.75, .62, .3], np.float32)
        def vit(i, w, h):
            v = np.ones((h, w, 3), np.float32) * np.array([.2, .19, .22], np.float32)
            for m in range(3):  # mannequin silhouettes in bright clothes
                cx = int(w * (m + .5) / 3); c = np.array([[.85, .2, .3], [.95, .95, .95], [.2, .45, .85]][(m + i) % 3], np.float32)
                cv2.circle(v, (cx, int(h * .18)), max(3, w // 22), (.8, .7, .62), -1)
                cv2.rectangle(v, (cx - w // 14, int(h * .26)), (cx + w // 14, int(h * .66)), c.tolist(), -1)
                cv2.rectangle(v, (cx - w // 20, int(h * .66)), (cx + w // 20, int(h * .95)), (.12, .12, .14), -1)
            v[: int(h * .08)] = (1, .95, .8)  # lamp strip
            return glass_over(v, .5)
        plinth = np.ones((40, W, 3), np.float32) * .8
    col = wall[:H, :W].copy(); col[H - 40:] = plinth
    stick = [('24', (255, 214, 0), (40, 40, 40)), ('-30%', (230, 30, 40), (255, 255, 255)), ('ОТКРЫТО', (30, 140, 60), (255, 255, 255)), ('СКИДКИ', (255, 120, 0), (255, 255, 255))]
    for i in range(4):
        cx = (i * 4 + 2) * ppm; w = int(2.7 * ppm); x0 = int(cx - w / 2)
        col[y0 - 6:y1 + 6, x0 - 6:x0 + w + 6] = frame
        col[y0:y1, x0:x0 + w] = vit(i, w, y1 - y0); e[y0:y1, x0:x0 + w] = 1
        col[y1 + 6:y1 + 12, x0 - 10:x0 + w + 10] = (.7, .7, .7)
        if variant in (1, 3) and i % 2 == 0:
            t, bg, fg = stick[(i // 2 + variant) % 4]; col = text_on(col, x0 + w // 2, y1 - 16, t, 15, fg, bg)
    if variant == 2:  # striped awning over every window
        for i in range(4):
            cx = (i * 4 + 2) * ppm; w = int(3.1 * ppm); x0 = int(cx - w / 2)
            for k in range(0, w, 14): col[8:30, x0 + k:x0 + min(w, k + 7)] = (.75, .1, .12); col[8:30, x0 + k + 7:x0 + min(w, k + 14)] = (.95, .93, .9)
            col[30:34, x0:x0 + w] *= .5
    return col, e

def shops():
    shop = debrand_shop(load('shop')); conc, red, win = load('conc'), load('red'), load('win')
    cols, es = [], []
    for v in range(4):
        c, e = shop_strip(v, shop, conc, red, win); cols.append(c); es.append(e)
    col = np.concatenate(cols[::-1], 0); gl = np.concatenate(es[::-1], 0)  # variant k sits at v = k/4 .. (k+1)/4
    hgt = height_of(col); save('shop_c.webp', col, 86); save('shop_n.webp', normal(hgt, 4), 82)
    l = lum(col); save('shop_orm.webp', np.dstack([np.ones_like(l), np.clip(.85 - gl * .7, .1, 1), gl * .3]), 82)
    save('shop_e.webp', rs(col * gl[..., None] * 1.25, 512, 512), 80)
    # doors: shop glass door (de-branded) in four frame colours, entrance metal door of a panel house
    sd = rs(shop[58:244, 118:252], 256, 360)
    hsv = cv2.cvtColor((sd * 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    green = np.clip((hsv[..., 1] - 50) / 40, 0, 1) * ((hsv[..., 0] > 47) & (hsv[..., 0] < 95)) * np.clip((hsv[..., 2] - 20) / 30, 0, 1)
    green = cv2.morphologyEx(green.astype(np.float32), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))  # drop thin JPEG fringes around the stickers
    green = cv2.GaussianBlur(cv2.dilate(green, np.ones((3, 3), np.uint8)), (0, 0), .8)[..., None]
    l = lum(sd)[..., None]
    for k, c in enumerate([None, (.75, .12, .12), (.13, .13, .15), (.88, .88, .9)]):
        out = sd if c is None else sd * (1 - green) + np.clip(np.array(c, np.float32) * (.5 + l), 0, 1) * green
        save('door_shop%s.webp' % ('' if k == 0 else k), out, 86)
    door = load('door'); save('door_house.webp', rs(door[100:352, 66:236], 256, 360), 86)
    save('canopy.webp', rs(door[18:46, 8:290], 256, 32), 86)

# ---------------------------------------------------------------- GROUND
def clean_snow(img, thr=.62):
    """inpaint snow crumbs and paint lines so the tile does not repeat them"""
    l = lum(img); m = ((l > thr) | ((img.max(2) - img.min(2)) < .04) & (l > .55)).astype(np.uint8)
    m = cv2.dilate(m, np.ones((5, 5), np.uint8)); u = (np.clip(img, 0, 1) * 255).astype(np.uint8)
    out = cv2.inpaint(u, m, 5, cv2.INPAINT_TELEA).astype(np.float32) / 255
    # inpaint is smooth: put the grain back
    n = R.normal(0, .035, out.shape[:2]).astype(np.float32); out += cv2.GaussianBlur(n, (0, 0), .7)[..., None]
    return np.clip(out, 0, 1)

def ground():
    a = clean_snow(load('asph')[150:290, :]); a = np.concatenate([a, a[::-1]], 0)  # below the lane line
    a = seamless(rs(a, 1024, 1024)); maps('asphalt', a, ns=3, rough=.85)
    p = load('pave'); p = clean_snow(p, .66); p = seamless(rs(p, 1024, 800)); p = rs(p, 1024, 1024)
    maps('sidewalk', p, ns=6, rough=.9)
    c = load('conc'); c = seamless(rs(c[4:384, 4:184], 512, 512)); maps('concrete', c, ns=4)

if __name__ == '__main__':
    facades(); shops(); ground(); print('photo textures ok')
