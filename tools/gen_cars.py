#!/usr/bin/env python3
"""Car body texture atlases for Grand of Melstroy 2.
Atlas layout (UV, v up):  right side v .75-1 | left side v .5-.75 | top v .25-.5 | front u 0-.5 v 0-.25 | back u .5-1 v 0-.25
albedo RGBA: rgb = colour detail, A = paint mask (1 = tinted by car colour)
orm RGBA:    R = window mask, G = roughness, B = metalness, A = light mask (head/tail lights glow)"""
import re, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
HERE = os.path.dirname(__file__); OUT = os.path.join(HERE, '..', 'tex')
src = open(os.path.join(HERE, '..', 'src', 'p5_car.js'), encoding='utf8').read()
CARS = {}
for m in re.finditer(r"^\s+(\w+): \{ name: '([^']+)', (.*?) \},?$", src, re.M):
    t, name, rest = m.groups(); d = {'name': name}
    for k, v in re.findall(r"(\w+): ([-\d.]+|true|0x[0-9a-f]+)", rest):
        d[k] = True if v == 'true' else float(int(v, 16)) if v.startswith('0x') else float(v)
    CARS[t] = d
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
S = 1024

def top_y(T, z):
    L = T['L']; hl = L / 2; b = T['belt']; r = T['roof']
    if T.get('vanBody'):
        if z < T['cf'] - .2: return r - .05
        if z < T['cf'] + .25: return r - .05 + (b + .05 - (r - .05)) * (z - (T['cf'] - .2)) / .45
        if z < hl - .1: return b + .05 + (b - T['hood'] - b - .05) * (z - T['cf'] - .25) / max(.01, hl - .1 - T['cf'] - .25)
        return b - T['hood'] - .2
    cr, cf, rs, fs = T['cr'], T['cf'], T['rs'], T['fs']
    if z < -hl + .2: return b - .12 + .12 * (z + hl) / .2
    if z < cr: return b
    if z < cr + rs: return b + (r - b) * (z - cr) / rs
    if z < cf - fs: return r
    if z < cf: return r + (b - .02 - r) * (z - (cf - fs)) / fs
    if z < hl - .25: return b - .02 + (b - T['hood'] - (b - .02)) * (z - cf) / max(.01, hl - .25 - cf)
    return b - T['hood'] - .18 * (z - (hl - .25)) / .25

BOT = .32
SPLIT = .6
def vnorm(T, z, y):
    tp = top_y(T, z); bl = T['belt']
    if y <= bl: return (y - BOT) / (bl - BOT) * SPLIT
    return SPLIT + (y - bl) / max(.02, tp - bl) * (1 - SPLIT)
def side(img, orm, T, t, flip, y0):
    """draw one side into rows y0..y0+256"""
    d = ImageDraw.Draw(img); o = ImageDraw.Draw(orm); L = T['L']; hl = L / 2; H = 256
    U = lambda z: ((z + hl) / L if not flip else 1 - (z + hl) / L) * S
    V = lambda z, y: y0 + H - vnorm(T, z, y) * H  # split height mapping -> pixel row
    # body paint + subtle vertical shading
    d.rectangle([0, y0, S, y0 + H], fill=(235, 235, 235, 255)); o.rectangle([0, y0, S, y0 + H], fill=(0, 80, 140, 0))
    for k in range(H):
        sh = int(255 * (1 - .18 * abs(k / H - .45) ** 1.5)); d.line([(0, y0 + k), (S, y0 + k)], fill=(sh, sh, sh, 255))
    # rocker / skirt
    d.rectangle([0, y0 + H - 16, S, y0 + H], fill=(34, 34, 36, 0)); o.rectangle([0, y0 + H - 16, S, y0 + H], fill=(0, 200, 0, 0))
    # windows: scan columns, glass between belt line and local roof
    vb = T['belt']
    def glass(z0, z1, lo, hi_off, pillar=None):
        for px in range(int(min(U(z0), U(z1))), int(max(U(z0), U(z1))) + 1):
            zz = (px / S) * L - hl if not flip else (1 - px / S) * L - hl
            tp = top_y(T, zz)
            if tp - hi_off <= lo + .08: continue
            ya, yb = V(zz, tp - hi_off), V(zz, lo)
            if pillar and abs(zz - pillar) < .06: d.line([(px, ya), (px, yb)], fill=(28, 28, 30, 0)); o.line([(px, ya), (px, yb)], fill=(0, 120, 60, 0)); continue
            k = (yb - ya)
            for yy in range(int(ya), int(yb) + 1):
                f = (yy - ya) / max(1, k); c = int(18 + 40 * (1 - f) * (1 - f))
                d.point((px, yy), fill=(c, c + 8, c + 18, 0))
            o.line([(px, ya), (px, yb)], fill=(255, 12, 210, 0))
    if T.get('vanBody'):
        cf = T['cf']
        if t == 'bus':
            for i in range(int((L - 3.2) / 1.25)): glass(-hl + .5 + i * 1.25, -hl + .5 + i * 1.25 + 1.08, vb + .15, .3)
        elif t == 'uaz':
            for i in range(3): glass(-hl + .35 + i * 1.0, -hl + .35 + i * 1.0 + .8, vb + .12, .25)
        elif t == 'swat': glass(-hl + .6, cf - 1.5, vb + .3, .3)
        # cab side window right behind the windshield, door line in front of it
        glass(cf - 1.25, cf - .32, vb + .1, .28)
        d.line([(U(cf - 1.35), V(cf - 1.35, vb + .02)), (U(cf - 1.35), V(cf - 1.35, BOT + .06))], fill=(70, 70, 72, 255), width=3)
        d.line([(U(cf - .2), V(cf - .2, vb + .02)), (U(cf - .2), V(cf - .2, BOT + .06))], fill=(70, 70, 72, 255), width=3)
    else:
        cr, cf, rs, fs, r = T['cr'], T['cf'], T['rs'], T['fs'], T['roof']
        pm = (cr + rs + cf - fs) / 2 - .1
        glass(cr + .02, cf - .02, vb + .03, .05, pm)
        d.line([(U(cr + .1), V(cr + .4, vb + .02)), (U(cf - .1), V(cf - .4, vb + .02))], fill=(200, 205, 210, 0), width=3)
        for zz in (cf + .05, pm + .02, cr + .1):
            if zz < -hl + .3: continue
            d.line([(U(zz), V(zz, vb + .02)), (U(zz), y0 + H - 18)], fill=(70, 70, 72, 255), width=3)
        for zz in (pm + .35, cr + .45):
            hx = U(zz); hy = V(zz, vb - .1)
            d.rounded_rectangle([hx - 22, hy - 6, hx + 22, hy + 6], 5, fill=(190, 195, 200, 0)); o.rectangle([hx - 22, hy - 6, hx + 22, hy + 6], fill=(0, 50, 255, 0))
    d.line([(0, V(0, vb - .02)), (S, V(0, vb - .02))], fill=(150, 150, 152, 255), width=2)
    # side indicator lights
    zl = hl - .45; d.rectangle([U(zl) - 10, V(zl, vb - .05) - 4, U(zl) + 10, V(zl, vb - .05) + 4], fill=(255, 160, 20, 0)); o.rectangle([U(zl) - 10, V(zl, vb - .05) - 4, U(zl) + 10, V(zl, vb - .05) + 4], fill=(0, 40, 0, 255))
    # liveries
    fnt = lambda s: ImageFont.truetype(FONT, s)
    if t == 'police':
        y1 = y0 + H * .42; d.rectangle([0, y1, S, y1 + 44], fill=(13, 71, 161, 0)); d.rectangle([0, y1 + 46, S, y1 + 54], fill=(198, 40, 40, 0))
        o.rectangle([0, y1, S, y1 + 54], fill=(0, 90, 100, 0))
        d.text((S * .5, y1 + 22), 'ПОЛИЦИЯ', font=fnt(34), fill=(255, 255, 255, 0), anchor='mm')
        d.text((S * (.16 if not flip else .84), y1 + 22), '02', font=fnt(30), fill=(255, 255, 255, 0), anchor='mm')
    if t == 'taxi':
        y1 = y0 + H * .47
        for i in range(0, S, 24):
            for j in range(2): d.rectangle([i + (j * 12), y1 + j * 12, i + 12 + j * 12, y1 + 12 + j * 12], fill=(20, 20, 20, 0))
        o.rectangle([0, y1, S, y1 + 24], fill=(0, 120, 80, 0))
        d.text((S * .52, y1 + 50), 'ТАКСИ  «КРИВОЙ ЗАВОД»', font=fnt(24), fill=(25, 25, 25, 0), anchor='mm')
    if t == 'swat':
        d.text((S * .45, y0 + H * .55), 'СПЕЦНАЗ', font=fnt(54), fill=(255, 255, 255, 0), anchor='mm')
    if t == 'gt':
        for k, c in enumerate([(20, 20, 20, 0), (255, 255, 255, 0)]): d.rectangle([0, y0 + H * .58 + k * 16, S, y0 + H * .58 + k * 16 + 10], fill=c)
        d.text((S * .5, y0 + H * .72), 'MELSTROY', font=fnt(40), fill=(20, 20, 20, 0), anchor='mm')
    if t == 'plow':
        for i in range(0, S, 60): d.polygon([(i, y0 + H - 70), (i + 30, y0 + H - 70), (i + 60, y0 + H - 40), (i + 30, y0 + H - 40)], fill=(25, 25, 25, 0))
        d.text((S * .4, y0 + H * .55), 'ГОРСНЕГ', font=fnt(46), fill=(40, 40, 40, 0), anchor='mm')
    if t == 'ambulance':
        d.rectangle([0, y0 + H * .5, S, y0 + H * .58], fill=(211, 47, 47, 0))
        d.text((S * .42, y0 + H * .72), 'СКОРАЯ  03', font=fnt(40), fill=(211, 47, 47, 0), anchor='mm')
        cx = S * .82; cy = y0 + H * .72; d.rectangle([cx - 22, cy - 7, cx + 22, cy + 7], fill=(211, 47, 47, 0)); d.rectangle([cx - 7, cy - 22, cx + 7, cy + 22], fill=(211, 47, 47, 0))
    if t == 'kamaz':
        for k in range(3): d.rectangle([0, y0 + H * .66 + k * 10, S, y0 + H * .66 + k * 10 + 4], fill=(30, 30, 30, 0))
        d.text((S * .45, y0 + H * .4), 'КРИВОЗАВОДСК-ТРАНС', font=fnt(30), fill=(40, 40, 40, 0), anchor='mm')
    if t == 'bus':
        d.rectangle([0, y0 + H * .62, S, y0 + H * .7], fill=(200, 30, 40, 0)); d.text((S * .5, y0 + H * .84), 'МАРШРУТ 7 · КРИВОЗАВОДСК', font=fnt(26), fill=(255, 255, 255, 0), anchor='mm')

def arches(d, o, T, flip, y0):
    L = T['L']; hl = L / 2; H = 256
    U = lambda z: ((z + hl) / L if not flip else 1 - (z + hl) / L) * S
    for zw in (-T['wb'] / 2, T['wb'] / 2):
        wr = T.get('wr', .37); ar = wr + .09; cx = U(zw); bl = T['belt'] - BOT; rx = ar / L * S; ry = ar / bl * H * SPLIT; cy = y0 + H - (wr - BOT) / bl * H * SPLIT
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(16, 16, 18, 0)); o.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(0, 230, 0, 0))
        e = 4
        d.arc([cx - rx - e, cy - ry - e, cx + rx + e, cy + ry + e], 180, 360, fill=(40, 40, 42, 255), width=e)

def end_face(img, orm, T, t, x0, front):
    d = ImageDraw.Draw(img); o = ImageDraw.Draw(orm); W2 = S // 2; y0 = 768; H = 256
    d.rectangle([x0, y0, x0 + W2, y0 + H], fill=(230, 230, 230, 255)); o.rectangle([x0, y0, x0 + W2, y0 + H], fill=(0, 80, 140, 0))
    # lower bumper area
    d.rectangle([x0, y0 + H - 60, x0 + W2, y0 + H], fill=(36, 36, 38, 0)); o.rectangle([x0, y0 + H - 60, x0 + W2, y0 + H], fill=(0, 190, 0, 0))
    fnt = ImageFont.truetype(FONT, 26)
    plate = random.choice('АВЕКМНОРСТУХ') + str(random.randint(100, 999)) + random.choice('АВЕКМНОРСТУХ') + random.choice('АВЕКМНОРСТУХ')
    if t in ('gt', 'gelik'): plate = 'А777МР'
    px = x0 + W2 // 2; py = y0 + H - 36
    d.rectangle([px - 80, py - 18, px + 80, py + 18], fill=(245, 245, 245, 0), outline=(20, 20, 20, 0), width=3); d.text((px - 8, py), plate, font=fnt, fill=(20, 20, 20, 0), anchor='mm')
    d.rectangle([px + 46, py - 15, px + 76, py + 15], fill=(240, 240, 240, 0)); d.text((px + 61, py - 4), '77', font=ImageFont.truetype(FONT, 14), fill=(20, 20, 20, 0), anchor='mm'); d.text((px + 61, py + 9), 'RUS', font=ImageFont.truetype(FONT, 9), fill=(20, 20, 20, 0), anchor='mm')
    o.rectangle([px - 80, py - 18, px + 80, py + 18], fill=(0, 120, 0, 0))
    if front:
        if t not in ('bus', 'plow', 'dozer', 'swat', 'van'):
            # grille
            gx0, gx1, gy0, gy1 = x0 + 150, x0 + W2 - 150, y0 + 110, y0 + 170
            d.rounded_rectangle([gx0, gy0, gx1, gy1], 10, fill=(18, 18, 20, 0)); o.rectangle([gx0, gy0, gx1, gy1], fill=(0, 120, 200, 0))
            for k in range(gx0 + 6, gx1, 14): d.line([(k, gy0 + 6), (k, gy1 - 6)], fill=(70, 70, 75, 0), width=3)
            d.ellipse([px - 16, gy0 + 14, px + 16, gy0 + 46], fill=(200, 205, 210, 0), outline=(60, 60, 60, 0), width=2); d.text((px, gy0 + 30), 'M', font=ImageFont.truetype(FONT, 22), fill=(40, 40, 40, 0), anchor='mm')
        # headlights
        for sx in (x0 + 30, x0 + W2 - 140):
            box = [sx, y0 + 70, sx + 110, y0 + 118] if t != 'gelik' else [sx + 20, y0 + 70, sx + 80, y0 + 130]
            if t == 'gelik': d.ellipse(box, fill=(250, 250, 240, 0)); o.ellipse(box, fill=(0, 20, 220, 255))
            else: d.rounded_rectangle(box, 14, fill=(245, 245, 235, 0)); o.rounded_rectangle(box, 14, fill=(0, 20, 220, 255))
            d.rounded_rectangle([box[0] + 8, box[1] + 8, box[0] + 40, box[3] - 8], 8, fill=(255, 255, 255, 0))
        if t in ('bus', 'plow', 'swat', 'van'): d.rectangle([x0 + 40, y0 + 8, x0 + W2 - 40, y0 + 60], fill=(20, 28, 38, 0)); o.rectangle([x0 + 40, y0 + 8, x0 + W2 - 40, y0 + 60], fill=(255, 15, 200, 0))
    if t == 'bus' and front: d.rectangle([x0 + 80, y0 + 10, x0 + W2 - 80, y0 + 36], fill=(10, 10, 10, 0)); d.text((px, y0 + 23), '7  ЦЕНТР', font=ImageFont.truetype(FONT, 20), fill=(255, 170, 0, 0), anchor='mm'); o.rectangle([x0 + 80, y0 + 10, x0 + W2 - 80, y0 + 36], fill=(0, 100, 0, 255))
    elif not front:
        for sx in (x0 + 24, x0 + W2 - 144):
            box = [sx, y0 + 60, sx + 120, y0 + 110]
            d.rounded_rectangle(box, 10, fill=(200, 20, 20, 0)); o.rounded_rectangle(box, 10, fill=(0, 30, 200, 255))
            d.rectangle([box[0] + 70, box[1] + 10, box[2] - 10, box[3] - 10], fill=(255, 140, 20, 0))
        if t != 'bus': d.line([(x0 + 150, y0 + 50), (x0 + W2 - 150, y0 + 50)], fill=(90, 90, 92, 255), width=3)
        if t in ('van', 'bus', 'swat', 'plow'): d.line([(px, y0 + 10), (px, y0 + H - 64)], fill=(60, 60, 60, 255), width=4)
        d.rectangle([x0 + 60, y0 + H - 40, x0 + 100, y0 + H - 30], fill=(90, 90, 95, 0))  # exhaust

def top_face(img, orm, T, t):
    d = ImageDraw.Draw(img); o = ImageDraw.Draw(orm); y0 = 512; H = 256; L = T['L']; hl = L / 2
    d.rectangle([0, y0, S, y0 + H], fill=(240, 240, 240, 255)); o.rectangle([0, y0, S, y0 + H], fill=(0, 70, 140, 0))
    Y = lambda z: y0 + H - (z + hl) / L * H  # rear at bottom row
    if not T.get('vanBody'):
        cr, cf, rs, fs = T['cr'], T['cf'], T['rs'], T['fs']
        d.rectangle([40, Y(cf), S - 40, Y(cf - fs)], fill=(16, 24, 34, 0)); o.rectangle([40, Y(cf), S - 40, Y(cf - fs)], fill=(255, 10, 210, 0))
        d.rectangle([60, Y(cr + rs), S - 60, Y(cr)], fill=(16, 24, 34, 0)); o.rectangle([60, Y(cr + rs), S - 60, Y(cr)], fill=(255, 10, 210, 0))
        d.line([(S * .32, Y(cf + .05)), (S * .32, Y(hl - .1))], fill=(170, 170, 172, 255), width=3); d.line([(S * .68, Y(cf + .05)), (S * .68, Y(hl - .1))], fill=(170, 170, 172, 255), width=3)
        if t == 'gelik': d.rectangle([S * .3, Y(cf - fs - .3), S * .7, Y(cf - fs - 1.1)], fill=(16, 24, 34, 0)); o.rectangle([S * .3, Y(cf - fs - .3), S * .7, Y(cf - fs - 1.1)], fill=(255, 10, 210, 0))
    else:
        d.rectangle([60, Y(T['cf'] + .22), S - 60, Y(T['cf'] - .1)], fill=(16, 24, 34, 0)); o.rectangle([60, Y(T['cf'] + .22), S - 60, Y(T['cf'] - .1)], fill=(255, 10, 210, 0))
        for k in range(4): d.line([(40, Y(-hl + .6 + k * L / 5)), (S - 40, Y(-hl + .6 + k * L / 5))], fill=(180, 180, 182, 255), width=3)
    if t == 'police': d.rectangle([S * .44, y0, S * .56, y0 + H], fill=(13, 71, 161, 0))
    if t == 'taxi': d.rectangle([S * .4, Y(.3), S * .6, Y(-.3)], fill=(240, 200, 20, 0))
    if t == 'gt':
        d.rectangle([S * .4, y0, S * .46, y0 + H], fill=(20, 20, 20, 0)); d.rectangle([S * .54, y0, S * .6, y0 + H], fill=(20, 20, 20, 0))

def detail(img, orm, T, t):
    """v10.4: make the paint read as metal — shoulder highlight, body crease, darker rocker, chrome window trim,
    glass reflections, proper head/tail light units, honeycomb grille"""
    a = np.array(img).astype(np.float32); o = np.array(orm).astype(np.float32); H = 256
    paint = a[..., 3] > 127; glass = o[..., 0] > 127
    import cv2
    # sides: rows 0..512, belt line row from vnorm
    for y0 in (0, 256):
        vb = H - SPLIT * H  # belt row within the strip
        rows = np.arange(H, dtype=np.float32)
        sh = 1 + .16 * np.exp(-((rows - (vb + 10)) / 7) ** 2) - .07 * np.exp(-((rows - (vb + 20)) / 3) ** 2)  # shoulder highlight + crease
        sh += .1 * np.exp(-((rows - (vb + 98)) / 2.2) ** 2) - .12 * np.exp(-((rows - (vb + 101)) / 2) ** 2)  # character line
        sh *= 1 - .22 * np.clip((rows - (H - 70)) / 54, 0, 1) ** 1.5  # darker towards the sill
        sh *= 1 + .06 * np.clip(1 - (rows - vb + 40) / 40, 0, 1) * (rows < vb)  # window-frame area
        seg = a[y0:y0 + H, :, :3]; m = paint[y0:y0 + H]
        seg[m] = np.clip(seg[m] * sh[:, None, None].repeat(S, 1)[m], 0, 255)
    # chrome trim around side and end glass, glass reflection streaks
    g8 = glass.astype(np.uint8); ring = cv2.dilate(g8, np.ones((7, 7), np.uint8)) - g8
    ring[512:768] = 0  # roof glass: no chrome
    if T.get('vanBody') or t in ('uaz', 'kamaz', 'dozer', 'plow', 'bus'): ring[:] = 0
    rr = ring > 0; a[rr, :3] = (196, 200, 206); a[rr, 3] = 0; o[rr, 1] = 40; o[rr, 2] = 230
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    streak = (np.sin((xx * .9 + yy * 1.7) / 38) > .82).astype(np.float32) * .55 + .25 * np.exp(-((yy % 256 - 40) / 40) ** 2)
    a[glass, :3] = np.clip(a[glass, :3] + (streak[glass, None] * np.array([70, 80, 95])), 0, 255)
    img2 = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); orm2 = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA')
    d = ImageDraw.Draw(img2); od = ImageDraw.Draw(orm2); y0 = 768; W2 = S // 2
    if t not in ('dozer',):
        for x0, front in ((0, True), (W2, False)):
            for sx in (x0 + 24, x0 + W2 - 144) if not front else (x0 + 30, x0 + W2 - 140):
                if front and t != 'gelik':
                    box = [sx, y0 + 70, sx + 110, y0 + 118]
                    d.rounded_rectangle(box, 14, fill=(150, 155, 162, 0), outline=(215, 220, 226, 0), width=4)  # chrome reflector bowl
                    for cxp in (box[0] + 30, box[0] + 78):
                        d.ellipse([cxp - 17, y0 + 77, cxp + 17, y0 + 111], fill=(235, 238, 245, 0), outline=(110, 115, 125, 0), width=3)
                        d.ellipse([cxp - 7, y0 + 87, cxp + 7, y0 + 101], fill=(255, 255, 255, 0))
                    d.line([(box[0] + 6, box[3] - 6), (box[2] - 6, box[3] - 6)], fill=(255, 255, 255, 0), width=4)  # DRL strip
                    od.rounded_rectangle(box, 14, fill=(0, 20, 220, 255))
                elif not front and t != 'bus':
                    box = [sx, y0 + 60, sx + 120, y0 + 110]
                    d.rounded_rectangle(box, 10, fill=(120, 8, 12, 0), outline=(40, 40, 42, 0), width=3)
                    for k in range(3): d.rounded_rectangle([box[0] + 8, box[1] + 8 + k * 12, box[0] + 70, box[1] + 15 + k * 12], 3, fill=(235, 30, 30, 0))
                    d.rectangle([box[0] + 76, box[1] + 9, box[2] - 9, box[1] + 22], fill=(250, 250, 250, 0)); d.rectangle([box[0] + 76, box[1] + 26, box[2] - 9, box[3] - 9], fill=(255, 150, 20, 0))
                    od.rounded_rectangle(box, 10, fill=(0, 30, 200, 255))
        if t not in ('bus', 'plow', 'dozer', 'swat', 'van', 'kamaz', 'uaz'):
            gx0, gx1, gy0, gy1 = 150, W2 - 150, y0 + 110, y0 + 170
            for gy in range(gy0 + 4, gy1 - 3, 9):
                for gx in range(gx0 + 4 + (gy // 9 % 2) * 6, gx1 - 6, 12): d.regular_polygon((gx, gy, 5), 6, fill=(48, 48, 52, 0))
            d.ellipse([W2 // 2 - 18, gy0 + 12, W2 // 2 + 18, gy0 + 48], fill=(210, 214, 220, 0), outline=(90, 90, 95, 0), width=3)
            d.text((W2 // 2, gy0 + 30), 'M', font=ImageFont.truetype(FONT, 22), fill=(30, 30, 34, 0), anchor='mm')
            for fx in (40, W2 - 80):  # fog lights in the bumper
                d.ellipse([fx, y0 + H - 54, fx + 40, y0 + H - 30], fill=(230, 232, 236, 0), outline=(30, 30, 30, 0), width=3); od.ellipse([fx, y0 + H - 54, fx + 40, y0 + H - 30], fill=(0, 20, 200, 160))
        # rear: chrome strip and round exhaust tips
        if t not in ('bus', 'dozer', 'kamaz'):
            d.rectangle([W2 + 150, y0 + 118, S - 150, y0 + 124], fill=(205, 210, 215, 0)); od.rectangle([W2 + 150, y0 + 118, S - 150, y0 + 124], fill=(0, 40, 230, 0))
            for ex in (W2 + 52, W2 + 86) if t in ('gt', 'sport', 'gelik') else (W2 + 60,):
                d.ellipse([ex, y0 + H - 46, ex + 28, y0 + H - 24], fill=(70, 70, 74, 0), outline=(200, 204, 210, 0), width=3)
    # fuel cap on the right rear quarter
    if not T.get('vanBody') and t not in ('dozer',):
        L = T['L']; hl = L / 2; zf = -hl + .55; u = (1 - (zf + hl) / L) * S; v = H - vnorm(T, zf, T['belt'] - .12) * H
        d.ellipse([u - 15, v - 15, u + 15, v + 15], outline=(80, 80, 84, 255), width=2)
    return img2, orm2

def build(t):
    T = CARS[t]; random.seed(hash(t) % 1000)
    img = Image.new('RGBA', (S, S), (230, 230, 230, 255)); orm = Image.new('RGBA', (S, S), (0, 80, 140, 0))
    side(img, orm, T, t, False, 0); side(img, orm, T, t, True, 256); dd, oo = ImageDraw.Draw(img), ImageDraw.Draw(orm); arches(dd, oo, T, False, 0); arches(dd, oo, T, True, 256); top_face(img, orm, T, t)
    end_face(img, orm, T, t, 0, True); end_face(img, orm, T, t, S // 2, False)
    img, orm = detail(img, orm, T, t)
    ImageDraw.Draw(img).rectangle([S - 10, S - 10, S, S], fill=(10, 10, 10, 0))
    # grime noise
    a = np.array(img).astype(np.float32); n = np.random.default_rng(1).normal(0, 4, (S, S, 1)); a[..., :3] = np.clip(a[..., :3] + n, 0, 255)
    img = Image.fromarray(a.astype(np.uint8), 'RGBA')
    img.save(os.path.join(OUT, f'car_{t}.webp'), 'WEBP', quality=86, method=5)
    orm.resize((512, 512), Image.BILINEAR).save(os.path.join(OUT, f'car_{t}_orm.webp'), 'WEBP', quality=90, method=5)
    print(t, os.path.getsize(os.path.join(OUT, f'car_{t}.webp')) // 1024, 'KB')

def wheels():
    # tyre tread (wraps around the cylinder) and rim face with spokes
    tr = Image.new('RGB', (256, 64), (22, 22, 24)); d = ImageDraw.Draw(tr)
    for x in range(0, 256, 10): d.polygon([(x, 0), (x + 6, 0), (x + 10, 32), (x + 6, 64), (x, 64), (x + 4, 32)], fill=(36, 36, 38))
    tr.save(os.path.join(OUT, 'tyre.webp'), 'WEBP', quality=85)
    rim = Image.new('RGB', (256, 256), (20, 20, 22)); d = ImageDraw.Draw(rim)
    import math
    d.ellipse([10, 10, 246, 246], fill=(46, 46, 50)); d.ellipse([20, 20, 236, 236], fill=(200, 204, 210)); d.ellipse([30, 30, 226, 226], fill=(58, 58, 62))
    d.ellipse([60, 60, 196, 196], fill=(120, 118, 115))  # brake disc behind the spokes
    for k in range(0, 360, 12): a = math.radians(k); d.line([(128 + math.cos(a) * 40, 128 + math.sin(a) * 40), (128 + math.cos(a) * 66, 128 + math.sin(a) * 66)], fill=(95, 93, 90), width=2)
    d.pieslice([52, 52, 204, 204], 300, 345, fill=(200, 30, 30))  # caliper
    for k in range(10):
        a = k * 2 * math.pi / 10
        pts = [(128 + math.cos(a + s_) * r, 128 + math.sin(a + s_) * r) for s_, r in ((-.16, 26), (-.07, 104), (.07, 104), (.16, 26))]
        d.polygon(pts, fill=(212, 216, 222)); d.line(pts[:2], fill=(150, 154, 160), width=2)
    d.ellipse([96, 96, 160, 160], fill=(222, 226, 232)); d.ellipse([112, 112, 144, 144], fill=(70, 70, 74))
    for k in range(5): a = k * 2 * math.pi / 5; x, y = 128 + math.cos(a) * 22, 128 + math.sin(a) * 22; d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(40, 40, 44))
    rim.save(os.path.join(OUT, 'rim.webp'), 'WEBP', quality=88)

if __name__ == '__main__':
    for t in CARS: build(t)
    wheels()
