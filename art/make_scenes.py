"""Cuts badger.png, a grid of poses, into src/scenes.mjs.

Run it after changing the art: uv run --with pillow python art/make_scenes.py
"""
import base64
import pathlib
import zlib

from PIL import Image

HERE = pathlib.Path(__file__).parent
SIZE = (160, 77)  # drawn at twice this size
COLOURS = 128
NAMES = [["content", "eat", "play", "asleep"],
         ["hungry", "sad", "tired", "messy"],
         ["party", "top", "crown", "gone"]]

sheet = Image.open(HERE / "badger.png").convert("RGB")
w, h = sheet.width / 4, sheet.height / 3
strip = Image.new("RGB", (SIZE[0], SIZE[1] * 12))
for i, name in enumerate(sum(NAMES, [])):
    x, y = i % 4 * w, i // 4 * h
    panel = sheet.crop([round(n) for n in (x + 3, y + 3, x + w - 3, y + h - 3)])  # without its border
    strip.paste(panel.resize(SIZE, Image.Resampling.BOX), (0, i * SIZE[1]))
strip = strip.quantize(COLOURS, method=Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE)

palette = strip.getpalette()[:COLOURS * 3]
lines = ["// Made by art/make_scenes.py. Each scene is a palette number per pixel, compressed.",
         "export const SCENE_W = %d;" % SIZE[0], "export const SCENE_H = %d;" % SIZE[1],
         "export const PALETTE = %s;" % [palette[i:i + 3] for i in range(0, len(palette), 3)],
         "export const SCENES = {"]
for i, name in enumerate(sum(NAMES, [])):
    pixels = strip.crop((0, i * SIZE[1], SIZE[0], (i + 1) * SIZE[1])).tobytes()
    lines.append('  %s: "%s",' % (name, base64.b64encode(zlib.compress(pixels, 9)).decode()))
(HERE.parent / "src/scenes.mjs").write_text("\n".join(lines + ["};", ""]))
