"""Download sprites, icons and species data (Gen III, Pokémon Emerald) to this computer.

Usage: python tools/fetch_sprites.py

Works on Windows, macOS and Linux; needs Python 3 with Pillow (pip install pillow).
Sources:
  - graphics: https://github.com/pret/pokeemerald (the Pokémon Emerald decompilation)
  - names, rarity, evolutions and types: https://github.com/PokeAPI/pokeapi (CSV files in data/v2/csv)
The output goes to web/sprites/ and the downloads stay in cache/: both folders are ignored by git.
The sprites are (c) Nintendo / Creatures Inc. / GAME FREAK inc. and are NOT part of this project.
"""
import csv
import io
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "web" / "sprites"
CACHE = ROOT / "cache"
# Pinned versions: the same commit is always downloaded, so an upstream change cannot break this script.
# To update them: git ls-remote https://github.com/PokeAPI/pokeapi refs/heads/master (same for pokeemerald),
# then run this script again (each revision has its own cache folder).
POKEAPI_REV = "de6760be38b60a3024f1d9054330ff265f0dc619"
EMERALD_REV = "3dfc6a03000c10c66923850a0e8b38539349a284"
POKEAPI_CSV = f"https://raw.githubusercontent.com/PokeAPI/pokeapi/{POKEAPI_REV}/data/v2/csv/"
EMERALD_ITEMS = f"https://raw.githubusercontent.com/pret/pokeemerald/{EMERALD_REV}/graphics/items/"
LANGS = {"it": "8", "en": "9"}   # app language -> PokeAPI language id (to add one, e.g. "fr": "5")

# Bag items: key used by the app -> Emerald icon[:palette].
ITEMS = {
    "candy": "rare_candy", "lure": "oran_berry", "medicine": "revive", "charm": "amulet_coin",
    "stone": "everstone", "whistle": "ultra_ball", "boost": "exp_share", "master": "master_ball",
    "leftovers": "leftovers",
    # Care: Pecha Berry (feeding), Wailmer Pail (washing).
    "berry": "pecha_berry", "pail": "wailmer_pail",
    # Expeditions: the Escape Rope.
    "rope": "escape_rope",
    # Safari Zone: the Safari Ball.
    "safari": "safari_ball",
    # Goals (the Letter) and the care toy (the Poké Doll).
    "letter": "letter:lava_cookie_and_letter", "doll": "poke_doll",
    # UI icons: Star Piece (shiny odds), Fire Stone (day streak), Focus Band (focus timer),
    # Poké Ball (sessions towards the next item).
    "ui-shiny": "star_piece:star", "ui-streak": "fire_stone", "ui-focus": "focus_band", "ui-ball": "poke_ball",
}
# Encounter item for each type (type id -> icon[:palette]); Water = Super Rod.
TYPE_ITEMS = {
    1: "silk_scarf", 2: "black_belt:black_type_enhancing_item", 3: "sharp_beak", 4: "poison_barb",
    5: "soft_sand", 6: "hard_stone", 7: "silver_powder", 8: "spell_tag", 9: "metal_coat",
    10: "charcoal", 11: "super_rod", 12: "miracle_seed", 13: "magnet", 14: "twisted_spoon",
    15: "never_melt_ice", 16: "dragon_fang", 17: "black_glasses:black_type_enhancing_item",
}


def download(url, dst):
    """Download once: a file already in the cache is not fetched again."""
    if not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=60) as r:
            dst.write_bytes(r.read())
    return dst


def read_csv(name):
    path = download(POKEAPI_CSV + name, CACHE / f"pokeapi-{POKEAPI_REV[:12]}" / name)
    return list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8"))))


def run(script, *args):
    subprocess.run([sys.executable, "-I", str(HERE / script), *map(str, args)], check=True)


def write_js(name, var, data):
    (OUT / name).write_text(f"window.{var} = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
                            encoding="utf-8")


def species_data():
    # Names in every app language (species 1-386); English is used when a translation is missing.
    by_lang = {code: {} for code in LANGS}
    for r in read_csv("pokemon_species_names.csv"):
        sid = int(r["pokemon_species_id"])
        for code, lid in LANGS.items():
            if sid <= 386 and r["local_language_id"] == lid:
                by_lang[code][sid] = r["name"]
    write_js("names.js", "SPECIES", {code: [names.get(i) or by_lang["en"][i] for i in range(1, 387)]
                                     for code, names in by_lang.items()})

    # Rarity: 3 legendary/mythical, 2 rare (capture rate <= 45), 1 uncommon (<= 120), 0 common.
    sp = {int(r["id"]): r for r in read_csv("pokemon_species.csv") if int(r["id"]) <= 386}
    min_level = {}
    for e in read_csv("pokemon_evolution.csv"):
        to = int(e["evolved_species_id"])
        if to <= 386 and e["minimum_level"] and to not in min_level:
            min_level[to] = int(e["minimum_level"])
    types = {}
    for t in read_csv("pokemon_types.csv"):
        pid = int(t["pokemon_id"])
        if pid <= 386:
            types.setdefault(pid, []).append(int(t["type_id"]))

    dex = []
    for sid in range(1, 387):
        r = sp[sid]
        cap = int(r["capture_rate"])
        rar = 3 if "1" in (r["is_legendary"], r["is_mythical"]) else 2 if cap <= 45 else 1 if cap <= 120 else 0
        frm = int(r["evolves_from_species_id"]) if r["evolves_from_species_id"] else 0
        evo = []
        for to in sorted(k for k, v in sp.items() if v["evolves_from_species_id"] == str(sid)):
            # Evolutions not based on level (stones, trade, friendship) get a conventional level.
            lvl = min_level.get(to) or (15 if r["is_baby"] == "1" else 40 if frm else 28)
            evo.append([to, lvl])
        dex.append({"r": rar, "f": frm, "e": evo, "t": types.get(sid, [])})
    write_js("dex.js", "DEX", dex)


def item_icons():
    src = CACHE / f"items-{EMERALD_REV[:12]}"
    pairs = dict(ITEMS)
    pairs.update({f"type-{k}": v for k, v in TYPE_ITEMS.items()})
    for spec in pairs.values():
        icon, _, pal = spec.partition(":")
        download(f"{EMERALD_ITEMS}icons/{icon}.png", src / f"{icon}.png")
        download(f"{EMERALD_ITEMS}icon_palettes/{pal or icon}.pal", src / f"{pal or icon}.pal")
    run("make_item_icons.py", src, OUT / "items", *(f"{k}={v}" for k, v in pairs.items()))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # Two-frame fronts (normal/shiny), menu icons, animation timings and sleep effects.
    run("make_mon_sprites.py", CACHE / f"pokeemerald-{EMERALD_REV[:12]}", OUT, EMERALD_REV)
    species_data()
    item_icons()
    n = len(list((OUT / "normal").glob("*.png")))
    s = len(list((OUT / "shiny").glob("*.png")))
    print(f"Normal sprites: {n}, shiny: {s}. Everything is in {OUT}")


if __name__ == "__main__":
    main()
