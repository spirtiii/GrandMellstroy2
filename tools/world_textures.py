# v11: textures for the big outer world, made from CC0 Poly Haven scans (https://polyhaven.com, CC0)
# usage: python3 tools/world_textures.py /path/to/polyhaven/1k/jpgs
import sys, os
from PIL import Image, ImageDraw, ImageEnhance
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'tex')
def ld(n, m): return Image.open(os.path.join(SRC, f'{n}_{m}_1k.jpg')).convert('RGB')
def sv(im, name, size=512, q=82): im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name + '.webp'), quality=q, method=6)

SET = {  # our name: (poly haven id, colour tweak)
  'ph_snow': ('snow_02', 1.0), 'ph_rock': ('aerial_rocks_02', .9), 'ph_sand': ('coast_sand_01', 1.0),
  'ph_roof': ('grey_roof_tiles', 1.0), 'ph_plaster': ('plaster_brick_01', 1.05), 'ph_paving': ('rectangular_paving', 1.0),
}
for name, (pid, br) in SET.items():
  c = ld(pid, 'diff')
  if br != 1: c = ImageEnhance.Brightness(c).enhance(br)
  sv(c, name + '_c'); sv(ld(pid, 'nor_gl'), name + '_n'); sv(ld(pid, 'arm'), name + '_orm', 256)

# highway asphalt with painted lines: u = across the 16 m road, v = 16 m along it
a = ld('asphalt_02', 'diff').resize((512, 512), Image.LANCZOS)
a = ImageEnhance.Brightness(a).enhance(.8)
d = ImageDraw.Draw(a, 'RGBA'); W = 512; m = lambda u: int(u * W)
white = (236, 236, 228, 235)
for u in (.045, .955): d.rectangle([m(u) - 3, 0, m(u) + 3, W], fill=white)            # edge lines
for u in (.493, .507): d.rectangle([m(u) - 2, 0, m(u) + 2, W], fill=white)            # double solid centre
for u in (.27, .73):                                                                    # lane dashes 3 m of every 8 m
  for k in (0, 1): d.rectangle([m(u) - 2, k * 256 + 40, m(u) + 2, k * 256 + 136], fill=white)
for u in (0, .01, .99): d.rectangle([m(u), 0, m(u) + 5, W], fill=(150, 150, 150, 120))  # dirty shoulders
a.save(os.path.join(OUT, 'hw_road_c.webp'), quality=84, method=6)
sv(ld('asphalt_02', 'nor_gl'), 'hw_road_n')
print('ok')
