"""Paldea's places. See johto.py for the brushes' format."""
import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location("places_johto", Path(__file__).with_name("johto.py"))
J = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(J)

PLACES = {
    "meadow": dict(name="South Province", tilesets="Route102_Layout", brush=J.OUTDOOR, rows=[
        "ab..........ab.",
        "cd..........cd.",
        "...............",
        "....f..,,,,....",
        "...f...,,,,....",
        "...............",
        "..ABBC.........",
        "..DEEF....f....",
        "..DEEF.........",
        "..GGGG.........",
    ]),
    "forest": dict(name="Mesagoza Grove", tilesets="PetalburgWoods_Layout", brush=J.OUTDOOR, rows=[
        "ababab..ababab.",
        "cdcdcd..cdcdcd.",
        "...............",
        "....,,,,.......",
        "ab..,,,,..abab.",
        "cd........cdcd.",
        "......abab.....",
        "......cdcd.....",
        "..abab.........",
        "..cdcd.........",
    ]),
    "cave": dict(name="Alfornada Cavern", tilesets="GraniteCave_1F_Layout", brush=J.CAVE, rows=[
        "###############",
        "###############",
        "===============",
        "...............",
        "..o........o...",
        "......,,,,.....",
        "......,,,,..O..",
        "...............",
        ".o.........o...",
        "...............",
    ]),
    # The desert of Route 111 (Hoenn), cut whole: sand, round rocks, and the cliffs at the edges.
    "volcano": dict(name="Asado Desert", tilesets="Route111_Layout", brush=J.OUTDOOR, stamps=[(0, 0, 11, 41, 15, 10)],
                    rows=["." * 15] * 10),
    "tower": dict(name="Naranja Academy", tilesets="MtPyre_1F_Layout", brush=J.FACILITY, rows=[
        "wwiwwiwwiwwiwwi",
        "WWIWWIWWIWWIWWI",
        ":..............",
        ":.pp..pp..pp...",
        ":.pp..pp..pp...",
        ":..............",
        ":..............",
        ":....pp..pp....",
        ":....pp..pp....",
        ":..............",
    ]),
    "sea": dict(name="East Coast", tilesets="Route105_Layout", mode="water", brush=J.SEA, rows=[
        "~~~~~~~~~~~~~~~",
        "~~zZ~~~~~~~~~~~",
        "~~yY~~~~~zZ~~~~",
        "~~~~~~~~~yY~~~~",
        "~~~~~~~~~~~~zZ~",
        "zZ~~~~~~~~~~yY~",
        "yY~~~~zZ~~~~~~~",
        "~~~~~~yY~~~~~~~",
        "~~~~~~~~~~zZ~~~",
        "~~~~~~~~~~yY~~~",
    ]),
}
