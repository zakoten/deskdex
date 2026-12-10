"""Johto's places. Brush = (metatile id, blocks walking: 1 or 0), from real Emerald maps (see tools/tile_sheet.py)."""

# General + Petalburg tilesets (Route 102).
OUTDOOR = {
    ".": (1, 0), ",": (13, 0), "f": (4, 0), "S": (3, 1),
    "a": (470, 1), "b": (471, 1), "c": (476, 1), "d": (477, 1),                      # a tree is 2 x 2 (round crown on top)
    "l": (213, 1), "m": (135, 1), "r": (214, 1),                                     # a ledge: left, middle, right
    "A": (176, 0), "B": (177, 0), "C": (178, 0), "D": (184, 0), "E": (161, 0), "F": (186, 0), "G": (2, 0),   # a pond
}

# General + Rustboro (Petalburg Woods): dense forest, dark trees, gravel.
FOREST = dict(OUTDOOR, A=(498, 1), B=(499, 1), C=(486, 1), D=(487, 1), g=(516, 0), h=(515, 0), S=(27, 1))
# General + Cave (Granite Cave): plain floor 529, rough floor 513 (no edge between them), cliff face 537 with its lip 521.
CAVE = {".": (529, 0), ",": (513, 0), "#": (537, 1), "=": (521, 1), "o": (514, 1), "O": (515, 1)}
# General + Lavaridge (Fiery Path): floor 776, cliff top 625 with its lip 780, round boulders 781.
FIERY = {".": (776, 0), "*": (784, 0), "#": (625, 1), "x": (780, 1), "r": (781, 1)}
# General + Facility (Mt. Pyre inside): floor 742 with a shadow 743 along the wall, wall 751/759 with pillars 740/748,
# and tombstone blocks of 2 x 2 (750).
FACILITY = {".": (742, 0), ":": (743, 0), "w": (751, 1), "W": (759, 1), "i": (740, 1), "I": (748, 1), "p": (750, 1)}
# General + Dewford (Route 105): open sea.
SEA = {"~": (368, 0), "z": (336, 1), "Z": (337, 1), "y": (344, 1), "Y": (345, 1),
       "m": (373, 1), "n": (374, 1), "o": (381, 1), "q": (382, 1)}   # a water rock and a small rock are 2 x 2

PLACES = {
    "meadow": dict(name="Route 29", tilesets="Route102_Layout", brush=OUTDOOR, rows=[
        "ababab.......ab",
        "cdcdcd.......cd",
        "......,,,......",
        "..f..,,,,.ABBC.",
        "...f.,,,,.DEEF.",
        "....f.....DEEF.",
        "..lmmmr...DEEF.",
        "..........GGGG.",
        "abab...........",
        "cdcd...........",
    ]),
    "forest": dict(name="Ilex Forest", tilesets="PetalburgWoods_Layout", brush=FOREST, rows=[
        "abababab.ababab",
        "cdcdcdcd.cdcdcd",
        "ab.,,,,....abab",
        "cd.,,,,....cdcd",
        "...............",
        "..S..,,,..,,,..",
        "abab.,,,...abab",
        "cdcd.......cdcd",
        "ababab...ababab",
        "cdcdcd...cdcdcd",
    ]),
    "cave": dict(name="Union Cave", tilesets="GraniteCave_1F_Layout", brush=CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        "...............",
        "....,,,,,,.....",
        "..o.,,,,,,,..o.",
        ".....,,O,,,....",
        "....,,,,,,,..o.",
        "...............",
    ]),
    # A closed canyon of the real Fiery Path map (x 1-15, y 28-37 of the layout).
    "volcano": dict(name="Burned Tower", tilesets="FieryPath_Layout", brush=FIERY, stamps=[(0, 0, 1, 28, 15, 10)], rows=["." * 15] * 10),
    "tower": dict(name="Sprout Tower", tilesets="MtPyre_1F_Layout", brush=FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":..pp.......pp.",
        ":..pp.......pp.",
        ":..............",
        ":.......pp.....",
        ":.......pp.....",
        ":..............",
        ":..............",
    ]),
    "sea": dict(name="Whirl Islands", tilesets="Route105_Layout", mode="water", brush=SEA, stamps=[(4, 2, 6, 17, 7, 7), (4, 8, 2, 15, 1, 1), (10, 8, 2, 15, 1, 1)], rows=[
        "~~~~~~~~~~~~~zZ",
        "~mn~~~~~~~~mnyY",
        "~oq~~~~~~~~oq~~",
        "~~~~~~~~~~~~~~~",
        "~~~~~~~~~~~~zZ~",
        "~~~~~~~~~~~~yY~",
        "~zZ~~~~~~~~~~~~",
        "~yY~~~~~~~~mn~~",
        "~~~~~~~~~~~oq~~",
        "~~~~~~~~~~~~~~~",
    ]),
}
