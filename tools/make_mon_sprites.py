"""Sprite dei Pokémon da pret/pokeemerald: fronte a 2 frame (normale e shiny), icone a 2 frame e tempi.

Uso: python -I make_mon_sprites.py <cartella_cache> <cartella_sprites>  (di solito lo chiama tools/fetch_sprites.py)

Scarica (una volta sola, nella cache) i PNG indicizzati e le palette JASC del gioco e scrive:
  normal/<chiave>.png, shiny/<chiave>.png  fronte 64x128: frame 0 sopra, frame 1 sotto
  icons/<chiave>.png                       icona 32x64 con la palette del menu
  anims.js                                 window.ANIMS = {chiave: [[frame, durata in 1/60 s], ...]}
La chiave è il numero nazionale (1-386) oppure "numero-forma": Unown (201-a … 201-z, 201-em, 201-qm),
Deoxys (386-speed) e Castform (351-sunny, 351-rainy, 351-snowy).
Gli sprite sono (c) Nintendo / Creatures Inc. / GAME FREAK inc.: restano fuori da git.
"""
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

EMERALD_REV = "3dfc6a03000c10c66923850a0e8b38539349a284"   # commit bloccato, uguale a fetch_sprites.py
RAW = f"https://raw.githubusercontent.com/pret/pokeemerald/{EMERALD_REV}/"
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


def read_pal(path):
    w = path.read_text(encoding="ascii").split()
    if w[0] != "JASC-PAL":
        raise ValueError(f"{path}: non è una palette JASC")
    n = int(w[2])
    nums = list(map(int, w[3:3 + n * 3]))
    return [tuple(nums[i:i + 3]) for i in range(0, len(nums), 3)]


def paint(img, pal):
    """PNG indicizzata + palette -> RGBA, colore 0 trasparente come nel gioco."""
    if img.mode != "P":
        raise ValueError("immagine non indicizzata")
    idx = img.load()
    w, h = img.size
    out = Image.new("RGBA", (w, h))
    px = out.load()
    for y in range(h):
        for x in range(w):
            i = idx[x, y]
            r, g, b = pal[i] if i < len(pal) else (0, 0, 0)
            px[x, y] = (r, g, b, 0 if i == 0 else 255)
    return out


def two_frames(img):
    """Fronte 64x64 o 64x128 -> foglio 64x128 (se c'è un solo frame lo ripete)."""
    if img.height >= 128:
        return img.crop((0, 0, 64, 128))
    sheet = Image.new(img.mode, (64, 128))
    if img.mode == "P":
        sheet.putpalette(img.getpalette())
    sheet.paste(img, (0, 0))
    sheet.paste(img, (0, 64))
    return sheet


def main():
    cache, out = Path(sys.argv[1]), Path(sys.argv[2])
    for d in ("normal", "shiny", "icons"):
        (out / d).mkdir(parents=True, exist_ok=True)

    head = ["include/constants/pokedex.h", "src/data/pokemon_graphics/front_pic_anims.h", "src/pokemon_icon.c"]
    head += [f"graphics/pokemon/icon_palettes/icon_palette_{i}.pal" for i in range(3)]
    ok = fetch_all(cache, head)
    if not all(ok.values()):
        raise SystemExit("download non riuscito: " + ", ".join(p for p, v in ok.items() if not v))

    # Ordine nazionale -> nome della costante (NATIONAL_DEX_BULBASAUR -> BULBASAUR).
    dex_h = (cache / head[0]).read_text(encoding="utf-8")
    names = re.findall(r"^\s*NATIONAL_DEX_(\w+)\s*,", dex_h, re.M)
    names = [n for n in names if n != "NONE"][:386]
    if len(names) != 386:
        raise SystemExit(f"pokedex.h: trovate {len(names)} specie invece di 386")

    icon_c = (cache / head[2]).read_text(encoding="utf-8")
    pal_idx = {m[0]: int(m[1]) for m in re.findall(r"\[SPECIES_(\w+)\]\s*=\s*(\d)\s*,", icon_c)}
    icon_pals = [read_pal(cache / f"graphics/pokemon/icon_palettes/icon_palette_{i}.pal") for i in range(3)]

    # Tempi: sAnim_X_N = sequenza di ANIMCMD_FRAME; sAnims_X = elenco; tabella specie -> sAnims_X.
    anim_h = (cache / head[1]).read_text(encoding="utf-8")
    seqs = {}
    for name, body in re.findall(r"sAnim_(\w+)\[\]\s*=\s*\{(.*?)\};", anim_h, re.S):
        seqs[name] = [[int(a), int(b)] for a, b in re.findall(r"ANIMCMD_FRAME\((\d+),\s*(\d+)", body)]
    lists = {n: re.findall(r"sAnim_(\w+)", body)
             for n, body in re.findall(r"sAnims_(\w+)\[\]\s*=\s*\{(.*?)\};", anim_h, re.S)}
    table = dict(re.findall(r"\[SPECIES_(\w+)\]\s*=\s*sAnims_(\w+)", anim_h))

    def seq_for(const):
        # SINGLE_ANIMATION(X) definisce sAnims_X = {sAnim_GeneralFrame0, sAnim_X_1}: conta il secondo.
        name = table.get(const, "")
        lst = lists.get(name) or ["GeneralFrame0", name + "_1"]
        return seqs.get(lst[1] if len(lst) > 1 else "", [])

    # Elenco delle voci: (chiave, cartella fronte, cartella palette, icona, costante per tempi/palette icona, frame).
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
        need |= {f"{front}/anim_front.png", f"{front}/front.png", f"{pal}/normal.pal", f"{pal}/shiny.pal", icon}
    ok = fetch_all(cache, sorted(need))

    anims, missing = {}, []
    for key, front, pal, icon, const, only in entries:
        src = f"{front}/anim_front.png" if ok.get(f"{front}/anim_front.png") else f"{front}/front.png"
        if not ok.get(src) or not ok.get(f"{pal}/normal.pal"):
            missing.append(key)
            continue
        img = Image.open(cache / src)
        if only is not None:            # Deoxys: frame 0 forma Normale, frame 1 forma Velocità
            img = img.crop((0, 64 * only, 64, 64 * only + 64))
        elif img.height >= 128 and img.crop((0, 64, 64, 128)).getbbox() is None:
            img = img.crop((0, 0, 64, 64))  # secondo frame vuoto (Unown, Spinda, Castform): frame unico
        sheet = two_frames(img)
        paint(sheet, read_pal(cache / f"{pal}/normal.pal")).save(out / "normal" / f"{key}.png")
        if ok.get(f"{pal}/shiny.pal"):
            paint(sheet, read_pal(cache / f"{pal}/shiny.pal")).save(out / "shiny" / f"{key}.png")
        if ok.get(icon):
            ic = Image.open(cache / icon)
            paint(ic.crop((0, 0, 32, 64)), icon_pals[pal_idx.get(const, pal_idx.get(const.split("_")[0], 0))]).save(out / "icons" / f"{key}.png")
        else:
            missing.append(key + " (icona)")
        if only is None and img.height >= 128:
            s = seq_for(const)
            if s:
                anims[key] = s

    # Grafiche dell'interfaccia: la "Z" dell'animazione di stato Sonno, l'etichetta SLP della squadra
    # e lo zaino di Brendan (primo frame del menu Borsa). Palette nel PNG o in un file .pal; colore 0 trasparente.
    fx = {"z": ("graphics/battle_anims/sprites/letter_z.png", None, None),
          "slp": ("graphics/interface/status_icons.png", (0, 16, 32, 24), None),   # 3a etichetta da 8 px
          "bag": ("graphics/bag/bag_male.png", (0, 0, 64, 64), "graphics/bag/bag.pal"),
          "up": ("graphics/interface/scroll_indicator.png", (0, 16, 16, 32), None)}     # freccia "^" dei menu
    # Etichette colorate dei tipi (32x12) da menu_info.png: id tipo di PokeAPI -> (riga, colonna) nella griglia.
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
        (rgba.crop(rgba.getbbox()) if key == "bag" else rgba).save(out / "fx" / f"{key}.png")   # zaino senza bordi vuoti

    import json
    (out / "anims.js").write_text("window.ANIMS = " + json.dumps(anims, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"voci: {len(entries)}, animate: {len(anims)}, mancanti: {missing or 'nessuna'}")


if __name__ == "__main__":
    main()
