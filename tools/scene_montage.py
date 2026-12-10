"""Contact sheet of the expedition scenes of one region (ground + tops), for checking them by eye.
Usage: scene_montage.py <sprites_dir> <region> <out.png>"""
import json, re, sys
from pathlib import Path
from PIL import Image, ImageDraw

sp, region, out = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
show_blocked = "--plain" not in sys.argv   # --plain: no red tint on the cells nobody can walk on
scenes = json.loads(re.search(r"= (.*);", (sp / "scenes.js").read_text(encoding="utf-8")).group(1))
keys = [k for k in scenes if k.startswith(region + "-")]
W, H, pad = 240, 160, 6
sheet = Image.new("RGB", (3 * (W + pad) + pad, 2 * (H + 18 + pad) + pad), (20, 20, 28))
d = ImageDraw.Draw(sheet)
for i, k in enumerate(keys):
    x, y = pad + (i % 3) * (W + pad), pad + (i // 3) * (H + 18 + pad)
    im = Image.open(sp / "scene" / f"{k}.png").convert("RGBA")
    im.alpha_composite(Image.open(sp / "scene" / f"{k}-top.png").convert("RGBA"))
    ov = Image.new("RGBA", im.size)
    od = ImageDraw.Draw(ov)
    for gy, row in enumerate(scenes[k]["walk"]):
        for gx, c in enumerate(row):
            if c == "0" and show_blocked:
                od.rectangle((gx * 16, gy * 16, gx * 16 + 15, gy * 16 + 15), fill=(255, 0, 0, 70))
    sheet.paste(Image.alpha_composite(im, ov).convert("RGB"), (x, y + 16))
    d.text((x, y + 2), k, fill=(255, 255, 255))
sheet = sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST)
sheet.save(out)
