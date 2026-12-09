"""Builds the companion backgrounds from Emerald's battle environments (web/sprites/bg/<name>.png).

Each environment in pokeemerald is a 4bpp tile sheet, a 32x32 tile map and 3 palettes of 16 colours. The
visible part of a battle screen is 240x160 pixels, which is what this script renders. Like the other
sprites, the images stay local (web/sprites/ is not in git) and are for personal use only.

    python tools/make_backgrounds.py
"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_sprites import CACHE, EMERALD_REV, OUT, download  # noqa: E402

BASE = f"https://raw.githubusercontent.com/pret/pokeemerald/{EMERALD_REV}/graphics/battle_environment/"
ENVIRONMENTS = ["tall_grass", "long_grass", "sand", "underwater", "water", "pond_water", "rock", "cave", "building", "sky"]


def read_palettes(path):
    """JASC-PAL file: header, version, colour count, then 'r g b' lines (16 colours per palette)."""
    lines = path.read_text().split()[3:]
    colours = [tuple(int(v) for v in lines[i:i + 3]) for i in range(0, len(lines), 3)]
    return [colours[i:i + 16] for i in range(0, len(colours), 16)]


def blend(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def render(name):
    folder = CACHE / EMERALD_REV / "battle_environment" / name
    tiles = Image.open(download(BASE + name + "/tiles.png", folder / "tiles.png"))
    tile_map = download(BASE + name + "/map.bin", folder / "map.bin").read_bytes()
    palettes = read_palettes(download(BASE + name + "/palette.pal", folder / "palette.pal"))
    per_row = tiles.width // 8
    out = Image.new("RGBA", (256, 256))
    entries = [tile_map[2 * i] | (tile_map[2 * i + 1] << 8) for i in range(32 * 32)]
    uses = {}
    for entry in entries:
        uses[entry & 0x3FF] = uses.get(entry & 0x3FF, 0) + 1
    for i in range(32 * 32):
        entry = entries[i]
        if uses[entry & 0x3FF] > 2 or i // 32 >= 12:
            continue   # gradient bands and fills (rebuilt below) and the player's platform (cut by the screen edge)
        index, hflip, vflip, pal = entry & 0x3FF, entry >> 10 & 1, entry >> 11 & 1, entry >> 12 & 15
        tx, ty = index % per_row * 8, index // per_row * 8
        tile = tiles.crop((tx, ty, tx + 8, ty + 8))
        if hflip:
            tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
        if vflip:
            tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
        colours = palettes[pal if pal < len(palettes) else 0]
        px = [(*colours[v], 255) if v else (0, 0, 0, 0) for v in tile.get_flattened_data()]
        cell = Image.new("RGBA", (8, 8))
        cell.putdata(px)
        out.paste(cell, (i % 32 * 8, i // 32 * 8))
    out = out.crop((0, 0, 240, 160))
    # Some platform tiles carry stray dark lines past the ellipse: keep only what is inside the ellipse
    # that the coloured pixels span.
    lit = Image.new("RGBA", out.size, (0, 0, 0, 0))
    lit.putdata([px if px[3] and px[:3] != (0, 0, 0) else (0, 0, 0, 0) for px in out.get_flattened_data()])
    box = lit.getbbox()
    if box:
        cx, cy, rx, ry = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2, (box[2] - box[0]) / 2 + 1, (box[3] - box[1]) / 2 + 1
        out.putdata([px if ((i % 240 + .5 - cx) / rx) ** 2 + ((i // 240 + .5 - cy) / ry) ** 2 <= 1 else (0, 0, 0, 0)
                     for i, px in enumerate(out.get_flattened_data())])
    # Black pixels are colours the game sets at run time: use a darker shade of the platform's main colour.
    px_all = list(out.get_flattened_data())
    main = max(set(px_all) - {(0, 0, 0, 0), (0, 0, 0, 255)}, key=px_all.count, default=None)
    if main:
        dark = (*(round(c * .75) for c in main[:3]), 255)
        out.putdata([dark if px == (0, 0, 0, 255) else px for px in px_all])
    # The game fills the empty pixels with a per-scanline gradient written at run time (it is not in the
    # files), so it is rebuilt here from the environment's own two lightest colours.
    top, bottom = palettes[0][1], palettes[0][2]
    back = Image.new("RGBA", out.size)
    back.putdata([(*blend(top, bottom, y / 159), 255) for y in range(160) for _ in range(240)])
    # The game puts the opponent's platform at the top right; here it is moved to the middle of the picture
    # (centre at 120, 100) because the companion stands on it.
    if box:
        platform = out.crop((box[0], box[1], box[2] + 1, box[3] + 1))
        back.alpha_composite(platform, (120 - platform.width // 2, 100 - platform.height // 2))
    else:
        back.alpha_composite(out)
    return back


def tile_layer(name, rows):
    """Platform tiles of the given map rows (tiles used at most twice) as a 240x160 RGBA layer, plus the palettes."""
    folder = CACHE / EMERALD_REV / "battle_environment" / name
    tiles = Image.open(download(BASE + name + "/tiles.png", folder / "tiles.png"))
    tile_map = download(BASE + name + "/map.bin", folder / "map.bin").read_bytes()
    palettes = read_palettes(download(BASE + name + "/palette.pal", folder / "palette.pal"))
    per_row = tiles.width // 8
    entries = [tile_map[2 * i] | (tile_map[2 * i + 1] << 8) for i in range(32 * 32)]
    uses = {}
    for entry in entries:
        uses[entry & 0x3FF] = uses.get(entry & 0x3FF, 0) + 1
    out = Image.new("RGBA", (256, 256))
    for i, entry in enumerate(entries):
        if uses[entry & 0x3FF] > 2 or i // 32 not in rows:
            continue
        index, hflip, vflip, pal = entry & 0x3FF, entry >> 10 & 1, entry >> 11 & 1, entry >> 12 & 15
        tx, ty = index % per_row * 8, index // per_row * 8
        tile = tiles.crop((tx, ty, tx + 8, ty + 8))
        if hflip:
            tile = tile.transpose(Image.FLIP_LEFT_RIGHT)
        if vflip:
            tile = tile.transpose(Image.FLIP_TOP_BOTTOM)
        colours = palettes[pal if pal < len(palettes) else 0]
        cell = Image.new("RGBA", (8, 8))
        cell.putdata([(*colours[v], 255) if v else (0, 0, 0, 0) for v in tile.get_flattened_data()])
        out.paste(cell, (i % 32 * 8, i // 32 * 8))
    return out.crop((0, 0, 240, 160)), palettes


def render_battle(name):
    """The battle screen as in Emerald: the opponent's platform at the top right and the player's at the bottom left.
    The game only shows a strip of the player's platform (a text box covers the rest), so the opponent's ellipse,
    which has the same size, is drawn there too."""
    foe, palettes = tile_layer(name, range(0, 12))
    top, bottom = palettes[0][1], palettes[0][2]
    back = Image.new("RGBA", foe.size)
    back.putdata([(*blend(top, bottom, y / 159), 255) for y in range(160) for _ in range(240)])

    def clean(layer, ellipse):
        lit = Image.new("RGBA", layer.size, (0, 0, 0, 0))
        lit.putdata([px if px[3] and px[:3] != (0, 0, 0) else (0, 0, 0, 0) for px in layer.get_flattened_data()])
        box = lit.getbbox()
        if not box:
            return None, None
        if ellipse:   # the opponent's platform is a whole ellipse: drop stray dark lines outside it
            cx, cy, rx, ry = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2, (box[2] - box[0]) / 2 + 1, (box[3] - box[1]) / 2 + 1
            layer.putdata([px if ((i % 240 + .5 - cx) / rx) ** 2 + ((i // 240 + .5 - cy) / ry) ** 2 <= 1 else (0, 0, 0, 0)
                           for i, px in enumerate(layer.get_flattened_data())])
        px_all = list(layer.get_flattened_data())
        main = max(set(px_all) - {(0, 0, 0, 0), (0, 0, 0, 255)}, key=px_all.count, default=None)
        if main:
            dark = (*(round(c * .75) for c in main[:3]), 255)
            layer.putdata([dark if px == (0, 0, 0, 255) else px for px in px_all])
        return layer.crop(box), box

    plat, box = clean(foe, True)
    if plat:
        back.alpha_composite(plat, (box[0], box[1]))
    if plat:   # the player's platform: the same clean ellipse, at the bottom left (centre 64, 128)
        back.alpha_composite(plat, (64 - plat.width // 2, 128 - plat.height // 2))
    return back



def write_feet():
    """Empty pixels under each sprite's feet (first frame), so the app can stand every companion on the platform."""
    import json
    feet = {}
    for f in sorted((OUT / "normal").glob("*.png")):
        im = Image.open(f).convert("RGBA")
        box = im.crop((0, 0, im.width, im.height // 2)).getchannel("A").getbbox()
        feet[f.stem] = im.height // 2 - box[3] if box else 0
    back = {}
    for f in sorted((OUT / "back").glob("*.png")):
        im = Image.open(f).convert("RGBA")
        box = im.getchannel("A").getbbox()
        back[f.stem] = im.height - box[3] if box else 0
    (OUT / "feet.js").write_text("window.FEET = " + json.dumps(feet, separators=(",", ":")) + ";\n"
                                 "window.FEETB = " + json.dumps(back, separators=(",", ":")) + ";\n")
    print("feet", len(feet), len(back))


def main():
    write_feet()
    dest = OUT / "bg"
    dest.mkdir(parents=True, exist_ok=True)
    for name in ENVIRONMENTS:
        render(name).save(dest / f"{name}.png")
        render_battle(name).save(dest / f"battle-{name}.png")
        print("bg", name)


if __name__ == "__main__":
    main()
