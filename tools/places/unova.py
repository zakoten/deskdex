"""Unova's places. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

PLACES = {
    "meadow": dict(name="Route 1", tilesets="Route102_Layout", brush=J.OUTDOOR, rows=[
        "ababab.....abab",
        "cdcdcd.....cdcd",
        "...............",
        ".ABBC....,,,,..",
        ".DEEF....,,,,.f",
        ".DEEF....,,,,..",
        ".GGGG..........",
        "...............",
        "..f...ababab...",
        "......cdcdcd...",
    ]),
    "forest": dict(name="Pinwheel Forest", tilesets="PetalburgWoods_Layout", brush=J.OUTDOOR, rows=[
        "ababab..ababab.",
        "cdcdcd..cdcdcd.",
        "...............",
        "..abab...abab..",
        "..cdcd...cdcd..",
        ".....,,,,......",
        "abab.......abab",
        "cdcd.......cdcd",
        "....ababab.....",
        "....cdcdcd.....",
    ]),
    "cave": dict(name="Chargestone Cave", tilesets="GraniteCave_1F_Layout", tint="crystal", brush=J.CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        "..o.........o..",
        "...............",
        "......O........",
        "...............",
        ".o.........o...",
        "...............",
    ]),
    # A canyon of the real Fiery Path map (x 13-27, y 21-30), in its own colours.
    "volcano": dict(name="Reversal Mountain", tilesets="FieryPath_Layout", brush=J.FIERY, stamps=[(0, 0, 13, 21, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Celestial Tower", tilesets="MtPyre_1F_Layout", tint="sky", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":..pp.......pp.",
        ":..pp.......pp.",
        ":..............",
        ":......pp......",
        ":......pp......",
        ":..............",
        ":..............",
    ]),
    "sea": dict(name="Route 4 coast", tilesets="Route105_Layout", mode="water", brush=J.SEA, rows=[
        "~~~~~~~~~~~~~~~",
        "~mn~~~zZ~~~~~~~",
        "~oq~~~yY~~~~~~~",
        "~~~~~~~~~~~~mn~",
        "~~~zZ~~~~~~~oq~",
        "~~~yY~~~~~~~~~~",
        "~~~~~~~~mn~~~~~",
        "zZ~~~~~~oq~~~zZ",
        "yY~~~~~~~~~~~yY",
        "~~~~~~~~~~~~~~~",
    ]),
}
