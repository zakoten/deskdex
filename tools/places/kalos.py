"""Kalos' places. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

PLACES = {
    "meadow": dict(name="Route 2", tilesets="Route102_Layout", tint="autumn", brush=J.OUTDOOR, rows=[
        "ab.......ababab",
        "cd.......cdcdcd",
        "....f..........",
        "..,,,,.....f...",
        "..,,,,.........",
        "..,,,,....ABBC.",
        "..........DEEF.",
        ".ababab...DEEF.",
        ".cdcdcd...GGGG.",
        "...............",
    ]),
    "forest": dict(name="Santalune Forest", tilesets="PetalburgWoods_Layout", tint="autumn", brush=J.OUTDOOR, rows=[
        "abababababab...",
        "cdcdcdcdcdcd...",
        "...............",
        "..ab..,,,,..ab.",
        "..cd..,,,,..cd.",
        "...............",
        "abab.......abab",
        "cdcd.......cdcd",
        "......abab.....",
        "......cdcd.....",
    ]),
    "cave": dict(name="Glittering Cave", tilesets="GraniteCave_1F_Layout", brush=J.CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        "..o.....,,,,...",
        "........,,,,...",
        ".......O.......",
        "..,,,,.........",
        "..,,,,.....o...",
        "...............",
    ]),
    "volcano": dict(name="Terminus Cave", tilesets="FieryPath_Layout", tint="ash", brush=J.FIERY, stamps=[(0, 0, 19, 16, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Prism Tower", tilesets="MtPyre_1F_Layout", tint="prism", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":.pp...........",
        ":.pp...pp......",
        ":......pp......",
        ":..............",
        ":.....pp...pp..",
        ":.....pp...pp..",
        ":..............",
    ]),
    "sea": dict(name="Azure Bay", tilesets="Route105_Layout", mode="water", brush=J.SEA, rows=[
        "~~~~~~zZ~~~~~~~",
        "~~~~~~yY~~~~~zZ",
        "~zZ~~~~~~~~~~yY",
        "~yY~~~~~~~~~~~~",
        "~~~~~~~~zZ~~~~~",
        "~~~~~~~~yY~~~~~",
        "~~~zZ~~~~~~~zZ~",
        "~~~yY~~~~~~~yY~",
        "~~~~~~~~~~~~~~~",
        "~~~~~~~~~~~~~~~",
    ]),
}
