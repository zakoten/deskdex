"""Pokémon sprites from pret/pokeemerald: two-frame fronts (normal and shiny), two-frame icons and timings.

Usage: python -I make_mon_sprites.py <cache_dir> <sprites_dir> <pokeemerald_commit>  (called by tools/fetch_sprites.py)

Downloads (once, into the cache) the game's indexed PNGs and JASC palettes and writes:
  normal/<key>.png, shiny/<key>.png  64x128 front: frame 0 on top, frame 1 below
  icons/<key>.png                    32x64 icon with the menu palette
back/<key>.png, back-shiny/<key>.png  64x64 back view (player side of the battles)
  anims.js                           window.ANIMS = {key: [[frame, duration in 1/60 s], ...]}
The key is the national number (1-386) or "number-form": Unown (201-a … 201-z, 201-em, 201-qm),
Deoxys (386-speed) and Castform (351-sunny, 351-rainy, 351-snowy).
The sprites are (c) Nintendo / Creatures Inc. / GAME FREAK inc.: they stay out of git.
"""
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))   # -I leaves the script folder out of the path
from palette import paint, read_pal  # noqa: E402

RAW = "https://raw.githubusercontent.com/pret/pokeemerald/{rev}/"   # the commit comes from fetch_sprites.py
UNOWN = [chr(c) for c in range(ord("a"), ord("z") + 1)] + ["exclamation_mark", "question_mark"]
UNOWN_KEY = {"exclamation_mark": "em", "question_mark": "qm"}
CASTFORM = ["sunny", "rainy", "snowy"]


def fetch_all(cache, paths):
    def get(p):
        dst = cache / p
        if dst.exists():
            return p, True
        dst.parent.mkdir(parents=True, exist_ok=True)
        try:
            with urllib.request.urlopen(RAW + p, timeout=60) as r:
                data = r.read()
        except Exception:
            return p, False
        dst.write_bytes(data)
        return p, True

    with ThreadPoolExecutor(16) as ex:
        return {p: ok for p, ok in ex.map(get, paths)}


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
    global RAW
    cache, out = Path(sys.argv[1]), Path(sys.argv[2])
    RAW = RAW.format(rev=sys.argv[3])
    for d in ("normal", "shiny", "icons", "back", "back-shiny"):
        (out / d).mkdir(parents=True, exist_ok=True)

    head = ["include/constants/pokedex.h", "src/data/pokemon_graphics/front_pic_anims.h", "src/pokemon_icon.c"]
    head += [f"graphics/pokemon/icon_palettes/icon_palette_{i}.pal" for i in range(3)]
    ok = fetch_all(cache, head)
    if not all(ok.values()):
        raise SystemExit("download failed: " + ", ".join(p for p, v in ok.items() if not v))

    # National order -> constant name (NATIONAL_DEX_BULBASAUR -> BULBASAUR).
    dex_h = (cache / head[0]).read_text(encoding="utf-8")
    names = re.findall(r"^\s*NATIONAL_DEX_(\w+)\s*,", dex_h, re.M)
    names = [n for n in names if n != "NONE"][:386]
    if len(names) != 386:
        raise SystemExit(f"pokedex.h: found {len(names)} species instead of 386")

    icon_c = (cache / head[2]).read_text(encoding="utf-8")
    pal_idx = {m[0]: int(m[1]) for m in re.findall(r"\[SPECIES_(\w+)\]\s*=\s*(\d)\s*,", icon_c)}
    icon_pals = [read_pal(cache / f"graphics/pokemon/icon_palettes/icon_palette_{i}.pal") for i in range(3)]

    # Timings: sAnim_X_N = ANIMCMD_FRAME sequence; sAnims_X = list; species table -> sAnims_X.
    anim_h = (cache / head[1]).read_text(encoding="utf-8")
    seqs = {}
    for name, body in re.findall(r"sAnim_(\w+)\[\]\s*=\s*\{(.*?)\};", anim_h, re.S):
        seqs[name] = [[int(a), int(b)] for a, b in re.findall(r"ANIMCMD_FRAME\((\d+),\s*(\d+)", body)]
    lists = {n: re.findall(r"sAnim_(\w+)", body)
             for n, body in re.findall(r"sAnims_(\w+)\[\]\s*=\s*\{(.*?)\};", anim_h, re.S)}
    table = dict(re.findall(r"\[SPECIES_(\w+)\]\s*=\s*sAnims_(\w+)", anim_h))

    def seq_for(const):
        # SINGLE_ANIMATION(X) defines sAnims_X = {sAnim_GeneralFrame0, sAnim_X_1}: the second one counts.
        name = table.get(const, "")
        lst = lists.get(name) or ["GeneralFrame0", name + "_1"]
        return seqs.get(lst[1] if len(lst) > 1 else "", [])

    # Entries: (key, front folder, palette folder, icon, constant for timings/icon palette, frame).
    entries = []
    for num, const in enumerate(names, 1):
        folder = "graphics/pokemon/" + const.lower()
        if const == "UNOWN":
            for f in UNOWN:
                k = UNOWN_KEY.get(f, f)
                c = "UNOWN" if f == "a" else "UNOWN_" + ("EMARK" if f == "exclamation_mark" else "QMARK" if f == "question_mark" else f.upper())
                entries.append((f"{num}-{k}", f"{folder}/{f}", folder, f"{folder}/{f}/icon.png", c, None))
        elif const == "CASTFORM":
            for f in ["normal"] + CASTFORM:
                key = str(num) if f == "normal" else f"{num}-{f}"
                entries.append((key, f"{folder}/{f}", f"{folder}/{f}", f"{folder}/icon.png", const, None))
        elif const == "DEOXYS":
            entries.append((str(num), folder, folder, f"{folder}/icon.png", const, 0))
            entries.append((f"{num}-speed", folder, folder, f"{folder}/icon_speed.png", const, 1))
        else:
            entries.append((str(num), folder, folder, f"{folder}/icon.png", const, None))

    need = set()
    for _, front, pal, icon, _, _ in entries:
        need |= {f"{front}/anim_front.png", f"{front}/front.png", f"{pal}/normal.pal", f"{pal}/shiny.pal", icon,
                 f"{front}/back.png", f"{pal}/back.png"}
    ok = fetch_all(cache, sorted(need))

    anims, missing = {}, []
    for key, front, pal, icon, const, only in entries:
        src = f"{front}/anim_front.png" if ok.get(f"{front}/anim_front.png") else f"{front}/front.png"
        if not ok.get(src) or not ok.get(f"{pal}/normal.pal"):
            missing.append(key)
            continue
        img = Image.open(cache / src)
        if only is not None:            # Deoxys: frame 0 Normal form, frame 1 Speed form
            img = img.crop((0, 64 * only, 64, 64 * only + 64))
        elif img.height >= 128 and img.crop((0, 64, 64, 128)).getbbox() is None:
            img = img.crop((0, 0, 64, 64))  # empty second frame (Unown, Spinda, Castform): single frame
        sheet = two_frames(img)
        paint(sheet, read_pal(cache / f"{pal}/normal.pal")).save(out / "normal" / f"{key}.png")
        if ok.get(f"{pal}/shiny.pal"):
            paint(sheet, read_pal(cache / f"{pal}/shiny.pal")).save(out / "shiny" / f"{key}.png")
        # Back sprite (64x64, for the player's side of the type battle); forms without their own use the species'.
        back = next((b for b in (f"{front}/back.png", f"{pal}/back.png") if ok.get(b)), None)
        if back:
            bimg = Image.open(cache / back)
            paint(bimg, read_pal(cache / f"{pal}/normal.pal")).save(out / "back" / f"{key}.png")
            if ok.get(f"{pal}/shiny.pal"):
                paint(bimg, read_pal(cache / f"{pal}/shiny.pal")).save(out / "back-shiny" / f"{key}.png")
        else:
            missing.append(key + " (back)")
        if ok.get(icon):
            ic = Image.open(cache / icon)
            paint(ic.crop((0, 0, 32, 64)), icon_pals[pal_idx.get(const, pal_idx.get(const.split("_")[0], 0))]).save(out / "icons" / f"{key}.png")
        else:
            missing.append(key + " (icon)")
        if only is None and img.height >= 128:
            s = seq_for(const)
            if s:
                anims[key] = s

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
    ok = fetch_all(cache, [p for p, _, _ in fx.values()] + [q for _, _, q in fx.values() if q])
    (out / "fx").mkdir(exist_ok=True)
    for key, (path, box, pal_path) in fx.items():
        if not ok.get(path) or (pal_path and not ok.get(pal_path)):
            missing.append(key)
            continue
        img = Image.open(cache / path)
        if pal_path:
            pal = read_pal(cache / pal_path)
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
