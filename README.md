# DeskDex

**English** · [Italiano](README.it.md) · [Changelog](CHANGELOG.md)

Turn an old Android phone into an always-on desk screen: clock, weather, a focus timer and a short
list of daily goals. Every goal you complete feeds and plays with a small pixel-art companion that
grows, evolves and brings encounters to collect.

This is a non-profit fan project. **This repository contains no game graphics or data**: a script
downloads them to your own computer from the public sources listed below.

![DeskDex in landscape](docs/main.png)

![DeskDex in portrait, the collection and the bag](docs/views.png)

*In these screenshots every sprite is shown as a black silhouette; on your phone they are in full colour.*

There is no ready-made APK and no online demo on purpose: both would have to include the game's
graphics. Building your own takes the three commands below.

## What you need

- an **Android 7.0+** phone or tablet (any brand, stock ROM is fine), or just a web browser;
- a Windows, macOS or Linux computer with **Python 3** and Pillow (`pip install pillow`);
- to build the APK: **Android Studio** (only its SDK and bundled JDK are used) and `adb`
  (Android platform-tools).

## Quick start

```sh
# 1. Download sprites, icons and species data into web/sprites/ (ignored by git).
#    All nine generations (1025 species):
python tools/fetch_sprites.py
#    or only Generations I-III with the original Emerald artwork and three regions:
#    python tools/fetch_sprites.py --emerald-only

# 2. Build the APK (DeskDex.apk)
python tools/build_apk.py

# 3. With the phone plugged in and USB debugging on: install it and keep the screen on while charging
python tools/device_setup.py
```

### Without an APK, in a browser

`web/` is a static page. After step 1, serve it with
`python -m http.server 8765 --directory web` and open it from any device on your network.
Data stays in that browser's `localStorage`.

## Preparing the phone, step by step

1. **Developer options**: Settings → About phone → tap *Build number* 7 times.
2. **USB debugging**: Settings → System → Developer options → turn on *USB debugging*.
3. **adb**: install [platform-tools](https://developer.android.com/tools/releases/platform-tools),
   plug in the phone, run `adb devices` and accept the prompt on the phone. The device should be
   listed as `device`, not `unauthorized`.
4. **Install**: run `python tools/device_setup.py`. It installs DeskDex and changes a few display
   settings: screen always on while charging, off after 30 minutes on battery, automatic
   brightness, system animations at half length. Useful options:

   | option | what it does |
   | --- | --- |
   | `--landscape` | locks the whole phone to landscape (some ROMs undo it on reboot: the app's own *Screen* setting always holds) |
   | `--no-lock` | removes the lock screen (only if there is no PIN) |
   | `--debloat FILE` | uninstalls for the main user the apps listed in the file (they stay on the system); undo with `--restore` |
   | `--restore PACKAGE…` | brings back apps removed with `--debloat` |
   | `--skip-install` | only changes settings, does not install the APK |

   `device/eos-debloat.txt` is the list used on a Galaxy S8 running /e/OS: make your own for other
   ROMs. Nothing is uninstalled for good; a factory reset also brings everything back.
5. **Keep it in front**: press Home and pick DeskDex as the default Home app, or use the phone's
   *App pinning* / *Screen pinning* feature.
6. **Look after the battery**: an old phone on charge 24/7 can swell. If the ROM has a charge
   limit (e.g. 85%), turn it on; keep the brightness low and the phone out of direct sun. The night
   screen is almost black to save AMOLED panels.

Custom ROMs (like the /e/OS used here) are not needed. If you want one anyway, follow the official
guide for your exact model: unlocking the bootloader erases the phone.

## How it works

- **START**: the big button at the bottom opens the menu with Goals, Bag, Team, Pokédex, Journey, Day Care,
  Moves and Settings. Next to it, the Focus timer and the streak are always visible.
- **Goals**: add them at the bottom of the list, mark them *food* or *play*, and as *every day* if
  they repeat. Completing one feeds or cheers up your companion, gives experience and can trigger
  an encounter.
- **Companion**: it gets hungry and sad if you neglect it, which slows its growth (below 30% fullness or
  happiness it does not grow and cannot go on expeditions). It never faints and never loses levels. It levels up
  and evolves. The screen goes almost black in the night hours of the settings, to save power.
- **Encounters, team and Pokédex**: new species join your team; duplicates turn into Rare Candy. Tap a
  team member in the **Team** page to make it your companion, give it Rare Candies or change its moves; the **Pokédex** page has the species you have seen. The weather favours some types.
- **Streak**: consecutive days with all the *every day* goals done. Every 3, 7 and 30 days you get a better
  encounter, and each day raises the shiny odds a little (shown next to the star).
- **Focus**: tap to start, tap again when you are done. Every minute gives 1.6% of a level and a
  little happiness (25 minutes = 40% of a level), from 5 minutes up to 3 hours, when a forgotten
  timer stops by itself. Every 25 minutes the tile pulses and a Poké Ball fills up; every 100
  minutes, across sessions, you find an item.
- **Bag**: items found along the way (Rare Candy, Exp Boost, Master Ball, and Hyper Potion, Ether and Revive for the fights of the Journey…) and type items
  that guarantee an encounter of that type. With several copies you pick how many to use at once
  (all the Rare Candies in one go, say). Whatever one action gives you comes in a single card: the
  levels gained, and a grid with the new Pokémon (tap one to make it your companion), the duplicates
  and every item with its total ("Rare Candy x5"). A lone Pokémon or item keeps its own card.
- **Care**: tap the companion to pat it, give it a berry, wash it by rubbing the scene, play with the
  doll. It also has a cleanliness bar. The average of fullness, happiness and cleanliness
  sets its experience: above 75 you get +50%, below 25 half. When the weather favours one of its
  types the companion gets another +20%.
- **Weather**: every type is favoured by some condition (clear, cloud, fog, rain, storm, snow,
  wind, night), and below 5 °C Ice and Steel are favoured even where it never snows.
- **Ribbons and perks**: collection ribbons at level 25, 50, 75 and 100 (bronze, silver, gold, prismatic), and companion perks as it grows
  (affinity, insight, foraging, luck).
- **Expeditions**: send the companion out with one tap and recall it whenever you like (rewards grow with the time away, up to 12 hours; a level of experience per hour); the main type decides where it goes
  and what it brings back. Each region has its own scenes and places (forest, cave, volcano, sea...), animated like the games
  with wild Pokémon walking around the explorer. Every 30 minutes a passing Pokémon has a chance to
  join, and it joins your team when the expedition ends, at a random level that depends on your
  badges in the current region.
- **Regions and the Journey**: you start in Kanto and unlock the other eight regions (one generation
  each) one at a time, in the order you choose. The region you are in decides what you meet: 90% species of its
  generation, 10% of the other unlocked ones; legendaries and mythicals only from the current region.
  In each region: 8 gym leaders in order (3 tokens each; 5 Rare Candies and 5 type items of their
  type), the League (20 tokens for the first try, then 1 token for every other until you are the Champion; needs all the badges, and your team is healed after each Elite Four member), a harder rematch with the rival after it
  (3 tokens) and the legendary raid (a Lv. 100 boss with four times the HP against a team of 6; free
  until the first win, then 1 token, so you can hunt shinies). Every region you complete
  (8 badges, League, rival, legendary) lets you unlock exactly one new region, for 5 tokens, so the
  world opens up step by step.
  Before each gym, before the League and before the raid there is a route with 3 trainers: unlock it for 2 tokens and
  every fight on it is free. Gym leaders, the League and the rival are at the average level of your best six
  Pokémon of the region's generation (the only ones that can fight there; never below their original level), evolved to the form they have at that level, with teams of 3 to 6
  Pokémon of their type; route trainers are 5 levels lower. In these fights you can use a Hyper Potion
  (heals the Pokémon in the field), an Ether (restores its PP) and a Revive (brings back a fainted Pokémon with half
  its HP), once each per fight; they take the turn. Once you have beaten a gym or the League you can
  fight it again from the **Rematches** row: 1 token, with no prizes but the experience of the fight.
  Every Pokémon in the team you picked for the fight gets experience for each opposing Pokémon that faints, as if it had
  fought, the whole amount to all of them (even those that never entered the field or fainted), using the games' formula: the higher the defeated Pokémon's level and base experience, the
  more it gives, and the lower the level of the one that receives it, the more it gains. A Lv. 100 gains almost nothing
  from a Lv. 99 but a Lv. 5 can gain dozens of levels, so a very low level in the team is like one Pokémon less. The
  companion's experience multiplier (care bonus, weather) counts for the whole team and the Exp Boost doubles every
  level. The experience is paid after each turn in which a foe fainted: a Pokémon can level up and evolve in the middle of
  the fight (the fight pauses while the evolution card is on screen), unless you already own the next form, as always.
- **Moves**: every Pokémon has up to four moves, chosen on the Moves page from what it can learn at
  its level. Battles use the main-series damage formula, stats, STAB, 18 types, accuracy, PP,
  priority, the major status conditions, stat stages, recoil, drain and multi-hit moves. Each turn is played event by event with move animations built from
  Emerald's battle particles, by type and move (a tap on the arena speeds it up).
- **Player page** (tap your avatar): name and avatar, the *location* that decides the encounters (90% its generation, 10% the other unlocked ones, or *None* for every unlocked generation equally) and the gym badges of every region.
- **Journey and Day Care**: tokens (up to 30) come from every daily goal ticked for the first time in a day, one per
  hour of expedition and one per 4 hours of focus (the time does not have to be consecutive). Spend
  them on the **Journey**. The **Day Care** is free: leave up to 6 Pokémon (never the companion) in a fenced yard
  with the two old people of Emerald. They gain 2 levels an hour for up to 24 hours (a fixed rate, no care bonus and no Exp Boost) and you
  can recall them one by one, with the time each has been there (at Lv. 100 it only says *Max level*: it stays for the eggs). Every 2 hours each one has a 50% chance to lay an egg of one of its types
  (12 at most). The eggs are on the Day Care page, which puts up to 6 to hatch at once; after 2 hours each gives a Pokémon of that type from the generation of your place
  (a species you do not have first, never a legendary, shiny only by the usual odds; with all of them, a Rare Candy).
  The team pickers (Team, fights, Day Care) have the Pokédex filter and a sort by number, level or type.
- **Settings** (Magnemite icon): language, weather city, night-screen hours and,
  in the Android app, the screen orientation (automatic, landscape or portrait), kept across reboots.

## Screens

The layout is designed for 845×411 (landscape) and 411×740 (portrait) and scales itself, so it
works on small and large phones and on tablets, in both orientations. Weather comes from
[Open-Meteo](https://open-meteo.com/) (no API key). Until you choose a city the weather card asks
for one: tap it to open the settings.

## Languages

English and Italian, chosen in settings; on first launch the device language is used. UI strings
are in `web/i18n.js`, species names in `web/sprites/names.js`, which the script generates for every
language in `LANGS` inside `tools/fetch_sprites.py`. To add a language: copy a block of `i18n.js`,
add it to `LANGS` (with its [PokeAPI language id](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/languages.csv))
and to the `#set-lang` list in `index.html`.

## Troubleshooting

| problem | fix |
| --- | --- |
| blank squares instead of sprites | run `python tools/fetch_sprites.py`, then rebuild the APK |
| `build_apk.py` can't find the SDK or JDK | install Android Studio, open it once so it downloads the SDK, or set `ANDROID_HOME` / `JAVA_HOME` |
| `adb devices` shows `unauthorized` | unlock the phone and accept the USB debugging prompt |
| the screen turns off | the phone must be charging; re-run `device_setup.py --skip-install` |
| "Weather unavailable" | check the network, or set the city again in settings |
| old layout in the browser after an update | hard refresh (Ctrl+F5) |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | the APK was signed with a different key (see below) |

**Keep `deskdex-debug.keystore`.** `build_apk.py` creates it on the first run and signs every APK
with it. An APK signed with another key (a new computer, a deleted keystore) cannot update the
installed app, and uninstalling DeskDex erases its progress. Copy the file along with the repo
if you move to another computer.

## Project layout

```
web/                 the dashboard (HTML, CSS, dependency-free JavaScript)
  core.js            game rules, with no DOM access (unit-tested)
  battle.js          battle engine with moves and status conditions (unit-tested)
  regions.js         gyms, League, rival and legendary of each region, as codes only
  app.js             state, timers and the page
  i18n.js            UI text in every language
android/             minimal Android app: a full-screen WebView
tools/
  fetch_sprites.py   downloads and prepares sprites, icons and data (web/sprites/)
  expansion.py       reads pokeemerald-expansion's C data (species, moves, learnsets, graphics)
  make_mon_sprites.py, make_item_icons.py, make_overworld.py, make_places.py, make_battle_fx.py   convert the game's graphics
  build_apk.py       builds the APK without Gradle
  device_setup.py    sets up the phone over adb
device/              app lists to disable for specific ROMs
tests/               unit tests for core.js, battle.js and regions.js
docs/                README screenshots
```

## Development

The game rules in `web/core.js` and `web/battle.js` are covered by unit tests that use a small fake species table, so
they run without downloading anything:

```sh
node --test
```

GitHub Actions runs them on every push, together with a syntax check of the JavaScript and Python
files (`.github/workflows/ci.yml`).

## Sources and credits

- Graphics and game data (Generations I-IX): [pokeemerald-expansion](https://github.com/rh-hideout/pokeemerald-expansion),
  with Gen I-III in the original Emerald artwork, and the trainer pictures. The map pieces of the
  expedition scenes come from [pret/pokeemerald](https://github.com/pret/pokeemerald) (the Pokémon Emerald
  decompilation) and, for Kanto, from [pret/pokefirered](https://github.com/pret/pokefirered); the Johto
  badges come from [pret/pokecrystal](https://github.com/pret/pokecrystal).
- Names, rarity, evolutions and types: [PokeAPI](https://github.com/PokeAPI/pokeapi), from its CSV
  files (`data/v2/csv`). They are downloaded once by `fetch_sprites.py` and cached in `cache/`;
  the app itself never calls PokeAPI.
- Weather: [Open-Meteo](https://open-meteo.com/).
- Fonts: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (`web/fonts/OFL.txt`) and
  [Nunito](https://fonts.google.com/specimen/Nunito) (`web/fonts/OFL-Nunito.txt`), both SIL Open Font License.

## License

Code: [MIT](LICENSE). The license does not cover Pokémon content.

Pokémon and its names and graphics are © Nintendo / Creatures Inc. / GAME FREAK inc. This project
is not affiliated with or endorsed by them. The script downloads the graphics for personal use
only: do not publish the `web/sprites/` folder or the APK, which contains it.
