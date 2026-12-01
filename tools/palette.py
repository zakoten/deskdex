"""Shared helpers for pokeemerald's indexed graphics: JASC palettes and 4-bit indexed PNGs."""
from PIL import Image


def read_pal(path):
    """Read a JASC-PAL file into a list of (r, g, b)."""
    words = path.read_text(encoding="ascii").split()
    if words[0] != "JASC-PAL":
        raise ValueError(f"{path}: not a JASC palette")
    count = int(words[2])
    nums = list(map(int, words[3:3 + count * 3]))
    return [tuple(nums[i:i + 3]) for i in range(0, len(nums), 3)]


def paint(img, pal):
    """Indexed PNG + palette -> RGBA, colour 0 transparent as in the game."""
    if img.mode != "P":
        raise ValueError("image is not indexed")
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
