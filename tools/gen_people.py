#!/usr/bin/env python3
"""Clothing pattern atlas (4x4 tiles, grayscale detail multiplied by part colour)
and face atlas (4x2) for instanced NPCs. Output: tex/cloth.webp, tex/faces.webp"""
import os, random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'tex')
T = 128
rng = np.random.default_rng(7); random.seed(7)

def noise(n=T, s=4, amp=1.0):
    a = rng.random((n // s + 2, n // s + 2))
    im = Image.fromarray((a * 255).astype('uint8')).resize((n, n), Image.BICUBIC)
    return (np.asarray(im, dtype=np.float32) / 255 - .5) * amp

def tile(base=.86):
    return np.full((T, T), base, np.float32)

def to_img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'))

yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)
tiles = []
# 0 cotton
a = tile() + noise(s=2, amp=.08) + noise(s=16, amp=.06); tiles.append(a)
# 1 knit sweater: cable columns + rows
a = tile(.82) + .07 * np.sin(xx / 128 * 2 * math.pi * 8) * np.cos(yy / 128 * 2 * math.pi * 16) + .05 * np.abs(np.sin(xx / 128 * math.pi * 4)) + noise(s=2, amp=.05)
a[:10] -= .12; a[-10:] -= .12; tiles.append(a)
# 2 denim: twill diagonals + seams
a = tile(.8) + .07 * np.sin((xx + yy) * 1.4) + noise(s=1, amp=.1) + noise(s=24, amp=.08)
a[:, 60:63] += .14; a[:, 58] -= .1; tiles.append(a)
# 3 puffer quilting
band = (yy % 32) / 32; a = .62 + .38 * np.sin(band * math.pi) ** .6 + noise(s=8, amp=.04); a[(yy % 32) < 2] = .45; tiles.append(a)
# 4 plaid
a = tile(.78) + .14 * ((xx % 32) < 10) + .14 * ((yy % 32) < 10) - .1 * (((xx + 6) % 32) < 2) - .1 * (((yy + 6) % 32) < 2) + noise(s=2, amp=.05); tiles.append(a)
# 5 stripes
a = np.where((yy % 24) < 11, .95, .55).astype(np.float32) + noise(s=2, amp=.04); tiles.append(a)
# 6 tracksuit: three side stripes
a = tile(.8) + noise(s=2, amp=.05)
for k in (8, 18, 28): a[:, k:k + 5] = 1.4; a[:, T - k - 5:T - k] = 1.4
tiles.append(a)
# 7 jacket: zipper, pockets, collar
a = tile(.8) + noise(s=2, amp=.05) + noise(s=20, amp=.05)
a[:, 62:66] = .45; a[:, 63] = 1.2
for x0 in (16, 82): a[74:78, x0:x0 + 30] = .5; a[78:100, x0:x0 + 30] -= .06
a[:12] -= .15; tiles.append(a)
# 8 hoodie: kangaroo pocket + round print
a = tile(.84) + noise(s=2, amp=.05)
m = ((xx - 64) ** 2 + (yy - 46) ** 2) < 20 ** 2; a[m] = 1.35; a[((xx - 64) ** 2 + (yy - 46) ** 2) < 11 ** 2] = .5
a[82:116, 30:98] -= .1; a[82:84, 30:98] = .55; a[:, 56:58] -= .0; tiles.append(a)
# 9 leather
a = tile(.55) + noise(s=3, amp=.25) * .5 + .25 * np.exp(-((xx - 40) ** 2 + (yy - 40) ** 2) / 900); tiles.append(a)
# 10 fur
a = tile(.75) + noise(s=1, amp=.35) + noise(s=6, amp=.15); tiles.append(a)
# 11 hair strands
a = tile(.75) + .14 * np.sin(xx * .9 + noise(s=16, amp=6)) + noise(s=1, amp=.12); tiles.append(a)
# 12 shoe: white sole + laces
a = tile(.8) + noise(s=2, amp=.05); a[100:] = 1.6; a[96:100] = .5
for y0 in range(20, 70, 12): a[y0:y0 + 3, 40:88] = 1.4
tiles.append(a)
# 13 skin: very subtle
a = tile(.97) + noise(s=4, amp=.03); tiles.append(a)
# 14 police uniform: pockets, badge, buttons, belt
a = tile(.82) + noise(s=2, amp=.04)
for x0 in (18, 80): a[30:52, x0:x0 + 30] -= .1; a[30:34, x0:x0 + 30] = .5
a[34:46, 86:100] = 2.2; a[:, 63:65] = .55
for y0 in (40, 62, 84, 106): a[y0:y0 + 4, 61:67] = 1.8
a[116:] = .3; tiles.append(a)
# 15 camo
a = tile(.75)
for v in (.45, 1.15, .7):
    b = noise(s=12, amp=1.0); a[b > .18] = v
a += noise(s=2, amp=.04); tiles.append(a)

atlas = np.zeros((T * 4, T * 4), np.float32)
for i, t in enumerate(tiles):
    r, c = divmod(i, 4); atlas[r * T:(r + 1) * T, c * T:(c + 1) * T] = t
# store /2 so values up to 2 (bright prints) survive; shader multiplies by 2
img = Image.fromarray((np.clip(atlas / 2, 0, 1) * 255).astype('uint8')).convert('RGB')
img.save(os.path.join(OUT, 'cloth.webp'), 'WEBP', quality=88)

# ---------- faces: white-ish base (tinted by skin colour), features darker ----------
F = 128
faces = Image.new('RGB', (F * 4, F * 3), (255, 255, 255))
def face(ix, kind):
    x0, y0 = (ix % 4) * F, (ix // 4) * F
    im = Image.new('RGBA', (F * 2, F * 2), (255, 255, 255, 255)); d = ImageDraw.Draw(im); s = 2
    # side shading
    for k in range(F * 2):
        sh = int(255 - 22 * max(0, abs(k / (F * 2) - .5) * 2 - .5) * 2); d.line([(k, 0), (k, F * 2)], fill=(sh, sh, sh, 255))
    # v10.4: soft modelling — eye sockets, nose bridge, under-nose and jaw shadows (less of a cartoon sticker)
    sh = Image.new('L', (F * 2, F * 2), 0); sd = ImageDraw.Draw(sh)
    for cx in (76, 180): sd.ellipse([cx - 36, 80, cx + 36, 128], fill=70)
    sd.polygon([(112, 166), (144, 166), (150, 182), (106, 182)], fill=60); sd.rectangle([0, 214, F * 2, F * 2], fill=50)
    sh = sh.filter(ImageFilter.GaussianBlur(10)); im.paste((205, 170, 160, 255), (0, 0), sh)
    d = ImageDraw.Draw(im)
    d.line([(128, 100), (128, 150)], fill=(255, 245, 240, 255), width=6)  # nose bridge highlight
    # cheeks
    blush = (242, 200, 192, 255) if kind in ('f', 'f2', 'happy') else (246, 222, 212, 255)
    for cx in (60, 196): d.ellipse([cx - 24, 146, cx + 24, 170], fill=blush)
    eye_y = 104
    lid = kind in ('old',)
    for cx in (76, 180):
        d.ellipse([cx - 22, eye_y - 11, cx + 22, eye_y + 11], fill=(246, 244, 240, 255)); d.arc([cx - 24, eye_y - 14, cx + 24, eye_y + 10], 200, 340, fill=(60, 40, 35, 255), width=4)
        iris = (70, 45, 30) if kind not in ('f2', 'glass') else (60, 90, 120)
        d.ellipse([cx - 10, eye_y - 10, cx + 10, eye_y + 10], fill=iris + (255,)); d.ellipse([cx - 4, eye_y - 4, cx + 4, eye_y + 4], fill=(15, 15, 15, 255))
        d.ellipse([cx + 2, eye_y - 7, cx + 6, eye_y - 3], fill=(255, 255, 255, 255))
        if kind in ('f', 'f2'):
            d.arc([cx - 28, eye_y - 18, cx + 28, eye_y + 14], 190, 350, fill=(20, 15, 15, 255), width=5)
            for k in range(4): d.line([(cx - 24 + k * 14, eye_y - 14), (cx - 28 + k * 14, eye_y - 24)], fill=(20, 15, 15, 255), width=3)
        if lid: d.arc([cx - 28, eye_y - 22, cx + 28, eye_y + 10], 200, 340, fill=(150, 110, 90, 255), width=4)
        if kind == 'f2': d.ellipse([cx - 28, eye_y - 26, cx + 28, eye_y - 6], fill=(170, 120, 170, 255)); d.ellipse([cx - 26, eye_y - 15, cx + 26, eye_y + 15], outline=(20, 15, 15, 255), width=4)
    # brows
    bc = (70, 45, 30, 255) if kind != 'old' else (170, 170, 170, 255)
    bw = 6 if kind in ('f', 'f2') else 11
    tilt = 14 if kind == 'angry' else -4 if kind == 'happy' else 0
    d.line([(50, 72 - tilt), (102, 72 + tilt)], fill=bc, width=bw); d.line([(154, 72 + tilt), (206, 72 - tilt)], fill=bc, width=bw)
    # nose
    d.polygon([(128, 112), (114, 164), (142, 164)], fill=(215, 170, 150, 255)); d.line([(112, 166), (144, 166)], fill=(170, 110, 95, 255), width=4)
    # mouth
    if kind in ('f', 'f2'):
        d.chord([96, 186, 160, 214], 0, 180, fill=(200, 60, 80, 255)); d.chord([96, 180, 160, 204], 180, 360, fill=(190, 55, 75, 255))
    elif kind == 'happy':
        d.chord([88, 172, 168, 220], 0, 180, fill=(120, 40, 40, 255)); d.rectangle([98, 196, 158, 202], fill=(250, 250, 250, 255))
    elif kind == 'angry':
        d.arc([96, 194, 160, 226], 200, 340, fill=(120, 50, 45, 255), width=6)
    else:
        d.chord([94, 188, 162, 206], 0, 180, fill=(165, 80, 70, 255))
    if kind == 'stub':
        a = np.asarray(im).copy(); m = np.zeros(a.shape[:2], bool)
        yy2, xx2 = np.mgrid[0:F * 2, 0:F * 2]
        m |= ((yy2 > 168) & (np.abs(xx2 - 128) < 80 - (yy2 - 168) * .3)) & (rng.random(m.shape) < .16)
        a[m] = (a[m] * .55).astype('uint8'); im = Image.fromarray(a)
        d = ImageDraw.Draw(im)
    if kind == 'mell':
        for cx, sg in ((76, 1), (180, -1)): d.polygon([(cx - 30, 74 + sg * 2), (cx + 30, 68 - sg * 4), (cx + 30, 80 - sg * 4), (cx - 30, 84 + sg * 2)], fill=(28, 20, 16, 255))
        a = np.asarray(im).copy(); yy2, xx2 = np.mgrid[0:F * 2, 0:F * 2]
        r = np.hypot((xx2 - 128) / 104, (yy2 - 150) / 112)
        beard = (yy2 > 176 - np.clip(np.abs(xx2 - 128) - 72, 0, 30)) & (r < 1)
        beard &= ~((((xx2 - 128) / 30) ** 2 + ((yy2 - 197) / 9) ** 2) < 1)  # lips stay clear
        beard |= ((yy2 > 172) & (yy2 < 184) & (np.abs(xx2 - 128) < 46))  # moustache
        dens = .74 * (.7 + .3 * rng.random(a.shape[:2]))
        a[..., :3] = (a[..., :3] * (1 - beard[..., None] * dens[..., None]) + np.array([30, 22, 18]) * beard[..., None] * dens[..., None]).astype('uint8')
        im = Image.fromarray(a); d = ImageDraw.Draw(im)
        d.line([(102, 198), (128, 200), (158, 192)], fill=(120, 55, 50, 255), width=5)  # smirk
    if kind == 'old':
        for k in range(3): d.arc([40, 40 + k * 8, 216, 90 + k * 8], 200, 340, fill=(200, 160, 145, 255), width=2)
        d.arc([70, 150, 110, 200], 90, 200, fill=(190, 150, 135, 255), width=3); d.arc([146, 150, 186, 200], 340, 90, fill=(190, 150, 135, 255), width=3)
    if kind == 'glass':
        for cx in (76, 180): d.rounded_rectangle([cx - 34, eye_y - 24, cx + 34, eye_y + 22], 10, outline=(25, 25, 25, 255), width=7)
        d.line([(110, eye_y - 6), (146, eye_y - 6)], fill=(25, 25, 25, 255), width=6)
    faces.paste(im.resize((F, F), Image.LANCZOS).convert('RGB'), (x0, y0))
for i, k in enumerate(['m', 'stub', 'f', 'old', 'angry', 'happy', 'f2', 'glass', 'mell', 'stub', 'm', 'happy']): face(i, k)
faces.save(os.path.join(OUT, 'faces.webp'), 'WEBP', quality=90)
print('ok')

# ---------- interior fabrics ----------
def save_gray(a, name, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).convert('RGB').save(os.path.join(OUT, name), 'WEBP', quality=q)
N = 256
rng2 = np.random.default_rng(3)
def nz(s, amp):
    a = rng2.random((N // s + 2, N // s + 2))
    im = Image.fromarray((a * 255).astype('uint8')).resize((N, N), Image.BICUBIC)
    return (np.asarray(im, dtype=np.float32) / 255 - .5) * amp
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
weave = .82 + .06 * np.sign(np.sin(X * 1.6)) * np.sign(np.sin(Y * 1.6)) + nz(1, .08) + nz(32, .08)
save_gray(weave, 'fabric.webp')
leather = .7 + nz(2, .18) + nz(6, .12) + nz(48, .1)
save_gray(leather, 'leather.webp')
quilt = .8 + .1 * np.cos((X - Y) / N * 2 * math.pi * 6) * np.cos((X + Y) / N * 2 * math.pi * 6) + nz(1, .06)
quilt[(np.abs(((X - Y) % 43) - 21) < 1) | (np.abs(((X + Y) % 43) - 21) < 1)] = .6
save_gray(quilt, 'quilt.webp')
print('fabrics ok')
