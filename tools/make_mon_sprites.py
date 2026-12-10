"""Pokémon sprites from pokeemerald-expansion: two-frame fronts (normal and shiny), backs, icons, overworld strips.

Usage: python -I make_mon_sprites.py <cache_dir> <sprites_dir> <expansion_commit> [--emerald-only]
(called by tools/fetch_sprites.py)

Downloads (once, into the cache) the game's indexed PNGs and JASC palettes and writes:
  normal/<key>.png, shiny/<key>.png     64x128 front: frame 0 on top, frame 1 below
  back/<key>.png, back-shiny/<key>.png  64x64 back view (player side of the battles)
  icons/<key>.png                       32x64 menu icon (two frames)
  ow/<key>.png, ow-shiny/<key>.png      overworld walking strip (frames of 32x32, or 64x64 for big species)
  anims.js                              window.ANIMS = {key: [[frame, duration in 1/60 s], ...]}
The key is the national number (1-1025) or "number-form": Unown (201-a ... 201-z, 201-em, 201-qm),
Deoxys (386-speed) and Castform (351-sunny, 351-rainy, 351-snowy).
For species 1-386 the original Game Boy Advance artwork (the files ending in _gba) is used when there is one,
which is the artwork of Pokémon Emerald. With --emerald-only nothing else is used and no overworld strips are made.
The sprites are (c) Nintendo / Creatures Inc. / GAME FREAK inc.: they stay out of git.
"""
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))   # -I leaves the script folder out of the path
import expansion as X  # noqa: E402
from palette import paint, read_pal  # noqa: E402


def fetch_all(src, paths):
    def get(p):
        dst = src.cache / p
        if dst.exists():
            return p, True
        dst.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(src.base + p, timeout=60) as r:
                data = r.read()
        except Exception:
            return p, False
        dst.write_bytes(data)
        return p, True

    with ThreadPoolExecutor(16) as ex:
        return {p: ok for p, ok in ex.map(get, sorted(set(paths)))}


def two_frames(img):
    """64x64 or 64x128 front -> 64x128 sheet (a single frame is repeated)."""
    if img.height >= 128:
        return img.crop((0, 0, 64, 128))
    sheet = Image.new(img.mode, (64, 128))
    if img.mode == "P":
        sheet.putpalette(img.getpalette())
    sheet.paste(img, (0, 0))
    sheet.paste(img, (0, 64))
    return sheet


def main():
    cache, out, rev = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    emerald_only = "--emerald-only" in sys.argv
    src = X.Source(cache, rev)
    for d in ("normal", "shiny", "icons", "back", "back-shiny", "ow", "ow-shiny", "fx"):
        (out / d).mkdir(parents=True, exist_ok=True)

    species = X.parse_species(src)
    gfx = X.graphics_paths(src)
    top = 386 if emerald_only else X.MAX_SPECIES

    # Entries: key -> (species number, graphics symbol, icon palette index, animation frames).
    inv = {v: k for k, v in X.national_dex(src).items()}
    camel = lambda n: "".join(w.title() for w in inv[n].split("_"))
    entries = {}
    for n in range(1, top + 1):
        info = species.get(n, {})
        sym = info.get("front")
        if sym not in gfx:        # species written with C macros: look for the graphics by the species name
            c = camel(n)
            sym = next((k for k in (c, c + "Normal", c + "A", c + "Meadow", c + "Natural", c + "Teal", c + "Meteor",
                                    c + "Red") if k in gfx and "front" in gfx[k]), None)
        if sym:
            entries[str(n)] = (n, sym, info.get("icon_pal", 0), info.get("frames", []))
    if len(entries) < top - 15:
        raise SystemExit(f"only {len(entries)} species found: the expansion layout may have changed")
    forms = {k: v for k, v in X.FORM_SYMBOLS.items()}
    for key, sym in forms.items():
        n = int(key.split("-")[0])
        if sym in gfx and n <= top:
            base = species.get(n, {})
            entries[key] = (n, sym, base.get("icon_pal", 0), base.get("frames", []))
    # Unown, Castform and Deoxys: the plain form needs its own graphics symbol too.
    for n, sym in ((201, "UnownA"), (351, "CastformNormal"), (386, "DeoxysNormal")):
        if sym in gfx and str(n) in entries:
            entries[str(n)] = (n, sym, entries[str(n)][2], entries[str(n)][3])

    need = [p for p in (
        f"graphics/pokemon/icon_palettes/pal{i}.pal" for i in range(6))]
    shared = {}                                    # symbol -> kind -> path chosen
    for key, (n, sym, _, _) in entries.items():
        g = gfx[sym]
        base = {}                  # kinds the form's symbol lacks come from the species' other symbols
        for k in [camel(n)] + [k for k in gfx if k.startswith(camel(n))] if not sym.startswith("Unown") else ["Unown"]:
            for kind, paths in gfx.get(k, {}).items():
                base.setdefault(kind, paths)
        pick = {}
        for kind in X.KINDS.values():
            paths = g.get(kind) or base.get(kind)
            if emerald_only and kind in ("ow", "ow_pal", "ow_shiny"):
                continue
            if kind == "front":
                # the animated two-frame sheet when there is one (anim_front*.png), else the single front
                anim = [p for p in (paths or []) if "anim_front" in p]
                paths = anim or paths
            pick[kind] = X.pick_gba(paths)
        shared[key] = pick
        need += [p for p in pick.values() if p]
    ok = fetch_all(src, need)
    icon_pals = [read_pal(src.cache / f"graphics/pokemon/icon_palettes/pal{i}.pal") for i in range(6)]

    anims, missing = {}, []
    for key, (n, sym, ipal, frames) in entries.items():
        pk = shared[key]
        fr, pal = pk.get("front"), pk.get("pal")
        if not (fr and ok.get(fr) and pal and ok.get(pal)):
            missing.append(key)
            continue
        img = Image.open(src.cache / fr)
        if img.height >= 128 and img.crop((0, 64, 64, 128)).getbbox() is None:
            img = img.crop((0, 0, 64, 64))     # empty second frame (Unown, Spinda, Castform): single frame
        sheet = two_frames(img)
        paint(sheet, read_pal(src.cache / pal)).save(out / "normal" / f"{key}.png")
        shiny = pk.get("shiny")
        has_shiny = bool(shiny and ok.get(shiny))
        if has_shiny:
            paint(sheet, read_pal(src.cache / shiny)).save(out / "shiny" / f"{key}.png")
        back = pk.get("back")
        if back and ok.get(back):
            bimg = Image.open(src.cache / back)
            paint(bimg, read_pal(src.cache / pal)).save(out / "back" / f"{key}.png")
            if has_shiny:
                paint(bimg, read_pal(src.cache / shiny)).save(out / "back-shiny" / f"{key}.png")
        else:
            missing.append(key + " (back)")
        icon = pk.get("icon")
        if icon and ok.get(icon):
            ic = Image.open(src.cache / icon).crop((0, 0, 32, 64))
            paint(ic, icon_pals[min(ipal, 5)]).save(out / "icons" / f"{key}.png")
        else:
            missing.append(key + " (icon)")
        ow, ow_pal, ow_shiny = pk.get("ow"), pk.get("ow_pal"), pk.get("ow_shiny")
        if ow and ok.get(ow) and ow_pal and ok.get(ow_pal):
            oimg = Image.open(src.cache / ow)
            paint(oimg, read_pal(src.cache / ow_pal)).save(out / "ow" / f"{key}.png")
            if ow_shiny and ok.get(ow_shiny):
                paint(oimg, read_pal(src.cache / ow_shiny)).save(out / "ow-shiny" / f"{key}.png")
        if img.height >= 128 and frames:
            anims[key] = frames

    # UI graphics: the "Z" of the Sleep status animation, the party's SLP tag and Brendan's bag
    # (first frame of the Bag menu). Palette in the PNG or in a .pal file; colour 0 transparent.
    fx = {"z": ("graphics/battle_anims/sprites/letter_z.png", None, None),
          "slp": ("graphics/interface/status_icons.png", (0, 16, 32, 24), None),   # 3rd 8-px tag
          "bag": ("graphics/bag/bag_male.png", (0, 0, 64, 64), "graphics/bag/bag.pal"),
          "up": ("graphics/interface/scroll_indicator.png", (0, 16, 16, 32), None)}     # the "^" arrow of the menus
    # Coloured type tags (32x12) from menu_info.png: PokeAPI type id -> (row, column) in the grid.
    type_cells = {1: (0, 0), 10: (0, 1), 11: (0, 2), 12: (0, 3), 13: (1, 0), 6: (1, 1), 5: (1, 2), 15: (1, 3),
                  3: (2, 0), 2: (2, 1), 8: (2, 2), 7: (2, 3), 4: (3, 0), 14: (3, 1), 9: (3, 2), 17: (3, 3), 16: (4, 0)}
    for tid, (r, c) in type_cells.items():
        fx[f"type-{tid}"] = ("graphics/interface/menu_info.png", (c * 32, 16 + r * 16, c * 32 + 32, 28 + r * 16), None)
    fx["type-18"] = ("graphics/interface/menu_info.png", (32, 0, 64, 12), None)   # Fairy sits on its own in the first row
    ok = fetch_all(src, [p for p, _, _ in fx.values()] + [q for _, _, q in fx.values() if q])
    for key, (path, box, pal_path) in fx.items():
        if not ok.get(path) or (pal_path and not ok.get(pal_path)):
            missing.append(key)
            continue
        img = Image.open(src.cache / path)
        if pal_path:
            pal = read_pal(src.cache / pal_path)
        else:
            raw_pal = img.getpalette()
            pal = [tuple(raw_pal[i:i + 3]) for i in range(0, 48, 3)]
        img = img.crop(box) if box else img
        rgba = paint(img, pal)
        (rgba.crop(rgba.getbbox()) if key == "bag" else rgba).save(out / "fx" / f"{key}.png")   # bag without empty borders

    (out / "anims.js").write_text("window.ANIMS = " + json.dumps(anims, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"entries: {len(entries)}, animated: {len(anims)}, missing: {missing or 'none'}")


if __name__ == "__main__":
    main()
