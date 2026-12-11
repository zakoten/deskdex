"""Gym badges for the player page: <out>/badges/<region>-<n>.png (16x16, n = 1..8) and badge-<region>-<n>.png tinted
with the colour of the gym's type.

Real artwork where a decompilation has it, all downloaded to your own machine and never stored in the repository:
  Hoenn  pret/pokeemerald  graphics/trainer_card/badges.png          (8 badges in a 128x16 strip)
  Kanto  pret/pokeemerald  graphics/trainer_card/frlg/badges.png     (same)
  Johto  pret/pokecrystal  gfx/trainer_card/badges.png               (16x16 tiles, the first 8)
The other regions have no such artwork in that style, so their badges are drawn here from a small pixel mask of the
gym's type, in the same grey scale. Every badge is tinted with its type colour; the app dims the ones not earned yet.

The gym types come from web/regions.js (type ids), in the order of the gyms.

Usage: make_badges.py <cache_dir> <out_dir> <pokeemerald_rev> <pokecrystal_rev> [--emerald-only]
"""
import re
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import net  # noqa: E402
REGIONS_JS = HERE.parent / "web" / "regions.js"
REGION_KEYS = ["kanto", "johto", "hoenn", "sinnoh", "unova", "kalos", "alola", "galar", "paldea"]

# Type colours (PokeAPI type ids), the same family as the type labels of the app.
TYPE_RGB = {
    1: (168, 168, 120), 2: (192, 48, 40), 3: (168, 144, 240), 4: (160, 64, 160), 5: (224, 192, 104),
    6: (184, 160, 56), 7: (168, 184, 32), 8: (112, 88, 152), 9: (184, 184, 208), 10: (240, 128, 48),
    11: (104, 144, 240), 12: (120, 200, 80), 13: (248, 208, 48), 14: (248, 88, 136), 15: (152, 216, 216),
    16: (112, 56, 248), 17: (112, 88, 72), 18: (238, 153, 172),
}

# 8x8 glyph per type, drawn dark on the badge body.
GLYPHS = {
    1: ["..####..", ".#....#.", "#..##..#", "#.#..#.#", "#.#..#.#", "#..##..#", ".#....#.", "..####.."],
    2: [".######.", "########", "#.#.#.##", "########", "########", ".######.", "..####..", "..####.."],
    3: ["#.......", "##......", "####....", "######..", ".#######", "..######", "....###.", ".....##."],
    4: [".######.", "########", "#.####.#", "########", ".######.", "..#..#..", "..####..", "...##..."],
    5: ["........", "...##...", "..####..", ".######.", ".######.", "########", "########", "########"],
    6: ["..####..", ".######.", "########", "########", "########", "########", ".######.", "..####.."],
    7: ["#.#..#.#", ".#.##.#.", "..####..", ".######.", "########", ".######.", ".######.", "..####.."],
    8: ["..####..", ".######.", "########", "#.####.#", "########", "########", "########", "#.##.#.#"],
    9: ["..####..", ".######.", "########", "###..###", "###..###", "########", ".######.", "..####.."],
    10: ["...#....", "..##....", "..###.#.", ".#####.#", ".######.", ".######.", "..####..", "...##..."],
    11: ["...#....", "...#....", "..###...", "..###...", ".#####..", ".#####..", ".#####..", "..###..."],
    12: ["......##", "....####", "..######", ".#######", "#######.", ".####...", "#.##....", "#......."],
    13: ["....###.", "...###..", "..###...", ".######.", "...###..", "..###...", "..##....", ".#......"],
    14: ["........", "..####..", ".######.", "###..###", "###..###", ".######.", "..####..", "........"],
    15: ["...##...", "#..##..#", ".#.##.#.", "..####..", "########", "..####..", ".#.##.#.", "#..##..#"],
    16: [".#....#.", ".##..##.", ".######.", "########", "########", ".######.", "..####..", "...##..."],
    17: ["..####..", ".###....", "###.....", "###.....", "###.....", ".###....", "..####..", "........"],
    18: ["...##...", "...##...", "########", ".######.", "..####..", "..#..#..", ".#....#.", "........"],
}


def get(cache, base, path):
    dst = Path(cache) / base.rstrip("/").rsplit("/", 1)[-1][:12] / path   # the revision is part of the path
    if not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(net.get(base + path))
    return dst


def gym_types():
    """Per region, the type ids of the 8 gyms (in order) read from web/regions.js."""
    src = REGIONS_JS.read_text(encoding="utf-8")
    out = []
    for block in src.split("gyms: [")[1:]:
        gyms = block.split("league:")[0]
        out.append([int(x) for x in re.findall(r"\[(\d+),\s*['\"]", gyms)][:8])
    return out


def grey(img):
    """RGBA image with a grey level 0..255 in R=G=B; the background (palette index 0, or white at the border) is clear."""
    if img.mode == "P":
        pal = img.getpalette()
        px = list(img.getdata())
        rgba = Image.new("RGBA", img.size)
        data = []
        for i in px:
            r, g, b = pal[3 * i:3 * i + 3]
            v = int(0.299 * r + 0.587 * g + 0.114 * b)
            data.append((v, v, v, 0 if i == 0 else 255))
        rgba.putdata(data)
        return rgba
    im = img.convert("L")
    rgba = Image.new("RGBA", im.size)
    rgba.putdata([(v, v, v, 255) for v in im.getdata()])
    # Flood the white background from the outside in (Crystal's tiles are drawn on white).
    w, h = im.size
    seen, stack = set(), [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    px = rgba.load()
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h) or px[x, y][0] < 240:
            continue
        seen.add((x, y))
        px[x, y] = (255, 255, 255, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return rgba


def drawn(type_id):
    """A 16x16 grey badge: a round body with a light top-left edge and the type glyph in the middle."""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = img.load()
    for y in range(16):
        for x in range(16):
            d = ((x - 7.5) ** 2 + (y - 7.5) ** 2) ** 0.5
            if d <= 7.6:
                v = 40 if d > 6.4 else (215 if (x + y < 14 and d > 5.2) else 165)
                px[x, y] = (v, v, v, 255)
    for gy, row in enumerate(GLYPHS[type_id]):
        for gx, c in enumerate(row):
            if c == "#":
                px[4 + gx, 4 + gy] = (45, 45, 45, 255)
    return img


def tint(img, rgb):
    """Multiplies a grey badge by a colour: dark stays dark, mid grey becomes the colour, light grey goes to white."""
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            t = r / 255
            if t < 0.62:
                k = t / 0.62
                c = tuple(int(25 + (ch - 25) * k) for ch in rgb)
            else:
                k = (t - 0.62) / 0.38 * 0.7
                c = tuple(int(ch + (255 - ch) * k) for ch in rgb)
            px[x, y] = (*c, a)
    return out


def main():
    cache, out, emerald_rev, crystal_rev = sys.argv[1:5]
    emerald_only = "--emerald-only" in sys.argv
    types = gym_types()
    dst = Path(out) / "badges"
    dst.mkdir(parents=True, exist_ok=True)
    emerald = f"https://raw.githubusercontent.com/pret/pokeemerald/{emerald_rev}/"
    crystal = f"https://raw.githubusercontent.com/pret/pokecrystal/{crystal_rev}/"
    sheets = {}
    for key, base, path in (("hoenn", emerald, "graphics/trainer_card/badges.png"),
                            ("kanto", emerald, "graphics/trainer_card/frlg/badges.png"),
                            ("johto", crystal, "gfx/trainer_card/badges.png")):
        try:
            sheets[key] = grey(Image.open(get(Path(cache) / "badges", base, path)))
        except OSError as e:   # not there (FileNotFoundError) or not a picture
            print(f"  no badges for {key}: {e}")
    n = 0
    for i, key in enumerate(REGION_KEYS):
        if emerald_only and key not in ("kanto", "johto", "hoenn"):
            continue
        for g in range(8):
            ty = types[i][g]
            sheet = sheets.get(key)
            if sheet is None:
                img = drawn(ty)
            elif key == "johto":
                img = sheet.crop((0, 16 * g, 16, 16 * g + 16))
            else:
                img = sheet.crop((16 * g, 0, 16 * g + 16, 16))
            tint(img, TYPE_RGB[ty]).save(dst / f"{key}-{g + 1}.png")
            n += 1
    print(f"Badges: {n}")


if __name__ == "__main__":
    main()
