"""Apply pokeemerald's JASC palettes to the item icons (4-bit indexed PNGs).

Usage: python -I make_item_icons.py <source_dir> <output_dir> name=icon[:palette] ...
For each entry it reads <icon>.png and <palette>.pal (by default with the icon's name) from the
source folder and writes <name>.png, with colour 0 transparent as in the game.
"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))   # -I leaves the script folder out of the path
from palette import paint, read_pal  # noqa: E402


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for pair in sys.argv[3:]:
        key, spec = pair.split("=", 1)
        stem, _, pal_name = spec.partition(":")
        rgba = paint(Image.open(src / f"{stem}.png"), read_pal(src / f"{pal_name or stem}.pal"))
        rgba.save(out / f"{key}.png")
        print(f"{key}: {rgba.width}x{rgba.height}")


if __name__ == "__main__":
    main()
