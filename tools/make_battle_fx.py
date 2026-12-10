"""Particles for the move animations of the battles: <out>/fx/anim/<name>.png and <out>/fx/anim.js.

The sprites come from pokeemerald-expansion (graphics/battle_anims/sprites), downloaded to your own machine and never
stored in the repository. Each one is a vertical strip of square frames (or one frame wider than tall); index 0 of the
palette becomes transparent. anim.js says how many frames each strip has: window.FXSHEETS = {name: {w, h, n}}.

Usage: make_battle_fx.py <cache_dir> <out_dir> <pokeemerald_expansion_rev>
"""
import json
import sys
import urllib.request
from pathlib import Path

from PIL import Image

# name used by the app -> file in graphics/battle_anims/sprites
SHEETS = {
    "impact": "impact", "hit": "hit", "slash": "slash", "scratch": "scratch", "teeth": "teeth",
    "fists": "hands_and_feet", "gust": "gust", "feather": "white_feather", "poison": "poison_bubble",
    "sand": "mud_sand_0", "rocks": "rocks", "needle": "needle", "shadow": "shadow_ball", "spirit": "ghostly_spirit",
    "metal": "metal_ball", "ember": "small_ember", "fire": "fire", "water": "water_orb", "bubble": "bubble",
    "leaf": "leaf", "razor": "razor_leaf", "spark": "spark_0", "bolt": "lightning", "psy": "pink_orb",
    "spiral": "spiral", "ice": "ice_crystals_0", "dragon": "dragon_pulse", "dark": "purple_scratch",
    "heart": "pink_heart_2", "sparkle": "sparkle_1", "arrows": "arrows", "zzz": "snore_z", "sword": "sword_new",
    "orb": "energy_ball", "jet": "hydro_pump", "beam": "straight_beam", "bigbeam": "beam", "sun": "sunlight",
    "stone": "stone_edge", "icicle": "icicle_spear", "fang": "fang_attack", "claws": "claw_slash",
    "punch": "punch_impact", "star": "blue_star", "heal": "green_sparkle",
}


def main():
    cache, out, rev = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    base = f"https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/{rev}/graphics/battle_anims/sprites/"
    dst = out / "fx" / "anim"
    dst.mkdir(parents=True, exist_ok=True)
    sheets = {}
    for name, src in SHEETS.items():
        f = cache / f"battle-anims-{rev[:12]}" / (src + ".png")
        try:
            if not f.exists():
                f.parent.mkdir(parents=True, exist_ok=True)
                with urllib.request.urlopen(base + src + ".png", timeout=60) as r:
                    f.write_bytes(r.read())
            im = Image.open(f)
            rgba = im.convert("RGBA")
            if im.mode == "P":
                px, idx = rgba.load(), im.load()
                for y in range(im.height):
                    for x in range(im.width):
                        if idx[x, y] == 0:
                            px[x, y] = (0, 0, 0, 0)
            rgba.save(dst / (name + ".png"))
            fh = im.width if im.height >= im.width else im.height
            sheets[name] = {"w": im.width, "h": fh, "n": max(1, im.height // fh)}
        except Exception as e:  # a missing particle only means that move shows no particle
            print(f"  no particle {name}: {e}")
    (out / "fx" / "anim.js").write_text("window.FXSHEETS = " + json.dumps(sheets, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"Battle particles: {len(sheets)}")


if __name__ == "__main__":
    main()
