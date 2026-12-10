"""Galar's places. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

PLACES = {
    "meadow": dict(name="Route 1", tilesets="Route102_Layout", tint="mist", brush=J.OUTDOOR, rows=[
        "ababab.......ab",
        "cdcdcd.......cd",
        "...............",
        "...,,,,........",
        "...,,,,....f...",
        "...,,,,........",
        "..lmmmmmr......",
        "...............",
        "..f.....ababab.",
        "........cdcdcd.",
    ]),
    "forest": dict(name="Slumbering Weald", tilesets="PetalburgWoods_Layout", tint="mist", brush=J.OUTDOOR, rows=[
        "ababababababab.",
        "cdcdcdcdcdcdcd.",
        "...............",
        "..abab..abab...",
        "..cdcd..cdcd...",
        "......,,,,.....",
        "abab..,,,,.abab",
        "cdcd.......cdcd",
        "...............",
        "...............",
    ]),
    "cave": dict(name="Galar Mine", tilesets="GraniteCave_1F_Layout", tint="mist", brush=J.CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        "..o.......o....",
        "..........,,,,.",
        ".....O....,,,,.",
        "..,,,,.........",
        "..,,,,.....o...",
        "...............",
    ]),
    "volcano": dict(name="Galar Mine No. 2", tilesets="FieryPath_Layout", tint="ash", brush=J.FIERY, stamps=[(0, 0, 18, 13, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Rose Tower", tilesets="MtPyre_1F_Layout", tint="slate", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":..pp....pp....",
        ":..pp....pp....",
        ":..............",
        ":......pp......",
        ":......pp......",
        ":..............",
        ":..............",
    ]),
    "sea": dict(name="Lake of Outrage", tilesets="Route105_Layout", tint="mist", mode="water", brush=J.SEA, rows=[
        "~~~~~~~~~~~~~~~",
        "~~~~~zZ~~~~~~~~",
        "~zZ~~yY~~~~~zZ~",
        "~yY~~~~~~~~~yY~",
        "~~~~~~~~~~~~~~~",
        "~~~~zZ~~~~~~~~~",
        "~~~~yY~~~zZ~~~~",
        "zZ~~~~~~~yY~~~~",
        "yY~~~~~~~~~~~zZ",
        "~~~~~~~~~~~~~yY",
    ]),
}
