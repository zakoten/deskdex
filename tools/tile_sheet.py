"""Dev helper for drawing places: every (metatile id, collision) used by an Emerald layout, most common first.
Usage: tile_sheet.py <layout> <out.png> [cache]"""
import collections, glob, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_overworld as m  # noqa: E402

layout, out = sys.argv[1], sys.argv[2]
cache = sys.argv[3] if len(sys.argv) > 3 else "cache"
rev = [p for p in glob.glob(f"{cache}/pokeemerald-[0-9a-f]*")][0].split("pokeemerald-")[1]
src = m.Src(cache, "emerald", rev)
lay, cells = layout_cells = m.layout_cells(layout, src)
under, over, walk, ids = m.render(layout, src, "land", "emerald")
cnt, where = collections.Counter(), {}
for y, row in enumerate(cells):
    for x, v in enumerate(row):
        k = (v & 0x3FF, (v >> 10) & 3)
        cnt[k] += 1
        where.setdefault(k, (x, y))
items = [k for k, _ in cnt.most_common(96)]
cols = 12
S = 48
sheet = Image.new("RGB", (cols * (S + 16), ((len(items) + cols - 1) // cols) * (S + 24)), (20, 20, 28))
d = ImageDraw.Draw(sheet)
for i, k in enumerate(items):
    x, y = where[k]
    t = under.crop((x * 16, y * 16, x * 16 + 16, y * 16 + 16)).convert("RGBA")
    t.alpha_composite(over.crop((x * 16, y * 16, x * 16 + 16, y * 16 + 16)))
    px, py = (i % cols) * (S + 16) + 8, (i // cols) * (S + 24) + 4
    sheet.paste(t.convert("RGB").resize((S, S), Image.NEAREST), (px, py))
    d.text((px, py + S + 1), f"{k[0]}/{k[1]}", fill=(255, 255, 0))
sheet.save(out)
print(len(cnt), "distinct;", len(items), "shown")
