"""Hand-drawn expedition places, built from Emerald's metatiles (for the regions without a pokefirered/pokeemerald map).

Every place is a 15 x 10 text picture in tools/places/<region>.py. Each character is a brush: a metatile id of the
tileset of the place plus whether it blocks walking (the ids come from real maps, see tile_sheet.py). Outputs are
the same as make_overworld.py: <out>/scene/<region>-<biome>.png, -top.png and the walkable grid in scenes.js.

Usage: make_places.py <cache_dir> <out_dir> <pokeemerald_rev>
"""
import importlib.util
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_overworld as m  # noqa: E402

PLACES = Path(__file__).resolve().parent / "places"


def load(region):
    spec = importlib.util.spec_from_file_location("places_" + region, PLACES / f"{region}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.PLACES


# Objects of several cells: a piece of one must never be left without the rest (cut trees, rocks...).
OBJECTS = ["ab/cd", "zZ/yY", "mn/oq", "pp/pp"]


def check_whole(place):
    rows = place["rows"]
    for obj in OBJECTS:
        shape = obj.split("/")
        h, w = len(shape), len(shape[0])
        used = set()
        for y in range(len(rows) - h + 1):
            for x in range(len(rows[0]) - w + 1):
                if all(rows[y + j][x + i] == shape[j][i] for j in range(h) for i in range(w)):
                    used |= {(y + j, x + i) for j in range(h) for i in range(w)}
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch in obj.replace("/", "") and (y, x) not in used:
                    # a character shared with another object (e.g. letters used by different tilesets) is only a problem
                    # when it belongs to this brush set
                    brush = place["brush"].get(ch)
                    owner = {"ab/cd": (468, 469, 470, 471, 476, 477), "zZ/yY": (344, 345, 336, 337), "mn/oq": (373, 374, 381, 382), "pp/pp": (750,)}[obj]
                    assert not brush or brush[0] not in owner, f"{place['name']}: cut {obj} at row {y}, col {x}"


def build(place, src):
    """Rows of raw map words (id | collision << 10) from the picture and its brushes."""
    brush = place["brush"]
    rows = place["rows"]
    assert len(rows) == m.WIN_H and all(len(r) == m.WIN_W for r in rows), place["name"]
    vals = []
    for r in rows:
        out = []
        for ch in r:
            mid, coll = brush[ch]
            out.append(mid | (coll << 10))
        vals.append(out)
    check_whole(place)
    # Stamps: (x, y, sx, sy, w, h) copies a block of the place's own source layout (islands, ponds, cliffs).
    if place.get("stamps"):
        _, cells = m.layout_cells(place["tilesets"], src)
        for x, y, sx, sy, w, h in place["stamps"]:
            for j in range(h):
                for i in range(w):
                    vals[y + j][x + i] = cells[sy + j][sx + i]
    return vals


def main():
    cache, out, rev = sys.argv[1:4]
    src = m.Src(cache, "emerald", rev)
    out = Path(out)
    (out / "scene").mkdir(parents=True, exist_ok=True)
    js = out / "scenes.js"
    scenes = json.loads(re.search(r"= (.*);", js.read_text(encoding="utf-8")).group(1)) if js.exists() else {}
    for region in sorted(p.stem for p in PLACES.glob("*.py")):
        for biome, place in load(region).items():
            vals = build(place, src)
            key = f"{region}-{biome}"
            scenes[key] = m.write_scene(out, key, place["tilesets"], src, "emerald", place.get("mode", "land"), vals, place.get("tint"))
            print(f"  {key}: {place['name']}" + (" (animated)" if "frames" in scenes[key] else ""))
    js.write_text("window.OWSCENES = " + json.dumps(scenes) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
