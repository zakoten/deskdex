"""Renders pieces of Emerald's overworld for the expedition scenes (forest, cave, ...), without people or objects.

For every biome it picks a layout of pret/pokeemerald, draws the map from its metatiles and tilesets, and chooses the
window (15 x 10 metatiles, the size of the GBA screen) with the most walkable ground and the most variety.
Outputs in <out>/scene/:  <biome>.png  (ground, drawn under the Pokémon)
                          <biome>-top.png  (tree tops and the like, drawn over the Pokémon)
and <out>/scenes.js with the walkable grid of each window.

Hoenn comes from pret/pokeemerald and Kanto from pret/pokefirered (same engine, a few format differences).
Files are named <region>-<biome>.

Usage: make_overworld.py <cache_dir> <out_dir> <pokeemerald_rev> <pokefirered_rev>
"""
import json
import struct
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from palette import read_pal  # noqa: E402
import net  # noqa: E402

RAW = "https://raw.githubusercontent.com/pret/{repo}/{rev}/"
WIN_W, WIN_H = 15, 10

# region -> (game, biome -> (layouts to try, what Pokémon walk on, share of walkable ground wanted in the window)).
REGIONS = {
    "hoenn": ("emerald", {
        "meadow": (["Route102_Layout", "Route101_Layout"], "land", 0.7),
        "forest": (["PetalburgWoods_Layout"], "land", 0.45),
        "cave": (["GraniteCave_1F_Layout", "GraniteCave_B1F_Layout"], "land", 0.6),
        "volcano": (["FieryPath_Layout", "JaggedPass_Layout"], "land", 0.6),
        "tower": (["MtPyre_Exterior_Layout", "MtPyre_1F_Layout"], "land", 0.6),
        "sea": (["Route105_Layout", "Route106_Layout"], "water", 0.8),
    }),
    "kanto": ("firered", {
        "meadow": (["Route1_Layout", "Route2_Layout"], "land", 0.9),
        "forest": (["ViridianForest_Layout"], "land", 0.8),
        "cave": (["MtMoon_1F_Layout", "MtMoon_B1F_Layout", "MtMoon_B2F_Layout"], "land", 0.85),
        "volcano": (["MtEmber_RubyPath_1F_Layout"], "land", 0.85),
        "tower": (["PokemonTower_3F_Layout", "PokemonTower_4F_Layout", "PokemonTower_5F_Layout"], "land", 0.6),
        "sea": (["Route19_Layout", "Route20_Layout"], "water", 0.95),
    }),
}
# Animated tiles of the games (src/tileset_anims.c): the tileset (kind, name), the folder of the frames, the first tile of
# that tileset that is replaced, how many tiles, the frame offset, how many frames per tick (a tick is 16 game frames,
# about a quarter of a second) and, when the original cycle is not a divisor of 8, how many frames are used.
def _anim(kind, name, folder, first, n, off=0, rate=1, cap=None):
    return dict(kind=kind, name=name, folder=folder, first=first, n=n, off=off, rate=rate, cap=cap)


ANIMS = {
    "emerald": [
        _anim("primary", "general", "primary/general/anim/flower", 508, 4),
        _anim("primary", "general", "primary/general/anim/water", 432, 30),
        _anim("primary", "general", "primary/general/anim/sand_water_edge", 464, 10),
        _anim("primary", "general", "primary/general/anim/waterfall", 496, 6),
        _anim("primary", "general", "primary/general/anim/land_water_edge", 480, 10),
        _anim("secondary", "lavaridge", "secondary/lavaridge/anim/steam", 288, 4),
        _anim("secondary", "lavaridge", "secondary/lavaridge/anim/steam", 292, 4, off=2),
        _anim("secondary", "lavaridge", "secondary/cave/anim/lava", 160, 4),
    ],
    "firered": [
        _anim("primary", "general", "primary/general/anim/flower", 508, 4, cap=4),
        _anim("primary", "general", "primary/general/anim/water_current_landwatersedge", 416, 48),
        _anim("primary", "general", "primary/general/anim/sandwatersedge", 464, 18, rate=2),
        _anim("secondary", "mt_ember", "secondary/mt_ember/anim/steam", 256, 8),
    ],
}
FRAMES = 8

# Format differences between the two games.
GAMES = {
    "emerald": dict(repo="pokeemerald", n_prim=512, prim_pals=6, attr_bytes=2),
    "firered": dict(repo="pokefirered", n_prim=640, prim_pals=7, attr_bytes=4),
}
# Metatile behaviours of water (the Pokémon of the sea scene swim on them, the others must not walk on them).
WATER = set(range(0x10, 0x16))
LAYER_COVERED = 1


class Src:
    def __init__(self, cache, game, rev):
        self.cache, self.base = Path(cache) / f"{GAMES[game]['repo']}-{rev[:12]}", RAW.format(repo=GAMES[game]["repo"], rev=rev)

    def get(self, path):
        dst = self.cache / path
        if not dst.exists():
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(net.get(self.base + path))
        return dst


def snake(name):
    out = ""
    for i, ch in enumerate(name):
        if (ch.isupper() and i and not name[i - 1].isupper()) or (ch.isdigit() and i and not name[i - 1].isdigit()):
            out += "_"
        out += ch.lower()
    return out


def _snow(c):
    """Greens turn into snow and frost (Sinnoh); everything else is left alone."""
    r, g, b = c
    if g > r + 6 and g > b + 6:
        l = (r + g + b) / 3
        return (min(255, int(l * 0.55 + 118)), min(255, int(l * 0.55 + 128)), min(255, int(l * 0.55 + 146)))
    return c


def _ash(c):
    """Reds and browns turn into grey volcanic ash."""
    r, g, b = c
    l = int(0.3 * r + 0.59 * g + 0.11 * b)
    return (int(l * 0.95), int(l * 0.97), int(l * 1.02) if l < 240 else 255) if r >= b else c


def _dusk(c):
    """Darker and purple: places with ghosts."""
    r, g, b = c
    return (int(r * 0.62 + 12), int(g * 0.55 + 6), int(b * 0.72 + 30))


def _crystal(c):
    """Browns and greys turn into blue-violet crystal (Chargestone Cave)."""
    r, g, b = c
    l = (r + g + b) / 3
    return (min(255, int(l * 0.7 + 38)), min(255, int(l * 0.75 + 42)), min(255, int(l * 0.9 + 78))) if r >= b else c


def _sky(c):
    """Lighter and cooler: places up in the clouds."""
    r, g, b = c
    return (min(255, int(r * 0.8 + 44)), min(255, int(g * 0.88 + 54)), min(255, int(b * 0.9 + 64)))


def _autumn(c):
    """Greens turn into gold and orange leaves (Kalos)."""
    r, g, b = c
    if g > r + 6 and g > b + 6:
        l = (r + g + b) / 3
        return (min(255, int(l * 0.9 + 78)), min(255, int(l * 0.72 + 46)), min(255, int(l * 0.35 + 6)))
    return c


def _prism(c):
    """Light, cool and slightly pink: glass and mirrors (Prism Tower)."""
    r, g, b = c
    l = (r + g + b) / 3
    return (min(255, int(l * 0.5 + r * 0.4 + 70)), min(255, int(l * 0.7 + 56)), min(255, int(l * 0.4 + b * 0.5 + 84)))


def _tropical(c):
    """Greens turn vivid and yellowish: sun and jungle (Alola)."""
    r, g, b = c
    if g > r + 6 and g > b + 6:
        l = (r + g + b) / 3
        return (min(255, int(l * 0.6 + r * 0.5 + 8)), min(255, int(g * 1.1 + 14)), max(0, int(b * 0.4)))
    return c


def _sunset(c):
    """A warm orange cast over everything (Alola, late afternoon)."""
    r, g, b = c
    return (min(255, int(r * 0.9 + 52)), min(255, int(g * 0.85 + 26)), int(b * 0.7 + 8))


def _mist(c):
    """Colours washed out toward a cool grey: damp, overcast days (Galar)."""
    r, g, b = c
    return (int(r * 0.85 + 26), int(g * 0.85 + 30), int(b * 0.85 + 22))


def _slate(c):
    """Cold blue-grey metal and stone (Galar towers)."""
    r, g, b = c
    l = (r + g + b) / 3
    return (min(255, int(l * 0.72 + 14)), min(255, int(l * 0.8 + 22)), min(255, int(l * 0.95 + 40)))


TINTS = {"snow": _snow, "ash": _ash, "dusk": _dusk, "crystal": _crystal, "sky": _sky, "autumn": _autumn, "prism": _prism, "tropical": _tropical, "sunset": _sunset, "mist": _mist, "slate": _slate}


class Tileset:
    def __init__(self, src, kind, name, tint=None):
        self.name = name
        d = f"data/tilesets/{kind}/{name}"
        self.tiles = Image.open(src.get(f"{d}/tiles.png")).convert("P")
        self.metatiles = src.get(f"{d}/metatiles.bin").read_bytes()
        self.attrs = src.get(f"{d}/metatile_attributes.bin").read_bytes()
        self.pals = {}
        for i in range(16):
            try:
                self.pals[i] = read_pal(src.get(f"{d}/palettes/{i:02d}.pal"))
            except FileNotFoundError:
                pass
        if tint:
            for i, pal in self.pals.items():
                self.pals[i] = [pal[0]] + [TINTS[tint](c) for c in pal[1:]]

    def count(self):
        return len(self.metatiles) // 16

    def patch(self, first, n, frame):
        """Replace n tiles from tile `first` with the tiles of an animation frame (indexed png, tiles in rows)."""
        cols, fcols = self.tiles.width // 8, frame.width // 8
        dst, src_px = self.tiles.load(), frame.load()
        for k in range(n):
            tx, ty = ((first + k) % cols) * 8, ((first + k) // cols) * 8
            sx, sy = (k % fcols) * 8, (k // fcols) * 8
            for y in range(8):
                for x in range(8):
                    dst[tx + x, ty + y] = src_px[sx + x, sy + y]


_anim_cache = {}


def anim_frames(src, folder):
    key = (str(src.cache), folder)
    if key not in _anim_cache:
        frames, i = [], 0
        while True:
            try:
                frames.append(Image.open(src.get(f"data/tilesets/{folder}/{i}.png")))
            except FileNotFoundError:
                break
            i += 1
        _anim_cache[key] = frames
    return _anim_cache[key]


def write_scene(out, key, layout, src, game, mode, vals, tint=None):
    """Renders one 15 x 10 scene: <key>.png and <key>-top.png (first frame), and when something moves (water, flowers,
    steam, lava) <key>-anim.png and <key>-top-anim.png with FRAMES pictures stacked. Returns its entry for scenes.js."""
    under, over, walk, _ = render(layout, src, mode, game, vals, tint, tick=0)
    under.save(out / "scene" / f"{key}.png")
    over.save(out / "scene" / f"{key}-top.png")
    frames = [(under.tobytes(), over.tobytes())]
    strips = [Image.new("RGBA", (under.width, under.height * FRAMES)) for _ in range(2)]
    strips[0].paste(under, (0, 0))
    strips[1].paste(over, (0, 0))
    for t in range(1, FRAMES):
        u, o, _, _ = render(layout, src, mode, game, vals, tint, tick=t)
        strips[0].paste(u, (0, t * under.height))
        strips[1].paste(o, (0, t * under.height))
        frames.append((u.tobytes(), o.tobytes()))
    entry = {"w": WIN_W, "h": WIN_H, "walk": ["".join(str(c) for c in row) for row in walk], "water": mode == "water"}
    for suffix in ("-anim.png", "-top-anim.png"):
        (out / "scene" / f"{key}{suffix}").unlink(missing_ok=True)
    if any(f != frames[0] for f in frames[1:]):
        strips[0].save(out / "scene" / f"{key}-anim.png")
        strips[1].save(out / "scene" / f"{key}-top-anim.png")
        entry["frames"] = FRAMES
    return entry


def layout_cells(layout, src):
    """The map of a layout as rows of raw map words (metatile id in bits 0-9, collision in bits 10-11)."""
    ents = {l["name"]: l for l in json.load(open(src.get("data/layouts/layouts.json")))["layouts"] if "name" in l}
    lay = ents[layout]
    w, h = lay["width"], lay["height"]
    mapbin = src.get(lay["blockdata_filepath"].rsplit("/", 1)[0] + "/map.bin").read_bytes()
    return lay, [[struct.unpack_from("<H", mapbin, (y * w + x) * 2)[0] for x in range(w)] for y in range(h)]


def render(layout, src, mode, game, vals=None, tint=None, tick=None):
    """Draws a layout (or, with vals, a hand-made grid of map words that uses the tilesets of that layout)."""
    fmt = GAMES[game]
    lay, own = layout_cells(layout, src)
    vals = vals or own
    w, h = len(vals[0]), len(vals)
    prim = Tileset(src, "primary", snake(lay["primary_tileset"].replace("gTileset_", "")), tint)
    sec = Tileset(src, "secondary", snake(lay["secondary_tileset"].replace("gTileset_", "")), tint)
    n_prim = fmt["n_prim"]
    if tick is not None:   # draw the animated tiles as they are at this tick
        for a in ANIMS[game]:
            ts = prim if a["kind"] == "primary" else sec
            if ts.name != a["name"]:
                continue
            frames = anim_frames(src, a["folder"])[:a["cap"]]
            ts.patch(a["first"], a["n"], frames[(tick * a["rate"] + a["off"]) % len(frames)])

    def tile_img(idx, pal, hflip, vflip):
        ts, i = (prim, idx) if idx < n_prim else (sec, idx - n_prim)
        cols = ts.tiles.width // 8
        x, y = (i % cols) * 8, (i // cols) * 8
        t = ts.tiles.crop((x, y, x + 8, y + 8))
        if hflip:
            t = t.transpose(Image.FLIP_LEFT_RIGHT)
        if vflip:
            t = t.transpose(Image.FLIP_TOP_BOTTOM)
        pals = prim.pals if pal < fmt["prim_pals"] else sec.pals
        p = pals.get(pal) or prim.pals.get(0)
        rgba = Image.new("RGBA", (8, 8))
        px, src_px = rgba.load(), t.load()
        for yy in range(8):
            for xx in range(8):
                c = src_px[xx, yy]
                px[xx, yy] = (*p[c], 0 if c == 0 else 255) if c < len(p) else (0, 0, 0, 0)
        return rgba

    cache = {}

    def metatile(mid):
        if mid in cache:
            return cache[mid]
        ts, i = (prim, mid) if mid < n_prim else (sec, mid - n_prim)
        if i >= ts.count():
            cache[mid] = None
            return None
        ents16 = struct.unpack_from("<8H", ts.metatiles, i * 16)
        if fmt["attr_bytes"] == 4:   # FireRed: behaviour in bits 0-8, layer type in bits 29-30
            v = struct.unpack_from("<I", ts.attrs, i * 4)[0]
            behavior, layer_type = v & 0x1FF, (v >> 29) & 3
        else:
            v = struct.unpack_from("<H", ts.attrs, i * 2)[0]
            behavior, layer_type = v & 0xFF, (v >> 12) & 0xF
        under = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        over = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        for layer in range(2):
            target = under if (layer == 0 or layer_type == LAYER_COVERED) else over
            for q in range(4):
                e = ents16[layer * 4 + q]
                t = tile_img(e & 0x3FF, e >> 12, bool(e & 0x400), bool(e & 0x800))
                target.alpha_composite(t, ((q % 2) * 8, (q // 2) * 8))
        cache[mid] = (under, over, behavior)
        return cache[mid]

    under = Image.new("RGBA", (w * 16, h * 16), (0, 0, 0, 255))
    over = Image.new("RGBA", (w * 16, h * 16), (0, 0, 0, 0))
    walk = [[0] * w for _ in range(h)]
    ids = [[0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            v = vals[y][x]
            mid, coll = v & 0x3FF, (v >> 10) & 3
            m = metatile(mid)
            ids[y][x] = mid
            if not m:
                continue
            under.alpha_composite(m[0], (x * 16, y * 16))
            over.alpha_composite(m[1], (x * 16, y * 16))
            walk[y][x] = (1 if m[2] in WATER else 0) if mode == "water" else (1 if coll == 0 and m[2] not in WATER else 0)
    return under, over, walk, ids


def blank(img, x, y):
    """True for a metatile that is mostly pure black: outside the map, nothing to show."""
    raw = img.crop((x * 16, y * 16, x * 16 + 16, y * 16 + 16)).convert("RGB").tobytes()
    return sum(1 for i in range(0, len(raw), 3) if raw[i:i + 3] == bytes(3)) > 100


def best_window(walk, ids, want, void, open_w=60, var_cap=10**6):
    h, w = len(walk), len(walk[0])
    best, where = -1, (0, 0)
    for y0 in range(0, h - WIN_H + 1):
        for x0 in range(0, w - WIN_W + 1):
            cells = [(x, y) for y in range(y0, y0 + WIN_H) for x in range(x0, x0 + WIN_W)]
            ok = sum(walk[y][x] for x, y in cells) / len(cells)
            if ok < 0.3 or any(void[y][x] for x, y in cells):
                continue
            variety = len({ids[y][x] for x, y in cells})
            score = min(variety, var_cap) + open_w * (1 - abs(ok - want))
            if score > best:
                best, where = score, (x0, y0)
    return where, best


def main():
    cache, out, emerald_rev, firered_rev = sys.argv[1:5]
    revs = {"emerald": emerald_rev, "firered": firered_rev}
    out = Path(out)
    (out / "scene").mkdir(parents=True, exist_ok=True)
    scenes = {}
    for region, (game, biomes) in REGIONS.items():
        src = Src(cache, game, revs[game])
        for biome, (layouts, mode, want) in biomes.items():
            key = f"{region}-{biome}"
            pick = None
            for name in layouts:
                try:
                    under, over, walk, ids = render(name, src, mode, game)
                except RuntimeError:
                    raise   # the connection failed: do not go on with half of the files
                except Exception as e:
                    print(f"  {region}-{biome}: {name} failed: {e}")
                    continue
                void = [[blank(under, x, y) for x in range(len(walk[0]))] for y in range(len(walk))]
                # Open ground wanted: a wide, mostly walkable window (the Kanto tower and all of Hoenn keep the first, busier pick).
                if key == "kanto-tower" or region == "hoenn":
                    (x0, y0), score = best_window(walk, ids, want, void)
                else:
                    (x0, y0), score = best_window(walk, ids, want, void, open_w=200, var_cap=20)
                if score > 0 and (pick is None or score > pick[0]):
                    pick = (score, name, under, over, walk, x0, y0)
            if not pick:
                print(f"  {region}-{biome}: no layout")
                continue
            _, name, under, over, walk, x0, y0 = pick
            key = f"{region}-{biome}"
            _, cells = layout_cells(name, src)
            window = [row[x0:x0 + WIN_W] for row in cells[y0:y0 + WIN_H]]
            scenes[key] = write_scene(out, key, name, src, game, mode, window)
            print(f"  {key}: {name} at {x0},{y0}" + (" (animated)" if "frames" in scenes[key] else ""))
    (out / "scenes.js").write_text("window.OWSCENES = " + json.dumps(scenes) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
