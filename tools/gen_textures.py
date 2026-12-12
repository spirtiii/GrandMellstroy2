#!/usr/bin/env python3
"""Procedural PBR texture generator for Grand of Melstroy 2.
Outputs JPG/PNG into ../tex/. Maps: *_c (albedo, sRGB), *_n (normal, OpenGL), *_orm (R=AO/mask, G=roughness, B=metalness), *_e (emissive)."""
import numpy as np, cv2, os, sys
OUT = os.path.join(os.path.dirname(__file__), '..', 'tex'); os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7)

def fbm(n, oct=6, base=4, pers=.55, seed=None, aspect=1):
    rng = np.random.default_rng(seed) if seed is not None else R
    h, w = int(n * aspect), n
    out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(oct):
        g = base * 2 ** o
        gh, gw = max(1, int(g * aspect)), g
        if g >= n: break
        a = rng.random((gh, gw)).astype(np.float32)
        t = np.tile(a, (3, 3))
        t = cv2.resize(t, (w * 3, h * 3), interpolation=cv2.INTER_CUBIC)
        out += t[h:2 * h, w:2 * w] * amp; tot += amp; amp *= pers
    out /= tot; out = (out - out.min()) / (np.ptp(out) + 1e-6); return out

def normal(hgt, s=4.0):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * .5 * s
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * .5 * s
    n = np.dstack([-dx, dy, np.ones_like(hgt)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * .5 + .5) * 255).astype(np.uint8)

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255

def save(name, img, q=86):
    p = os.path.join(OUT, name)
    if img.dtype != np.uint8: img = np.clip(img * 255, 0, 255).astype(np.uint8)
    if img.ndim == 3 and img.shape[2] == 3: img = img[..., ::-1]
    if img.ndim == 3 and img.shape[2] == 4: img = img[..., [2, 1, 0, 3]]
    if name.endswith('.png'): cv2.imwrite(p, img, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    else: cv2.imwrite(p, img, [cv2.IMWRITE_JPEG_QUALITY, q])
    print(name, os.path.getsize(p) // 1024, 'KB')

def orm(ao, rough, metal):
    return np.dstack([ao, rough, metal]).astype(np.float32)

def speckle(n, dens, seed=None):
    rng = np.random.default_rng(seed) if seed is not None else R
    a = (rng.random((n, n)) < dens).astype(np.float32)
    return a

# ---------------------------------------------------------------- ASPHALT
def asphalt(N=1024):
    base = fbm(N, 7, 4) ; fine = fbm(N, 3, 128, .6)
    agg = speckle(N, .06) * R.random((N, N)).astype(np.float32); agg = cv2.GaussianBlur(agg, (3, 3), .6)
    col = np.ones((N, N, 3), np.float32) * hexc('#3b3e44')
    col *= (.82 + base[..., None] * .3); col += (agg[..., None] - .03) * .25; col *= (.92 + fine[..., None] * .16)
    hgt = agg * .6 + fine * .4
    # patches
    for _ in range(5):
        x, y, w, h = R.integers(0, N), R.integers(0, N), R.integers(80, 260), R.integers(60, 200)
        m = np.zeros((N, N), np.float32); cv2.rectangle(m, (x, y), (x + w, y + h), 1, -1); m = np.roll(np.roll(m, 0, 0), 0, 1)
        k = R.choice([.9, 1.08]); col *= (1 + (k - 1) * m[..., None]); hgt += m * .15
    # oil stains
    for _ in range(8):
        m = np.zeros((N, N), np.float32); cv2.ellipse(m, (int(R.integers(0, N)), int(R.integers(0, N))), (int(R.integers(10, 40)), int(R.integers(8, 24))), float(R.random() * 180), 0, 360, 1, -1)
        m = cv2.GaussianBlur(m, (0, 0), 10); col *= (1 - .16 * m[..., None])
    # cracks
    cr = np.zeros((N, N), np.float32)
    for _ in range(22):
        x, y = R.random() * N, R.random() * N; a = R.random() * 6.28; pts = []
        for k in range(R.integers(8, 30)):
            pts.append((int(x) % N, int(y) % N)); a += R.normal() * .5; x += np.cos(a) * 9; y += np.sin(a) * 9
        for i in range(len(pts) - 1):
            if abs(pts[i][0] - pts[i + 1][0]) < 40 and abs(pts[i][1] - pts[i + 1][1]) < 40: cv2.line(cr, pts[i], pts[i + 1], 1, 1 + int(R.random() < .3), cv2.LINE_AA)
    col *= (1 - .55 * cr[..., None]); hgt -= cr * .8
    puddle = cv2.GaussianBlur(np.clip((fbm(N, 4, 3, seed=3) - .55) * 5, 0, 1), (0, 0), 4)
    rough = np.clip(.88 - agg * .1 + cr * .1 - puddle * .2, 0, 1)
    save('asphalt_c.jpg', np.clip(col, 0, 1)); save('asphalt_n.jpg', normal(cv2.GaussianBlur(hgt, (3, 3), .7), 3.0)); save('asphalt_orm.jpg', orm(puddle, rough, np.zeros_like(rough)))

# ---------------------------------------------------------------- SIDEWALK (4x4 slabs)
def sidewalk(N=512):
    s = N // 4; hgt = np.zeros((N, N), np.float32); col = np.zeros((N, N, 3), np.float32)
    base = fbm(N, 6, 8); n2 = fbm(N, 3, 64)
    for i in range(4):
        for j in range(4):
            t = hexc('#b3aea5') * (.9 + R.random() * .16)
            col[j * s:(j + 1) * s, i * s:(i + 1) * s] = t
            hgt[j * s:(j + 1) * s, i * s:(i + 1) * s] = 1
    g = np.ones((N, N), np.float32)
    for k in range(5):
        cv2.line(g, (k * s, 0), (k * s, N), 0, 3); cv2.line(g, (0, k * s), (N, k * s), 0, 3)
    g = np.roll(np.roll(g, 0, 0), 0, 1); g = cv2.GaussianBlur(g, (0, 0), 1.2)
    col *= (.82 + base[..., None] * .26) * (.94 + n2[..., None] * .1)
    col = col * (.55 + .45 * g[..., None])
    # stains / gum
    for _ in range(14):
        m = np.zeros((N, N), np.float32); cv2.circle(m, (int(R.integers(0, N)), int(R.integers(0, N))), int(R.integers(2, 6)), 1, -1, cv2.LINE_AA); m = cv2.GaussianBlur(m, (0, 0), 1.5); col *= (1 - .16 * m[..., None])
    hgt = hgt * g + n2 * .15
    ao = .55 + .45 * g
    save('sidewalk_c.jpg', np.clip(col, 0, 1)); save('sidewalk_n.jpg', normal(hgt, 3)); save('sidewalk_orm.jpg', orm(ao, .85 - n2 * .1, np.zeros_like(ao)))

# ---------------------------------------------------------------- GRASS
def grass(N=512):
    col = np.zeros((N, N, 3), np.float32) + hexc('#4d8a32'); hgt = fbm(N, 5, 8) * .3
    base = fbm(N, 6, 4); col *= (.75 + base[..., None] * .4)
    img = (col * 255).astype(np.uint8).copy(); H = (hgt * 255).astype(np.uint8).copy()
    greens = ['#3f7a28', '#5a9a3a', '#6fae48', '#82bf56', '#355f22', '#93c766', '#6b8f2e']
    for _ in range(26000):
        x, y = int(R.integers(0, N)), int(R.integers(0, N)); l = int(R.integers(4, 11)); a = -1.57 + R.normal() * .35
        c = (hexc(R.choice(greens)) * 255 * (.85 + R.random() * .3)).clip(0, 255).astype(int).tolist()
        x2, y2 = int(x + np.cos(a) * l), int(y + np.sin(a) * l)
        cv2.line(img, (x, y), (x2, y2), c, 1, cv2.LINE_AA); cv2.line(H, (x, y), (x2, y2), int(120 + R.random() * 135), 1)
    for _ in range(18):  # dirt spots
        m = np.zeros((N, N), np.float32); cv2.circle(m, (int(R.integers(0, N)), int(R.integers(0, N))), int(R.integers(6, 22)), 1, -1); m = cv2.GaussianBlur(m, (0, 0), 5)
        img = (img * (1 - m[..., None] * .5) + m[..., None] * np.array([110, 90, 60]) * .5).astype(np.uint8)
    save('grass_c.jpg', img.astype(np.float32) / 255); save('grass_n.jpg', normal(H.astype(np.float32) / 255, 2.5))

# ---------------------------------------------------------------- ROOF (gravel)
def roof(N=512):
    base = fbm(N, 6, 4); g = speckle(N, .25) * R.random((N, N)).astype(np.float32); g = cv2.GaussianBlur(g, (3, 3), .8)
    col = np.ones((N, N, 3), np.float32) * hexc('#6b6f75') * (.8 + base[..., None] * .3) * (.85 + g[..., None] * .35)
    for _ in range(8):
        m = np.zeros((N, N), np.float32); cv2.ellipse(m, (int(R.integers(0, N)), int(R.integers(0, N))), (int(R.integers(20, 80)), int(R.integers(15, 50))), float(R.random() * 180), 0, 360, 1, -1); m = cv2.GaussianBlur(m, (0, 0), 14)
        col *= (1 - .25 * m[..., None])
    seams = np.ones((N, N), np.float32)
    for k in range(0, N, N // 4): cv2.line(seams, (k, 0), (k, N), .75, 2)
    col *= seams[..., None]
    save('roof_c.jpg', np.clip(col, 0, 1)); save('roof_n.jpg', normal(g * .7 + base * .3, 4))

# ---------------------------------------------------------------- CONCRETE
def concrete(N=512):
    base = fbm(N, 7, 4); fine = fbm(N, 3, 128)
    col = np.ones((N, N, 3), np.float32) * hexc('#a3a29e') * (.8 + base[..., None] * .3) * (.92 + fine[..., None] * .12)
    pores = speckle(N, .02); col *= (1 - pores[..., None] * .3)
    for k in (N // 3, 2 * N // 3): cv2.line(col, (0, k), (N, k), (.55, .55, .55), 2)
    # streaks
    st = cv2.resize(R.random((1, 64)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * fbm(N, 3, 2)
    col *= (1 - .18 * st[..., None])
    save('concrete_c.jpg', np.clip(col, 0, 1)); save('concrete_n.jpg', normal(fine * .5 + base * .3 - pores * .5, 3))

# ---------------------------------------------------------------- FACADES
PALETTES = [
    ('#d8cbb3', '#7fb2d9', '#f5f0e6', 'brick'), ('#b5543c', '#8fc3e8', '#e8d9c4', 'brick'), ('#9aa7b1', '#a9d6f5', '#e3e9ee', 'panel'),
    ('#e8d27a', '#76a7cf', '#fff6d8', 'plaster'), ('#6d7f8f', '#9fd0ff', '#c9d3db', 'panel'), ('#c98d74', '#88bde2', '#f3e2d6', 'plaster'),
    ('#3d4a57', '#5fb7e8', '#2b3640', 'glass'), ('#f0f0f0', '#7cb7e6', '#9aa7b3', 'plaster'), ('#7e8f6a', '#93c6e6', '#e8ecd8', 'panel'),
]
WARM = ['#ffd27a', '#ffe7a8', '#ffcf86', '#bfe4ff', '#fff3d1', '#ffb35c', '#9fd0ff']

def facade_layout(style, N, seed):
    """returns dict of masks shared by all palettes of this style"""
    rng = np.random.default_rng(seed); cw = N // 4; ch = N // 4
    L = {k: np.zeros((N, N), np.float32) for k in ('glass', 'frame', 'sill', 'band', 'ac', 'balc', 'rail', 'panelseam', 'curtain')}
    L['cur_col'] = np.zeros((N, N, 3), np.float32); L['lit'] = np.zeros((N, N, 3), np.float32)
    for r in range(4):
        for c in range(4):
            x0, y0 = c * cw, r * ch
            if style == 'glass':
                cv2.rectangle(L['glass'], (x0 + 4, y0 + 4), (x0 + cw - 5, y0 + int(ch * .78)), 1, -1)
                cv2.rectangle(L['band'], (x0, y0 + int(ch * .8)), (x0 + cw, y0 + ch), 1, -1)
                cv2.line(L['frame'], (x0 + cw // 2, y0), (x0 + cw // 2, y0 + int(ch * .8)), 1, 3)
                if rng.random() < .5: L['lit'][y0 + 4:y0 + int(ch * .78), x0 + 4:x0 + cw - 5] = hexc('#dfefff') * (.7 + rng.random() * .3)
                continue
            wx, wy, ww, wh = x0 + int(cw * .22), y0 + int(ch * .18), int(cw * .56), int(ch * .58)
            if style == 'panel': wx, ww = x0 + int(cw * .18), int(cw * .64)
            cv2.rectangle(L['frame'], (wx - 6, wy - 6), (wx + ww + 6, wy + wh + 6), 1, -1)
            cv2.rectangle(L['glass'], (wx, wy), (wx + ww, wy + wh), 1, -1)
            cv2.line(L['frame'], (wx + ww // 2, wy), (wx + ww // 2, wy + wh), 1, 4); cv2.line(L['frame'], (wx, wy + int(wh * .34)), (wx + ww, wy + int(wh * .34)), 1, 3)
            cv2.rectangle(L['sill'], (wx - 12, wy + wh + 6), (wx + ww + 12, wy + wh + 14), 1, -1)
            if style == 'plaster': cv2.rectangle(L['sill'], (wx - 14, wy - 22), (wx + ww + 14, wy - 10), 1, -1)
            if rng.random() < .5:
                cc = hexc(rng.choice(['#e57373', '#fff3e0', '#90caf9', '#a5d6a7', '#ffe082', '#ce93d8', '#f5f5f5']))
                w1 = int(ww * rng.uniform(.15, .4)); L['curtain'][wy:wy + wh, wx:wx + w1] = 1; L['cur_col'][wy:wy + wh, wx:wx + w1] = cc
                w2 = int(ww * rng.uniform(.15, .35)); L['curtain'][wy:wy + wh, wx + ww - w2:wx + ww] = 1; L['cur_col'][wy:wy + wh, wx + ww - w2:wx + ww] = cc
            if rng.random() < (.32 if style == 'panel' else .2):
                bx0, bx1, by = wx - 18, wx + ww + 18, wy + int(wh * .55)
                cv2.rectangle(L['balc'], (bx0, by), (bx1, wy + wh + 16), 1, -1)
                for xx in range(bx0, bx1, 9): cv2.line(L['rail'], (xx, by), (xx, wy + wh + 16), 1, 2)
                cv2.line(L['rail'], (bx0, by), (bx1, by), 1, 4)
            elif rng.random() < .25:
                ax = x0 + int(cw * .8); cv2.rectangle(L['ac'], (ax, y0 + int(ch * .55)), (ax + int(cw * .15), y0 + int(ch * .72)), 1, -1)
            if rng.random() < .42:
                lc = hexc(rng.choice(WARM)) * (.75 + rng.random() * .25)
                grad = np.linspace(1.1, .6, wh + 1)[:, None, None]
                L['lit'][wy:wy + wh + 1, wx:wx + ww + 1] = lc * grad
        if style != 'glass': cv2.rectangle(L['band'], (0, r * ch + ch - 10), (N, r * ch + ch), 1, -1)
    if style == 'panel':
        for k in range(0, N + 1, N // 4): cv2.line(L['panelseam'], (k, 0), (k, N), 1, 3); cv2.line(L['panelseam'], (0, k), (N, k), 1, 3)
    for k in L:
        if k not in ('cur_col', 'lit'): L[k] = np.roll(L[k], 0)
    return L

def facade(idx, N=1024):
    wall, glassc, framec, style = PALETTES[idx]
    L = facade_layout(style, N, {'brick': 11, 'panel': 22, 'plaster': 33, 'glass': 44}[style] + idx)
    base = fbm(N, 6, 4, seed=idx); fine = fbm(N, 3, 96, seed=idx + 50)
    col = np.ones((N, N, 3), np.float32) * hexc(wall)
    hgt = np.zeros((N, N), np.float32) + .5
    if style == 'brick':
        bh, bw = N // 64, N // 32
        bricks = np.zeros((N, N), np.float32); tint = np.zeros((N, N), np.float32)
        for y in range(0, N, bh):
            off = (y // bh % 2) * bw // 2
            for x in range(-bw, N, bw):
                cv2.rectangle(bricks, (x + off + 1, y + 1), (x + off + bw - 1, y + bh - 1), 1, -1)
                cv2.rectangle(tint, (x + off, y), (x + off + bw, y + bh), float(R.random()), -1)
        col = col * (.82 + tint[..., None] * .3)
        mortar = 1 - bricks; col = col * (1 - mortar[..., None]) + hexc('#cfc8bd')[None, None] * mortar[..., None]
        hgt = bricks * .6 + fine * .2
    elif style == 'panel':
        col *= (.9 + base[..., None] * .15); col *= (1 - .45 * L['panelseam'][..., None]); hgt = .5 - L['panelseam'] * .5 + fine * .15
        agg = speckle(N, .05) * .5; col *= (1 - agg[..., None] * .2)
    elif style == 'plaster':
        col *= (.88 + base[..., None] * .18) * (.95 + fine[..., None] * .08); hgt = fine * .25 + base * .1
    else:
        col = col * (.9 + base[..., None] * .1)
    # weathering streaks below windows
    streak = cv2.filter2D(L['sill'], -1, np.ones((60, 1), np.float32) / 60, anchor=(0, 0))
    streak = np.roll(streak, 30, 0) * fbm(N, 3, 16, seed=idx + 9)
    col *= (1 - .25 * np.clip(streak, 0, 1)[..., None])
    def put(mask, c, h=None):
        nonlocal col, hgt
        col = col * (1 - mask[..., None]) + c * mask[..., None]
        if h is not None: hgt = hgt * (1 - mask) + h * mask
    put(L['band'], hexc(framec) * .92 if style != 'glass' else hexc('#20262c'), .75)
    put(L['frame'], hexc(framec), .7)
    gy = np.linspace(0, 1, N, dtype=np.float32)[:, None]
    gl = (hexc(glassc) * .55)[None, None] * (1 - (np.mod(gy * 4, 1))[..., None] * .55) + .02
    put(L['glass'], gl, .25)
    put(L['curtain'] * L['glass'], L['cur_col'] * .75, .27)
    put(L['sill'], hexc('#d9d4cb'), .85)
    put(L['balc'], hexc(wall) * .7, .9); put(L['rail'], hexc('#3a3f44'), .95)
    put(L['ac'], hexc('#d7dde0'), 1.0)
    col *= (.96 + fine[..., None] * .06)
    hb = cv2.GaussianBlur(hgt, (3, 3), .8)
    ao = np.clip(1 - np.clip(cv2.GaussianBlur(hb, (0, 0), 6) - hb, 0, 1) * 3, .45, 1) * (1 - L['glass'] * .15)
    col *= ao[..., None] * .4 + .6
    rough = np.clip(.88 - L['glass'] * .82 - L['frame'] * .35 - L['rail'] * .3 + L['curtain'] * L['glass'] * .5, .04, 1)
    metal = L['glass'] * (.9 if style == 'glass' else .55) * (1 - L['curtain'] * .8)
    save(f'facade{idx}_c.jpg', np.clip(col, 0, 1), 84)
    key = style if style != 'brick' else f'brick{idx}'
    return L, hb, ao, rough, metal, style

def facades():
    done = set()
    for i in range(len(PALETTES)):
        L, hb, ao, rough, metal, style = facade(i)
        save(f'facade{i}_n.jpg', normal(hb, 5), 82); save(f'facade{i}_orm.jpg', orm(ao, rough, metal), 82)
        lit = np.clip(L['lit'] * L['glass'][..., None] * (1 - L['curtain'][..., None] * .4), 0, 1)
        save(f'facade{i}_e.jpg', cv2.resize(lit, (512, 512), interpolation=cv2.INTER_AREA), 80)

# ---------------------------------------------------------------- SHOPFRONT (16m x 3.5m)
def shopfront(W=1024, H=256):
    col = np.ones((H, W, 3), np.float32) * hexc('#4e4640'); hgt = np.zeros((H, W), np.float32) + .5
    em = np.zeros((H, W, 3), np.float32); rough = np.ones((H, W), np.float32) * .8; metal = np.zeros((H, W), np.float32)
    cols = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#f9a825']
    for i in range(4):
        x = i * W // 4; c = hexc(cols[i * 2 % len(cols)])
        col[int(H * .02):int(H * .2), x + 4:x + W // 4 - 4] = c; hgt[int(H * .02):int(H * .2), x + 4:x + W // 4 - 4] = .8
        for k in range(5): cv2.rectangle(col, (x + 18 + k * 36, int(H * .07)), (x + 40 + k * 36, int(H * .15)), (1, 1, 1), -1); cv2.rectangle(em, (x + 18 + k * 36, int(H * .07)), (x + 40 + k * 36, int(H * .15)), (1, 1, .9), -1)
        aw0, aw1 = int(H * .2), int(H * .33)
        for s in range(10):
            sx0 = x + 4 + s * (W // 40); cc = c if s % 2 else hexc('#fafafa')
            pts = np.array([[sx0, aw0], [sx0 + W // 40, aw0], [sx0 + W // 40, aw1], [sx0, aw1]])
            cv2.fillPoly(col, [pts], cc.tolist()); cv2.fillPoly(hgt, [pts], .9)
        gx0, gx1, gy0, gy1 = x + 10, x + int(W / 4 * .68), int(H * .38), int(H * .96)
        gr = np.linspace(.55, .1, gy1 - gy0)[:, None, None] * hexc('#8fbad6')
        col[gy0:gy1, gx0:gx1] = gr; hgt[gy0:gy1, gx0:gx1] = .3; rough[gy0:gy1, gx0:gx1] = .05; metal[gy0:gy1, gx0:gx1] = .6
        em[gy0:gy1, gx0:gx1] = hexc(R.choice(['#fff1c4', '#d7f0ff', '#ffe0a0'])) * np.linspace(1, .55, gy1 - gy0)[:, None, None]
        # shelves silhouettes in window
        for k in range(3):
            yy = gy0 + 20 + k * 40; col[yy:yy + 4, gx0:gx1] *= .4; em[yy:yy + 4, gx0:gx1] *= .3
        cv2.rectangle(col, (gx0, gy0), (gx1, gy1), (.15, .15, .15), 4)
        dx0 = x + int(W / 4 * .72); col[int(H * .42):H, dx0:dx0 + int(W / 4 * .22)] = hexc('#3e2723'); hgt[int(H * .42):H, dx0:dx0 + int(W / 4 * .22)] = .35
    fine = fbm(W, 3, 64, aspect=H / W); col *= (.92 + fine[..., None] * .12)
    save('shop_c.jpg', np.clip(col, 0, 1)); save('shop_n.jpg', normal(cv2.GaussianBlur(hgt, (3, 3), .8), 4)); save('shop_orm.jpg', orm(np.ones_like(rough), rough, metal)); save('shop_e.jpg', np.clip(em, 0, 1))

# ---------------------------------------------------------------- INTERIOR FLOORS
def wood(N=512):
    col = np.zeros((N, N, 3), np.float32); hgt = np.zeros((N, N), np.float32)
    pw = N // 8
    for i in range(8):
        off = int(R.random() * N)
        grain = cv2.resize(R.random((N // 4, 3)).astype(np.float32), (pw, N), interpolation=cv2.INTER_CUBIC)
        grain = np.roll(grain, off, 0)
        c = hexc(R.choice(['#9c6b43', '#a87a50', '#8d5f3a', '#b38458'])) * (.85 + grain[..., None] * .3)
        col[:, i * pw:(i + 1) * pw] = c; hgt[:, i * pw:(i + 1) * pw] = .5 + grain * .2
        col[:, i * pw:i * pw + 2] *= .5; hgt[:, i * pw:i * pw + 2] = .2
        y = int(R.random() * N); col[y:y + 2, i * pw:(i + 1) * pw] *= .5
    save('wood_c.jpg', np.clip(col, 0, 1)); save('wood_n.jpg', normal(hgt, 3))

def tiles(N=512):
    col = np.zeros((N, N, 3), np.float32); s = N // 4; hgt = np.zeros((N, N), np.float32)
    for i in range(4):
        for j in range(4):
            c = hexc('#e8e4dc' if (i + j) % 2 else '#cfc9be') * (.95 + R.random() * .08)
            col[j * s:(j + 1) * s, i * s:(i + 1) * s] = c; hgt[j * s + 2:(j + 1) * s - 2, i * s + 2:(i + 1) * s - 2] = 1
    m = fbm(N, 5, 8); col *= (.94 + m[..., None] * .08)
    save('tiles_c.jpg', np.clip(col, 0, 1)); save('tiles_n.jpg', normal(cv2.GaussianBlur(hgt, (3, 3), .8), 3))

# ---------------------------------------------------------------- LEAVES (alpha)
def leaves(N=256):
    img = np.zeros((N, N, 4), np.float32)
    for _ in range(420):
        x, y = R.normal(N / 2, N / 5), R.normal(N / 2, N / 5)
        if not (12 < x < N - 12 and 12 < y < N - 12): continue
        a = R.random() * 180; c = hexc(R.choice(['#2f6b28', '#3f8a33', '#4f9c3c', '#62ad47', '#356f2a']))
        sh = .7 + (1 - y / N) * .5
        cv2.ellipse(img, (int(x), int(y)), (int(R.integers(5, 10)), int(R.integers(3, 5))), a, 0, 360, (*(c * sh).tolist(), 1), -1, cv2.LINE_AA)
    save('leaves.png', img)

if __name__ == '__main__':
    which = sys.argv[1:] or ['asphalt', 'sidewalk', 'grass', 'roof', 'concrete', 'facades', 'shopfront', 'wood', 'tiles', 'leaves']
    for w in which: globals()[w]()

# convert everything to WebP for faster loading:  python3 -c "..." (see repo history)
