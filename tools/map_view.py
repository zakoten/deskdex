"""Dev helper for drawing places: renders a region of an Emerald layout with a coordinate grid.
Usage: map_view.py <layout> <x0> <y0> <w> <h> <out.png> [cache]"""
import glob, sys
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_overworld as m  # noqa: E402

layout, x0, y0, w, h, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
cache = sys.argv[7] if len(sys.argv) > 7 else "cache"
# The cached Emerald checkout is cache/pokeemerald-<12 hex digits> (not the pokeemerald-expansion one).
rev = Path(glob.glob(f"{cache}/pokeemerald-" + "[0-9a-f]" * 12)[0]).name.split("-")[1]
src = m.Src(cache, "emerald", rev)
under, over, walk, ids = m.render(layout, src, "land", "emerald")
im = under.convert("RGBA"); im.alpha_composite(over)
im = im.crop((x0 * 16, y0 * 16, (x0 + w) * 16, (y0 + h) * 16)).resize((w * 24, h * 24), Image.NEAREST)
d = ImageDraw.Draw(im)
for i in range(w):
    if (x0 + i) % 5 == 0:
        d.line((i * 24, 0, i * 24, h * 24), fill=(255, 255, 0, 150))
        d.text((i * 24 + 2, 1), str(x0 + i), fill=(255, 255, 0))
for j in range(h):
    if (y0 + j) % 5 == 0:
        d.line((0, j * 24, w * 24, j * 24), fill=(0, 255, 255, 150))
        d.text((2, j * 24 + 2), str(y0 + j), fill=(0, 255, 255))
im.save(out)
