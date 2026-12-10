"""Alola's places. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

PLACES = {
    "meadow": dict(name="Route 1", tilesets="Route102_Layout", tint="tropical", brush=J.OUTDOOR, rows=[
        "abab.......abab",
        "cdcd.......cdcd",
        "...............",
        "..f.....,,,,...",
        "........,,,,..f",
        ".ABBC...,,,,...",
        ".DEEF..........",
        ".DEEF....f.....",
        ".GGGG.ababab...",
        "......cdcdcd...",
    ]),
    "forest": dict(name="Lush Jungle", tilesets="PetalburgWoods_Layout", tint="tropical", brush=J.OUTDOOR, rows=[
        "ababababababab.",
        "cdcdcdcdcdcdcd.",
        "...............",
        "ab..,,,,,..abab",
        "cd..,,,,,..cdcd",
        "...............",
        "ababab.....abab",
        "cdcdcd.....cdcd",
        "......abab.....",
        "......cdcd.....",
    ]),
    "cave": dict(name="Ten Carat Hill", tilesets="GraniteCave_1F_Layout", brush=J.CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        ".o.........o...",
        "...............",
        "......O........",
        "...............",
        "..o.........o..",
        "...............",
    ]),
    # The crater of Mt. Chimney: a real window with its lava (animated, not walkable), rim and terraces.
    "volcano": dict(name="Wela Volcano Park", tilesets="MtChimney_Layout", brush=J.FIERY, stamps=[(0, 0, 17, 7, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Memorial Hill", tilesets="MtPyre_1F_Layout", tint="sunset", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":..pp....pp....",
        ":..pp....pp....",
        ":..............",
        ":....pp....pp..",
        ":....pp....pp..",
        ":..............",
        ":..............",
    ]),
    "sea": dict(name="Hano Beach", tilesets="Route105_Layout", mode="water", brush=J.SEA, rows=[
        "~~~~~~~~~~~~~~~",
        "~~zZ~~~~~~~~zZ~",
        "~~yY~~~~~~~~yY~",
        "~~~~~~mn~~~~~~~",
        "~~~~~~oq~~~~~~~",
        "zZ~~~~~~~~zZ~~~",
        "yY~~~~~~~~yY~~~",
        "~~~~zZ~~~~~~~~~",
        "~~~~yY~~~~~~zZ~",
        "~~~~~~~~~~~~yY~",
    ]),
}
