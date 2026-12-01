"""Applica le palette JASC di pokeemerald alle icone oggetto (PNG indicizzate a 4 bit).

Uso: python -I make_item_icons.py <cartella_sorgenti> <cartella_uscita> nome=icona[:palette] ...
Per ogni voce legge <icona>.png e <palette>.pal (di default con lo stesso nome dell'icona)
dalla cartella sorgenti e scrive <nome>.png, con il colore 0 trasparente come nel gioco.
"""
import sys
from pathlib import Path

from PIL import Image


def read_pal(path):
    lines = path.read_text(encoding="ascii").split()
    if lines[0] != "JASC-PAL":
        raise ValueError(f"{path}: non è una palette JASC")
    count = int(lines[2])
    nums = list(map(int, lines[3:3 + count * 3]))
    return [tuple(nums[i:i + 3]) for i in range(0, len(nums), 3)]


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for pair in sys.argv[3:]:
        key, spec = pair.split("=", 1)
        stem, _, pal_name = spec.partition(":")
        img = Image.open(src / f"{stem}.png")
        if img.mode != "P":
            raise ValueError(f"{stem}.png non è indicizzata")
        pal = read_pal(src / f"{pal_name or stem}.pal")
        idx = img.load()
        w, h = img.size
        rgba = Image.new("RGBA", (w, h))
        px = rgba.load()
        for y in range(h):
            for x in range(w):
                i = idx[x, y]
                r, g, b = pal[i] if i < len(pal) else (0, 0, 0)
                px[x, y] = (r, g, b, 0 if i == 0 else 255)
        rgba.save(out / f"{key}.png")
        print(f"{key}: {w}x{h}")


if __name__ == "__main__":
    main()
