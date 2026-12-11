"""The Day Care: a fenced yard drawn with Emerald's Route 117 metatiles (the house of the Day Care, the fence, flowers) and its two old people.

Outputs, like make_places.py: <out>/scene/daycare.png, -top.png (and the animated strips) and the walkable grid in scenes.js,
plus <out>/scene/daycare-man.png and daycare-woman.png (16 x 32 pictures side by side: facing down, left and right) and
their places in the entry ("npcs": tile x and y; their tiles do not count as walkable).

Usage: make_daycare.py <cache_dir> <out_dir> <pokeemerald_rev>
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_overworld as m  # noqa: E402
from PIL import Image  # noqa: E402

HOUSE = (50, 2)                     # the Day Care house of Route 117: 4 x 4 tiles at (50, 2)
# A fenced yard drawn with Emerald's metatiles (the white fence of the flower beds of Route 117, the house, a sign, flowers): the
# Pokémon stay inside the fence. Letters: . grass, g bush, f and F flowers, H house (4 x 4 from the real map),
# L T R top fence, V W side fences, B T C bottom fence.
ROWS = [
    "..g..HHHH...g..",
    ".f...HHHH.f....",
    "....gHHHH....g.",
    "LTTTTHHHHTTTTTR",
    "V.f.........f.W",
    "V..F.....f....W",
    "V.f.........F.W",
    "V...f......f..W",
    "V..F....f.....W",
    "BTTTTTTTTTTTTTC",
]
BRUSH = {".": 1, "g": 13, "f": 522, "F": 520, "L": 312 | 1 << 10, "T": 329 | 1 << 10, "R": 314 | 1 << 10,
         "V": 320 | 1 << 10, "W": 322 | 1 << 10, "B": 328 | 1 << 10, "C": 330 | 1 << 10}
NPCS = {"man": ("old_man", (6, 4)), "woman": ("old_woman", (3, 2))}   # picture and tile: the man at the door, the woman outside the fence
YARD = (1, 4, 13, 8)                # first and last column and row of the inside of the fence: the only walkable tiles


def build(cells):
    hx, hy = HOUSE
    out = []
    for y, row in enumerate(ROWS):
        out.append([cells[hy + y][hx + x - 5] if ch == "H" else BRUSH[ch] for x, ch in enumerate(row)] if "H" in row else [BRUSH[ch] for ch in row])
    return out


def transparent(im):
    """A palette picture as RGBA, with its first colour (the background of the games) clear."""
    rgba = im.convert("RGBA")
    px, idx = rgba.load(), im.load()
    for y in range(im.height):
        for x in range(im.width):
            if idx[x, y] == 0:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def frames(src, name):
    """Down, left and right (the left one mirrored) of a people sprite sheet, with the background transparent."""
    rgba = transparent(Image.open(src.get(f"graphics/object_events/pics/people/{name}.png")))
    down, left = rgba.crop((0, 0, 16, 32)), rgba.crop((32, 0, 48, 32))
    out = Image.new("RGBA", (48, 32))
    out.paste(down, (0, 0))
    out.paste(left, (16, 0))
    out.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (32, 0))
    return out


def main():
    cache, out, rev = sys.argv[1:4]
    src = m.Src(cache, "emerald", rev)
    out = Path(out)
    (out / "scene").mkdir(parents=True, exist_ok=True)
    js = out / "scenes.js"
    scenes = json.loads(re.search(r"= (.*);", js.read_text(encoding="utf-8")).group(1)) if js.exists() else {}
    _, cells = m.layout_cells("Route117_Layout", src)
    window = build(cells)
    entry = m.write_scene(out, "daycare", "Route117_Layout", src, "emerald", "land", window)
    entry["npcs"] = []
    x0, y0, x1, y1 = YARD
    walk = [[c if x0 <= x <= x1 and y0 <= y <= y1 else "0" for x, c in enumerate(r)] for y, r in enumerate(entry["walk"])]
    for who, (pic, (x, y)) in NPCS.items():
        frames(src, pic).save(out / "scene" / f"daycare-{who}.png")
        walk[y][x] = "0"
        entry["npcs"].append({"who": who, "x": x, "y": y})
    entry["walk"] = ["".join(r) for r in walk]
    # The egg of the bag: the first frame of the egg's menu icon.
    (out / "items").mkdir(parents=True, exist_ok=True)
    transparent(Image.open(src.get("graphics/pokemon/egg/icon.png"))).crop((0, 0, 32, 32)).save(out / "items" / "egg.png")
    scenes["daycare"] = entry
    js.write_text("window.OWSCENES = " + json.dumps(scenes) + ";\n", encoding="utf-8")
    print("  daycare: Route 117" + (" (animated)" if "frames" in entry else ""))


if __name__ == "__main__":
    main()
