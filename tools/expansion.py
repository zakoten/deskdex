"""Reads the C data of pokeemerald-expansion (species, moves, learnsets) into plain Python dicts.

Used by tools/fetch_sprites.py. Nothing here is copied into the repository: the data is parsed on the
user's computer from the pinned commit and written to web/sprites/ (ignored by git).

The C files use a few preprocessor conditionals and ternaries on version switches (B_UPDATED_MOVE_DATA >= GEN_6 ...).
We always take the latest generation's value, which is what the expansion uses by default.
"""
import re
from pathlib import Path

import net

RAW = "https://raw.githubusercontent.com/rh-hideout/pokeemerald-expansion/{rev}/"
TYPE_IDS = {"NORMAL": 1, "FIGHTING": 2, "FLYING": 3, "POISON": 4, "GROUND": 5, "ROCK": 6, "BUG": 7, "GHOST": 8,
            "STEEL": 9, "FIRE": 10, "WATER": 11, "GRASS": 12, "ELECTRIC": 13, "PSYCHIC": 14, "ICE": 15,
            "DRAGON": 16, "DARK": 17, "FAIRY": 18}
MAX_SPECIES = 1025
# Forms kept as separate collection entries: collection key -> graphics symbol of the form.
FORM_SYMBOLS = {f"201-{c}": "Unown" + c.upper() for c in "bcdefghijklmnopqrstuvwxyz"}
FORM_SYMBOLS.update({"201-em": "UnownExclamation", "201-qm": "UnownQuestion", "351-sunny": "CastformSunny",
                     "351-rainy": "CastformRainy", "351-snowy": "CastformSnowy", "386-speed": "DeoxysSpeed"})
# Shapes that are not separate species in the collection.
NOT_BASE = (".isAlolanForm", ".isGalarianForm", ".isHisuianForm", ".isPaldeanForm", ".isMegaEvolution",
            ".isPrimalReversion", ".isGigantamax", ".isTotem", ".isTeraForm", ".isUltraBurst")
SPLIT_SPECIES = re.compile(r"\n\s*\[SPECIES_(\w+)\]\s*=\s*\n\s*\{")
SPLIT_MOVE = re.compile(r"\n\s*\[MOVE_(\w+)\]\s*=\s*\n\s*\{")
STAT_NAMES = {"attack": 1, "defense": 2, "spAtk": 3, "spDef": 4, "speed": 5, "accuracy": 6, "evasion": 7}


class Source:
    def __init__(self, cache, rev):
        self.cache = Path(cache) / f"pokeemerald-expansion-{rev[:12]}"
        self.base = RAW.format(rev=rev)

    def get(self, path, binary=False):
        dst = self.cache / path
        if not dst.exists():
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(net.get(self.base + path))
        return dst.read_bytes() if binary else dst.read_text(encoding="utf-8")


# ---- tiny C preprocessor and expression helpers -------------------------------------------------

def _cond(expr):
    e = expr.strip()
    if "INTELLISENSE" in e:
        return False
    if e.startswith("!"):
        return not _cond(e[1:])
    if "||" in e:
        return any(_cond(x) for x in e.split("||"))
    if "&&" in e:
        return all(_cond(x) for x in e.split("&&"))
    if ">=" not in e and re.search(r"(<=|<|==)\s*\(?GEN_|==\s*(TRUE|FALSE)", e):
        return False
    return True


def preprocess(text):
    """Keep the branch the newest settings select. Handles #if/#ifdef/#ifndef/#elif/#else/#endif."""
    out, stack = [], []   # entries: [active, taken]
    for line in text.split("\n"):
        m = re.match(r"\s*#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)", line)
        if not m:
            if all(x[0] for x in stack):
                out.append(line)
            continue
        kind, rest = m.group(1), m.group(2).split("//")[0]
        if kind in ("if", "ifdef"):
            c = _cond(rest) if kind == "if" else "INTELLISENSE" not in rest
            stack.append([c, c])
        elif kind == "ifndef":
            stack.append([True, True])
        elif kind == "elif":
            top = stack[-1]
            c = (not top[1]) and _cond(rest)
            top[0], top[1] = c, top[1] or c
        elif kind == "else":
            top = stack[-1]
            top[0], top[1] = not top[1], True
        elif kind == "endif":
            stack.pop()
    return "\n".join(out)


def val(expr):
    """Value of 'A >= GEN_6 ? 90 : 95' style expressions (the newest branch), as a string."""
    e = expr.strip().rstrip(",").strip()
    while e.startswith("(") and e.endswith(")") and e.count("(") == 1:
        e = e[1:-1].strip()
    m = re.match(r"^(.*?)\s*\?\s*(.+?)\s*:\s*(.+)$", e)
    if m and re.search(r"GEN_|P_GBA|B_|P_|C_", m.group(1)):
        return val(m.group(2) if _cond(m.group(1)) else m.group(3))
    return e


def num(expr, default=0):
    m = re.match(r"^\(?-?\d+(\.\d+)?", val(expr))
    if not m:
        return default
    f = float(m.group(0).lstrip("("))
    return int(f) if f == int(f) else f


# ---- constants ----------------------------------------------------------------------------------

def national_dex(src):
    """NATIONAL_DEX_X -> national number (the enum counts from NONE = 0)."""
    t = src.get("include/constants/pokedex.h").split("#define NATIONAL_DEX_COUNT")[0]
    names = re.findall(r"^\s*NATIONAL_DEX_(\w+)\s*,", t, re.M)
    return {n: i for i, n in enumerate(names)}


def move_ids(src):
    t = src.get("include/constants/moves.h")
    return {m[0]: int(m[1]) for m in re.findall(r"^\s*MOVE_(\w+)\s*=\s*(\d+)\s*,", t, re.M)}


# ---- graphics paths -------------------------------------------------------------------------------

KINDS = {"gMonFrontPic": "front", "gMonBackPic": "back", "gMonPalette": "pal", "gMonShinyPalette": "shiny",
         "gMonIcon": "icon", "gObjectEventPic": "ow", "gOverworldPalette": "ow_pal",
         "gShinyOverworldPalette": "ow_shiny"}


def graphics_paths(src):
    """C symbol -> {kind: [paths]} from src/data/graphics/pokemon.h."""
    t = src.get("src/data/graphics/pokemon.h")
    res = {}
    pat = r"(%s)_(\w+)\[\]\s*=\s*INCGFX_\w+\(\"([^\"]+)\"" % "|".join(KINDS)
    for m in re.finditer(pat, t):
        res.setdefault(m.group(2), {}).setdefault(KINDS[m.group(1)], []).append(m.group(3))
    return res


def pick_gba(paths):
    """Prefer the original Game Boy Advance artwork (..._gba) when the species has it, else the only version."""
    if not paths:
        return None
    gba = [p for p in paths if "_gba." in p]
    return gba[0] if gba else paths[0]


# ---- species ----------------------------------------------------------------------------------------

def parse_species(src, fallback=None, learnsets=None, gfx=None):
    """-> {national number: info} for the base form of every species 1..MAX_SPECIES.

    info: stats [hp, atk, def, spa, spd, spe], types, catch, growth, legend (0/1/2), baby, evos
    [(method, param, to national number)], front (graphics symbol), icon_pal, ow_size, frames, learnset."""
    nat = national_dex(src)
    texts = [preprocess(src.get(f"src/data/pokemon/species_info/gen_{g}_families.h")) for g in range(1, 10)]
    defs = {}
    for t in texts:
        for n, v in re.findall(r"^#define\s+(\w+)\s+(.+?)\s*$", t, re.M):
            if not v.endswith("\\"):
                defs.setdefault(n, v)
    blocks = {}                        # species constant -> (generation, body)
    for g, t in enumerate(texts, 1):
        parts = SPLIT_SPECIES.split(t)
        for i in range(1, len(parts), 2):
            blocks[parts[i]] = (g, parts[i + 1])
    const_nat = {}
    for const, (g, body) in blocks.items():
        m = re.search(r"\.natDexNum\s*=\s*NATIONAL_DEX_(\w+)", body)
        if m and m.group(1) in nat:
            const_nat[const] = nat[m.group(1)]
    # Base form of each species: the block named like the species, else the first non-regional one.
    base = {}
    for const, (g, body) in blocks.items():
        n = const_nat.get(const)
        if not n or n > MAX_SPECIES or any(k in body for k in NOT_BASE):
            continue
        if nat.get(const) == n or n not in base:
            base[n] = const
    out = {}
    for n, const in sorted(base.items()):
        g, body = blocks[const]

        def f(name, default=None):
            mm = re.search(r"\.%s\s*=\s*([^\n]+)" % name, body)
            if not mm:
                return default
            v = val(mm.group(1))
            return val(defs[v]) if v in defs else v

        tm = f("types", "")
        types = []
        # A few families write a type as a macro that depends on the generation setting
        # (MAGNEMITE_FAMILY_TYPE2 = P_UPDATED_TYPES >= GEN_2 ? TYPE_STEEL : TYPE_ELECTRIC): take the up to date branch.
        tm = re.sub(r"\b[A-Z0-9_]+_FAMILY_TYPE[12]\b", lambda m: re.sub(r".*\?\s*(TYPE_\w+)\s*:.*", r"\1", defs.get(m.group(0), m.group(0))), defs.get(tm, tm))
        for t in re.findall(r"TYPE_(\w+)", tm):
            if TYPE_IDS.get(t) and TYPE_IDS[t] not in types:
                types.append(TYPE_IDS[t])
        ow = re.search(r"OVERWORLD\(\s*\w+,\s*SIZE_(\d+)x(\d+)", body)
        frames = re.search(r"\.frontAnimFrames\s*=\s*ANIM_FRAMES\((.*?)\n\s*\),", body, re.S)
        evo = re.search(r"\.evolutions\s*=\s*EVOLUTION\((.*?)\),\s*\n", body, re.S)
        evos, seen = [], set()
        if evo:
            for method, param, to in re.findall(r"\{(EVO_\w+),\s*([^,}]*),\s*SPECIES_(\w+)", evo.group(1)):
                tn = const_nat.get(to)
                if tn and tn != n and tn <= MAX_SPECIES and tn not in seen:
                    seen.add(tn)
                    evos.append((method, param.strip(), tn))
        ln = re.search(r"\.levelUpLearnset\s*=\s*(\w+)", body)
        sm = re.search(r"\.frontPic\s*=\s*gMonFrontPic_(\w+)", body)
        out[n] = {
            "const": const, "gen": g,
            "stats": [num(f("baseHP", "0")), num(f("baseAttack", "0")), num(f("baseDefense", "0")),
                      num(f("baseSpAttack", "0")), num(f("baseSpDefense", "0")), num(f("baseSpeed", "0"))],
            "types": types,
            "catch": num(f("catchRate", "45"), 45),
            "growth": (f("growthRate", "GROWTH_MEDIUM_FAST") or "").replace("GROWTH_", ""),
            "baby": ".isBaby" in body,
            "legend": 2 if ".isMythical = TRUE" in body else 1 if any(
                k in body for k in (".isLegendary = TRUE", ".isRestrictedLegendary = TRUE", ".isSubLegendary = TRUE",
                                    ".isUltraBeast = TRUE", ".isParadox = TRUE")) else 0,
            "evos": evos,
            "front": sm.group(1) if sm else None, "icon_pal": num(f("iconPalIndex", "0")),
            "ow_size": int(ow.group(1)) if ow else 32,
            "frames": [[int(a), int(b)] for a, b in re.findall(r"ANIMCMD_FRAME\((\d+),\s*(\d+)", frames.group(1))] if frames else [],
            "learnset": ln.group(1) if ln else None,
        }
    # Species written with C macros (Unown, Arceus, Vivillon, ...): take the numbers from the fallback source.
    camel = {n: "".join(w.title() for w in name.split("_")) for name, n in nat.items() if n}
    for n in range(1, MAX_SPECIES + 1):
        if n in out and sum(out[n]["stats"]) and out[n]["types"]:
            continue
        fb = fallback(n) if fallback else None
        if not fb:
            continue
        cur = out.get(n, {})
        ls = next((k for k in (learnsets or {}) if k.startswith("s" + camel.get(n, "?") + "LevelUp")), None)
        out[n] = {**{"const": camel.get(n, ""), "gen": cur.get("gen", 1), "baby": False, "evos": [], "front": None,
                     "icon_pal": 0, "ow_size": 32, "frames": [], "learnset": ls}, **cur, **fb}
        if not out[n].get("front"):
            out[n]["front"] = next((k for k in (camel.get(n, "?"), camel.get(n, "?") + "Normal", camel.get(n, "?") + "A")
                                    if gfx and k in gfx), None)
    return out


def parse_learnsets(src):
    """Level-up learnsets, generation 9 table: symbol -> [[level, MOVE_CONST], ...]."""
    text = preprocess(src.get("src/data/pokemon/level_up_learnsets/gen_9.h"))
    out = {}
    for name, body in re.findall(r"static const struct LevelUpMove (\w+)\[\]\s*=\s*\{(.*?)\};", text, re.S):
        out[name] = [[int(a), b] for a, b in re.findall(r"LEVEL_UP_MOVE\(\s*(\d+),\s*MOVE_(\w+)\)", body)]
    return out


# ---- moves --------------------------------------------------------------------------------------------

def parse_moves(src):
    """-> {constant: dict}. Keys: name, type, cat (0 physical, 1 special, 2 status), power, acc, pp, prio, target,
    effect, arg, add (additional effects), multi, strikes, crit."""
    ids = move_ids(src)
    text = preprocess(src.get("src/data/moves_info.h"))
    parts = SPLIT_MOVE.split(text)
    out = {}
    for i in range(1, len(parts), 2):
        const, body = parts[i], parts[i + 1]
        if const not in ids or const == "NONE":
            continue

        def f(name, default=None):
            m = re.search(r"\.%s\s*=\s*([^\n]+)" % name, body)
            return val(m.group(1)) if m else default

        name = re.search(r'\.name\s*=\s*COMPOUND_STRING\("([^"]*)"\)', body)
        cat = {"PHYSICAL": 0, "SPECIAL": 1, "STATUS": 2}.get((f("category", "") or "").replace("DAMAGE_CATEGORY_", ""), 2)
        t = (f("type", "TYPE_NORMAL") or "").replace("TYPE_", "")
        arg = {}
        m = re.search(r"\.recoilPercentage\s*=\s*(\d+)", body)
        if m:
            arg["recoil"] = int(m.group(1))
        add = []
        am = re.search(r"\.additionalEffects\s*=\s*ADDITIONAL_EFFECTS\((.*?)\)\s*,\s*\n\s*\.\w+\s*=", body, re.S) \
            or re.search(r"\.additionalEffects\s*=\s*ADDITIONAL_EFFECTS\((.*?)\)\s*,\s*\n\s*\}", body, re.S)
        if am:
            for e in re.findall(r"\{(.*?)\}", am.group(1), re.S):
                me = re.search(r"\.moveEffect\s*=\s*(\w+)", e)
                if not me:
                    continue
                d = {"e": me.group(1).replace("MOVE_EFFECT_", "")}
                ch = re.search(r"\.chance\s*=\s*([^,\n]+)", e)
                d["chance"] = num(ch.group(1), 100) if ch else 100
                d["self"] = bool(re.search(r"\.self\s*=\s*TRUE", e))
                for stat, idx in STAT_NAMES.items():
                    sm = re.search(r"\.%s\s*=\s*([^,\n]+)" % stat, e)
                    if sm and num(sm.group(1)):
                        d.setdefault("stats", {})[idx] = num(sm.group(1))
                ab = re.search(r"absorbPercentage\s*=\s*(\d+)", e)
                if ab:
                    d["absorb"] = int(ab.group(1))
                hf = re.search(r"maxHpFraction\s*=\s*(\d+)", e)
                if hf:
                    d["heal"] = int(hf.group(1))
                add.append(d)
        out[const] = {
            "id": ids[const], "name": name.group(1) if name else const.title().replace("_", " "),
            "type": TYPE_IDS.get(t, 1), "cat": cat, "power": num(f("power", "0")), "acc": num(f("accuracy", "0")),
            "pp": num(f("pp", "5"), 5), "prio": num(f("priority", "0")),
            "target": (f("target", "TARGET_SELECTED") or "").replace("TARGET_", ""),
            "effect": (f("effect", "EFFECT_HIT") or "EFFECT_HIT").replace("EFFECT_", ""), "arg": arg, "add": add,
            "multi": "TRUE" in (f("multiHit", "") or ""), "strikes": num(f("strikeCount", "0")),
            "crit": num(f("criticalHitStage", "0")),
        }
    return out
