"""Cuts the sheets of poses here into src/scenes.mjs.

Run it after changing the art: uv run --with pillow python art/make_scenes.py
"""
import base64
import pathlib
import zlib

from PIL import Image

HERE = pathlib.Path(__file__).parent
SIZE = (160, 77)  # drawn at twice this size
COLOURS = 48  # for each scene
SHEETS = {  # 4 across and 3 down
    "badger": "content pizza drums asleep hungry sad tired messy party top crown gone",
    "fun": "spaghetti icecream watermelon burger football disco trampoline kite wizard dinosaur hero pirate",
    "surprises": "rocket bath tea snowman ghost balloons skateboard toot twins tiny painter gold",
}

lines = ["// Made by art/make_scenes.py. Each scene is compressed: its colours, then a colour number per pixel.",
         "export const SCENE_W = %d;" % SIZE[0], "export const COLOURS = %d;" % COLOURS,
         "export const SCENES = {"]
for sheet_name, names in SHEETS.items():
    sheet = Image.open(HERE / (sheet_name + ".png")).convert("RGB")
    w, h = sheet.width / 4, sheet.height / 3
    for i, name in enumerate(names.split()):
        x, y = i % 4 * w, i // 4 * h
        panel = sheet.crop([round(n) for n in (x + 3, y + 3, x + w - 3, y + h - 3)])  # without its border
        panel = panel.resize(SIZE, Image.Resampling.BOX)
        panel = panel.quantize(COLOURS, method=Image.Quantize.MAXCOVERAGE, kmeans=3, dither=Image.Dither.NONE)
        palette = bytes(panel.getpalette()[:COLOURS * 3]).ljust(COLOURS * 3, b"\0")
        lines.append('  %s: "%s",' % (name, base64.b64encode(zlib.compress(palette + panel.tobytes(), 9)).decode()))
(HERE.parent / "src/scenes.mjs").write_text("\n".join(lines + ["};", ""]))
