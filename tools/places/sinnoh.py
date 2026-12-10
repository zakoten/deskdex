"""Sinnoh's places: snow, ice and ash made from Emerald's tiles. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

# General + Cave (the ice room of Shoal Cave): ice floor 909, snow 897 and 901, wall 905, ice rocks 893 and 894.
ICE = {".": (909, 0), "s": (897, 0), "d": (901, 0), "#": (905, 1), "o": (893, 1), "O": (894, 1), "i": (655, 0)}

PLACES = {
    "meadow": dict(name="Route 201", tilesets="Route102_Layout", tint="snow", brush=J.OUTDOOR, rows=[
        "ababababab.....",
        "cdcdcdcdcd.....",
        "...............",
        ".,,,,.......ab.",
        ".,,,,.f.....cd.",
        "...............",
        "......S........",
        "..ababab.......",
        "..cdcdcd.......",
        "...............",
    ]),
    "forest": dict(name="Eterna Forest", tilesets="PetalburgWoods_Layout", brush=J.OUTDOOR, rows=[
        "ababababababab.",
        "cdcdcdcdcdcdcd.",
        "...............",
        "ab...,,,,..abab",
        "cd...,,,,..cdcd",
        "...............",
        "ababab.....abab",
        "cdcdcd.....cdcd",
        "...............",
        "...............",
    ]),
    "cave": dict(name="Mt. Coronet", tilesets="ShoalCave_LowTideIceRoom_Layout", brush=ICE, rows=[
        "###############",
        "###############",
        "...............",
        "..o............",
        "........O......",
        "...............",
        "...............",
        "...........o...",
        "...............",
        "...............",
    ]),
    "volcano": dict(name="Stark Mountain", tilesets="FieryPath_Layout", tint="ash", brush=J.FIERY, stamps=[(0, 0, 18, 2, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Lost Tower", tilesets="MtPyre_1F_Layout", tint="dusk", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":.pp..pp..pp...",
        ":.pp..pp..pp...",
        ":..............",
        ":...pp..pp.....",
        ":...pp..pp.....",
        ":..............",
        ":..............",
    ]),
    "sea": dict(name="Route 220", tilesets="Route105_Layout", mode="water", brush=J.SEA, rows=[
        "~~~~~~~~~zZ~~~~",
        "~~zZ~~~~~yY~~~~",
        "~~yY~~~~~~~~~~~",
        "~~~~~~~~~~~~zZ~",
        "~~~~~~~~~~~~yY~",
        "~~~~~zZ~~~~~~~~",
        "~~~~~yY~~~~~~~~",
        "~zZ~~~~~~~~zZ~~",
        "~yY~~~~~~~~yY~~",
        "~~~~~~~~~~~~~~~",
    ]),
}
