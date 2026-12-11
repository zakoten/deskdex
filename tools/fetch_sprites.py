"""Download sprites, icons and species/move data (Generations I-IX, from pokeemerald-expansion) to this computer.

Usage: python tools/fetch_sprites.py [--emerald-only]

Works on Windows, macOS and Linux; needs Python 3 with Pillow (pip install pillow).
Sources:
  - graphics, base stats, moves and learnsets: https://github.com/rh-hideout/pokeemerald-expansion
  - item icons: https://github.com/pret/pokeemerald (the Pokémon Emerald decompilation)
  - names, rarity and evolutions: https://github.com/PokeAPI/pokeapi (CSV files in data/v2/csv)
The output goes to web/sprites/ and the downloads stay in cache/: both folders are ignored by git.
--emerald-only limits the game to Generations I-III with the original Emerald artwork and no overworld sprites.
The sprites are (c) Nintendo / Creatures Inc. / GAME FREAK inc. and are NOT part of this project.
"""
import csv
import io
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import expansion as X  # noqa: E402
import net  # noqa: E402

ROOT = HERE.parent
OUT = ROOT / "web" / "sprites"
CACHE = ROOT / "cache"
# Pinned versions: the same commit is always downloaded, so an upstream change cannot break this script.
# To update them: git ls-remote https://github.com/rh-hideout/pokeemerald-expansion refs/heads/master (same for the
# others), then run this script again (each revision has its own cache folder).
POKEAPI_REV = "de6760be38b60a3024f1d9054330ff265f0dc619"
EMERALD_REV = "3dfc6a03000c10c66923850a0e8b38539349a284"
FIRERED_REV = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982"   # pret/pokefirered: the Kanto expedition scenes
EXPANSION_REV = "92a1f51b585607c429314b6e85a0a31c334aa87a"
CRYSTAL_REV = "96e5274b540c3b7f82be6622c18b6c419ea81f72"   # pret/pokecrystal: the Johto badges
POKEAPI_CSV = f"https://raw.githubusercontent.com/PokeAPI/pokeapi/{POKEAPI_REV}/data/v2/csv/"
EMERALD_ITEMS = f"https://raw.githubusercontent.com/pret/pokeemerald/{EMERALD_REV}/graphics/items/"
EXPANSION_ITEMS = f"https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/{EXPANSION_REV}/graphics/items/"
LANGS = {"it": "8", "en": "9"}   # app language -> PokeAPI language id (to add one, e.g. "fr": "5")
EMERALD_ONLY = "--emerald-only" in sys.argv
MAX_ID = 386 if EMERALD_ONLY else X.MAX_SPECIES

# Bag items: key used by the app -> Emerald icon[:palette].
ITEMS = {
    "candy": "rare_candy", "medicine": "revive", "charm": "amulet_coin",
    "stone": "everstone", "whistle": "ultra_ball", "boost": "exp_share", "master": "master_ball",
    # Items for the Journey fights: the Large Potion (full HP) and the Ether (full PP).
    "potion": "large_potion:hyper_potion", "elixir": "ether",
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
# Encounter item for each type (type id -> icon[:palette]); Water = Super Rod. A "x:" prefix takes the icon from
# pokeemerald-expansion (the Fairy type does not exist in Emerald).
TYPE_ITEMS = {
    1: "silk_scarf", 2: "black_belt:black_type_enhancing_item", 3: "sharp_beak", 4: "poison_barb",
    5: "soft_sand", 6: "hard_stone", 7: "silver_powder", 8: "spell_tag", 9: "metal_coat",
    10: "charcoal", 11: "super_rod", 12: "miracle_seed", 13: "magnet", 14: "twisted_spoon",
    15: "never_melt_ice", 16: "dragon_fang", 17: "black_glasses:black_type_enhancing_item",
    18: "x:fairy_feather",
}


def download(url, dst):
    """Download once: a file already in the cache is not fetched again."""
    if not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(net.get(url))
    return dst


def read_csv(name):
    path = download(POKEAPI_CSV + name, CACHE / f"pokeapi-{POKEAPI_REV[:12]}" / name)
    return list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8"))))


def run(script, *args):
    subprocess.run([sys.executable, str(HERE / script), *map(str, args)], check=True)


def write_js(name, var, data):
    (OUT / name).write_text(f"window.{var} = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
                            encoding="utf-8")


def norm(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


# ---- species ------------------------------------------------------------------------------------------

def pokeapi_fallback():
    """Numbers for species the expansion writes with C macros (Unown, Arceus, Vivillon ...), from PokeAPI."""
    sp = {int(r["id"]): r for r in read_csv("pokemon_species.csv")}
    stats, types, evo_lvl = {}, {}, {}
    for r in read_csv("pokemon_stats.csv"):
        pid = int(r["pokemon_id"])
        if pid <= X.MAX_SPECIES:
            stats.setdefault(pid, [0] * 6)[int(r["stat_id"]) - 1] = int(r["base_stat"])
    for r in sorted(read_csv("pokemon_types.csv"), key=lambda r: int(r["slot"])):
        pid = int(r["pokemon_id"])
        if pid <= X.MAX_SPECIES:
            types.setdefault(pid, []).append(int(r["type_id"]))
    for r in read_csv("pokemon_evolution.csv"):
        if r["minimum_level"]:
            evo_lvl.setdefault(int(r["evolved_species_id"]), int(r["minimum_level"]))

    def fallback(n):
        r = sp.get(n)
        if not r or n not in stats:
            return None
        evos = [("EVO_LEVEL", str(evo_lvl.get(k, 0)), k) for k, v in sorted(sp.items())
                if v["evolves_from_species_id"] == str(n) and k <= X.MAX_SPECIES]
        return {"stats": stats[n], "types": types.get(n, []), "catch": int(r["capture_rate"]), "growth": "MEDIUM_FAST",
                "legend": 2 if r["is_mythical"] == "1" else 1 if r["is_legendary"] == "1" else 0,
                "baby": r["is_baby"] == "1", "evos": evos}
    return fallback, sp


def species_data():
    src = X.Source(CACHE, EXPANSION_REV)
    learnsets = X.parse_learnsets(src)
    gfx = X.graphics_paths(src)
    fallback, sp = pokeapi_fallback()
    species = X.parse_species(src, fallback=fallback, learnsets=learnsets, gfx=gfx)
    missing = [n for n in range(1, MAX_ID + 1) if n not in species]
    if missing:
        raise SystemExit(f"species not found in the expansion data: {missing}")

    # Names in every app language; English is used when a translation is missing.
    by_lang = {code: {} for code in LANGS}
    for r in read_csv("pokemon_species_names.csv"):
        sid = int(r["pokemon_species_id"])
        for code, lid in LANGS.items():
            if sid <= MAX_ID and r["local_language_id"] == lid:
                by_lang[code][sid] = r["name"]
    write_js("names.js", "SPECIES", {code: [names.get(i) or by_lang["en"][i] for i in range(1, MAX_ID + 1)]
                                     for code, names in by_lang.items()})

    # Evolution: parent of each species and the level of each evolution.
    parent = {}
    for n, info in species.items():
        for _, _, to in info["evos"]:
            parent.setdefault(to, n)
    # Base experience of each species (what a battle gives for defeating it), from PokeAPI's default forms.
    base_exp = {int(r["species_id"]): int(r["base_experience"]) for r in read_csv("pokemon.csv")
                if r["is_default"] == "1" and r["base_experience"]}
    moves, move_names = moves_data(src)
    mv_id = {c: m["id"] for c, m in moves.items()}
    dex, learn = [], {}
    for n in range(1, MAX_ID + 1):
        info = species[n]
        cap = info["catch"]
        rar = 3 if info["legend"] else 2 if cap <= 45 else 1 if cap <= 120 else 0
        frm = parent.get(n, 0)
        evo = []
        for method, param, to in info["evos"]:
            if to > MAX_ID:
                continue
            m = re.match(r"^\d+$", param)
            lvl = int(param) if method.startswith("EVO_LEVEL") and m and int(param) > 0 else \
                (15 if info["baby"] or sp[n]["is_baby"] == "1" else 40 if frm else 28)
            evo.append([to, lvl])
        dex.append({"r": rar, "f": frm, "e": evo, "t": info["types"], "s": info["stats"], "c": cap, "l": info["legend"],
                    "x": base_exp.get(n, 0)})
        ls = learnsets.get(info["learnset"], [])
        learn[n] = [[lvl, mv_id[c]] for lvl, c in ls if c in mv_id and not moves[c].get("x")]
    # Generation of each species: the number ranges of the games.
    for n, d in enumerate(dex, 1):
        d["g"] = next(g for g, hi in enumerate((151, 251, 386, 493, 649, 721, 809, 905, 1025), 1) if n <= hi)
    write_js("dex.js", "DEX", dex)
    write_js("learnsets.js", "LEARN", {str(n): v for n, v in learn.items()})
    usable = {m["id"]: m["data"] for m in moves.values() if not m.get("x")}
    write_js("moves.js", "MOVES", usable)
    write_js("movenames.js", "MOVENAMES", {code: {str(i): move_names[code].get(i) or move_names["en"][i]
                                                  for i in usable} for code in LANGS})
    print(f"species: {len(dex)}, moves usable in battle: {len(usable)} of {len(moves)}")


# ---- moves ----------------------------------------------------------------------------------------------

STATUS = {"PARALYSIS": "par", "BURN": "brn", "POISON": "psn", "TOXIC": "tox", "SLEEP": "slp",
          "FREEZE_OR_FROSTBITE": "frz", "CONFUSION": "cnf", "FLINCH": "flc"}
STAT_EFFECTS = ("STAT_MINUS", "STAT_PLUS", "STAT_CHANGE_EFFECT_PLUS", "STAT_CHANGE_EFFECT_MINUS")
DAMAGE_EFFECTS = ("HIT", "RECOIL", "EARTHQUAKE")
STATUS_EFFECTS = ("NON_VOLATILE_STATUS", "STAT_CHANGE", "RESTORE_HP", "CONFUSE")


def compile_move(m):
    """Effects the battle engine understands, as short lists; None when the move is not simulated."""
    fx = []
    for a in m["add"]:
        e = a["e"]
        if e in STATUS:
            fx.append(["st", STATUS[e], a["chance"], 0])
        elif e in STAT_EFFECTS and a.get("stats"):
            own = 1 if (a["self"] or m["target"] == "USER") else 0
            fx.append(["stat", [[k, v if "MINUS" not in e or v < 0 else -v] for k, v in a["stats"].items()],
                       a["chance"], own])
        elif e == "ABSORB":
            fx.append(["abs", a.get("absorb", 50)])
        elif e == "RECHARGE":
            fx.append(["rch"])
        elif e == "RESTORE_HP" and a.get("heal"):
            fx.append(["heal", a["heal"]])
    if m["effect"] == "RECOIL":
        fx.append(["rec", m["arg"].get("recoil", 25)])
    if m["cat"] == 2:
        ok = m["effect"] in STATUS_EFFECTS and bool(fx) and m["target"] in ("SELECTED", "USER", "BOTH")
    else:
        ok = m["power"] > 0 and m["effect"] in DAMAGE_EFFECTS
    if not ok:
        return None
    data = {"t": m["type"], "c": m["cat"], "p": m["power"], "a": m["acc"], "pp": m["pp"], "pr": m["prio"]}
    if fx:
        data["fx"] = fx
    if m["multi"]:
        data["h"] = [2, 5]
    elif m["strikes"] > 1:
        data["h"] = [m["strikes"], m["strikes"]]
    if m["crit"]:
        data["k"] = m["crit"]
    return data


def moves_data(src):
    moves = X.parse_moves(src)
    names = {code: {} for code in LANGS}
    ident = {}
    for r in read_csv("moves.csv"):
        ident[int(r["id"])] = r["identifier"]
    by_norm = {}
    for r in read_csv("move_names.csv"):
        for code, lid in LANGS.items():
            if r["local_language_id"] == lid:
                by_norm.setdefault(code, {})[int(r["move_id"])] = r["name"]
    en_by_norm = {norm(n): i for i, n in by_norm["en"].items()}
    out = {}
    for const, m in moves.items():
        data = compile_move(m)
        pid = en_by_norm.get(norm(m["name"]))
        names["en"][m["id"]] = m["name"]
        if pid:
            for code in LANGS:
                names[code][m["id"]] = by_norm[code].get(pid) or m["name"]
        else:
            names["it"][m["id"]] = m["name"]
        out[const] = {"id": m["id"], "data": data, **({} if data else {"x": 1})}
    return out, names


# ---- item icons -------------------------------------------------------------------------------------------

def item_icons():
    src = CACHE / f"items-{EMERALD_REV[:12]}"
    pairs = dict(ITEMS)
    pairs.update({f"type-{k}": v for k, v in TYPE_ITEMS.items() if k <= (18 if not EMERALD_ONLY else 17)})
    final = {}
    for key, spec in pairs.items():
        base = EMERALD_ITEMS
        if spec.startswith("x:"):
            spec, base = spec[2:], EXPANSION_ITEMS
        icon, _, pal = spec.partition(":")
        download(f"{base}icons/{icon}.png", src / f"{icon}.png")
        download(f"{base}icon_palettes/{pal or icon}.pal", src / f"{pal or icon}.pal")
        final[key] = spec
    run("make_item_icons.py", src, OUT / "items", *(f"{k}={v}" for k, v in final.items()))


# Generic class pictures (one per type) used for the trainers without a picture of their own.
GENERIC_PICS = ["gentleman", "black_belt", "bird_keeper", "scientist_frlg", "hiker", "hiker", "bug_catcher", "hex_maniac", "expert_m",
                "kindler", "swimmer_m", "aroma_lady", "engineer_frlg", "psychic_m", "expert_f", "dragon_tamer", "burglar_frlg", "lass"]
AVATARS = ["brendan", "may", "red", "leaf"]


def trainer_pics():
    """Copies the trainer pictures named in web/regions.js, the generic classes and the profile avatars."""
    names = set(GENERIC_PICS) | set(AVATARS)
    regions = (ROOT / "web" / "regions.js").read_text(encoding="utf-8")
    names |= set(re.findall(r"\[\d+, '([a-z_]+)',", regions))
    src = X.Source(CACHE, EXPANSION_REV)
    dst = OUT / "trainers"
    dst.mkdir(parents=True, exist_ok=True)
    n = 0
    for name in sorted(names):
        try:
            (dst / f"{name}.png").write_bytes(src.get(f"graphics/trainers/front_pics/{name}.png", True))
            n += 1
        except FileNotFoundError as e:  # a missing picture only means a generic one is shown
            print(f"  no trainer picture {name}: {e}")
    print(f"Trainer pictures: {n}")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # Two-frame fronts (normal/shiny), backs, menu icons, overworld strips, animation timings and sleep effects.
    args = ["--emerald-only"] if EMERALD_ONLY else []
    run("make_mon_sprites.py", CACHE, OUT, EXPANSION_REV, *args)
    species_data()
    item_icons()
    trainer_pics()
    run("make_backgrounds.py")   # the companion's backgrounds (battle environments)
    # Pieces of Emerald's overworld for the expedition scenes (always from pokeemerald: they only need map data).
    run("make_overworld.py", CACHE, OUT, EMERALD_REV, FIRERED_REV)
    run("make_places.py", CACHE, OUT, EMERALD_REV)   # hand-drawn places of the other regions
    run("make_daycare.py", CACHE, OUT, EMERALD_REV)   # the Day Care: Route 117 and its two old people
    # Gym badges for the player page: real ones for Kanto, Johto and Hoenn, the others drawn by type.
    run("make_badges.py", CACHE, OUT, EMERALD_REV, CRYSTAL_REV, *args)
    # Particles for the move animations of the battles.
    run("make_battle_fx.py", CACHE, OUT, EXPANSION_REV)
    (OUT / "config.js").write_text("window.DESKDEX = " + json.dumps(
        {"maxId": MAX_ID, "maxGen": 3 if EMERALD_ONLY else 9, "emeraldOnly": EMERALD_ONLY}) + ";\n", encoding="utf-8")
    n = len(list((OUT / "normal").glob("*.png")))
    s = len(list((OUT / "shiny").glob("*.png")))
    print(f"Normal sprites: {n}, shiny: {s}. Everything is in {OUT}")


if __name__ == "__main__":
    main()
