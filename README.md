# DeskDex

**English** · [Italiano](README.it.md) · [Changelog](CHANGELOG.md)

Turn an old Android phone into an always-on desk screen: clock, weather, a focus timer and a short
list of daily goals. Every goal you complete feeds and plays with a small pixel-art companion that
grows, evolves, sleeps at night and brings encounters to collect.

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
# 1. Download sprites, icons and species data into web/sprites/ (ignored by git)
python tools/fetch_sprites.py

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

- **Goals**: add them at the bottom of the list, mark them *food* or *play*, and as *every day* if
  they repeat. Completing one feeds or cheers up your companion, gives experience and can trigger
  an encounter.
- **Companion**: it gets hungry and sad if you neglect it, and if it runs out it wanders off (it
  loses levels; complete a few goals or use a Revive to get it back). It levels up, evolves, and
  sleeps at night: put it to bed, and 8 hours of rest give bonus experience.
- **Encounters and collection**: new species join your team; duplicates turn into Rare Candy. Tap a
  team member in the collection to make it your companion. The weather favours some types.
- **Streak**: consecutive days with all the *every day* goals done. Every 3, 7 and 30 days you get a better
  encounter, and each day raises the shiny odds a little (shown next to the star).
- **Focus**: tap to start, tap again when you are done. Every minute gives 1.6% of a level and a
  little happiness (25 minutes = 40% of a level), from 5 minutes up to 3 hours, when a forgotten
  timer stops by itself. Every 25 minutes the tile pulses and a Poké Ball fills up; every 100
  minutes, across sessions, you find an item.
- **Bag**: items found along the way (Rare Candy, Revive, Exp Boost, Master Ball…) and type items
  that guarantee an encounter of that type. With several copies you pick how many to use at once
  (all the Rare Candies in one go, say). Whatever one action gives you comes in a single card: the
  levels gained, and a grid with the new Pokémon (tap one to make it your companion), the duplicates
  and every item with its total ("Rare Candy x5"). A lone Pokémon or item keeps its own card.
- **Care**: tap the companion to pat it, give it a berry, wash it by rubbing the scene, play with the
  doll. It also has a cleanliness bar. The average of fullness, happiness, cleanliness and health
  sets its experience: above 75 you get +50%, below 25 half. When the weather favours one of its
  types the companion gets another +20%.
- **Weather**: every type is favoured by some condition (clear, cloud, fog, rain, storm, snow,
  wind, night), and below 5 °C Ice and Steel are favoured even where it never snows.
- **Medals and perks**: collection medals at level 25, 50 and 100, and companion perks as it grows
  (affinity, insight, foraging, luck).
- **Expeditions**: send the companion out for 1, 2 or 4 hours; the main type decides where it goes
  and what it brings back.
- **Games**: every daily goal ticked for the first time in a day gives a token (up to 10). Spend them
  on the **Safari Zone** (6 balls, bait and rocks change the odds) or on a **type battle**: your team
  of up to 3 against a trainer, with the Gen III type chart, on an Emerald-style battle screen. The
  trainers get stronger as your streak grows.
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
  app.js             state, timers and the page
  i18n.js            UI text in every language
android/             minimal Android app: a full-screen WebView
tools/
  fetch_sprites.py   downloads and prepares sprites, icons and data (web/sprites/)
  make_mon_sprites.py, make_item_icons.py   convert the game's indexed graphics
  build_apk.py       builds the APK without Gradle
  device_setup.py    sets up the phone over adb
device/              app lists to disable for specific ROMs
tests/               unit tests for core.js
docs/                README screenshots
```

## Development

The game rules in `web/core.js` are covered by unit tests that use a small fake species table, so
they run without downloading anything:

```sh
node --test
```

GitHub Actions runs them on every push, together with a syntax check of the JavaScript and Python
files (`.github/workflows/ci.yml`).

## Sources and credits

- Graphics: [pret/pokeemerald](https://github.com/pret/pokeemerald), the Pokémon Emerald
  decompilation.
- Names, rarity, evolutions and types: [PokeAPI](https://github.com/PokeAPI/pokeapi), from its CSV
  files (`data/v2/csv`). They are downloaded once by `fetch_sprites.py` and cached in `cache/`;
  the app itself never calls PokeAPI.
- Weather: [Open-Meteo](https://open-meteo.com/).
- Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), SIL Open Font License
  (`web/fonts/OFL.txt`).

## License

Code: [MIT](LICENSE). The license does not cover Pokémon content.

Pokémon and its names and graphics are © Nintendo / Creatures Inc. / GAME FREAK inc. This project
is not affiliated with or endorsed by them. The script downloads the graphics for personal use
only: do not publish the `web/sprites/` folder or the APK, which contains it.

## Set it up with Claude Code

If you would rather not run the steps yourself, [Claude Code](https://code.claude.com/docs/en/overview)
can do them for you: it reads this README, checks what is missing on your computer, runs the
scripts and fixes problems along the way.

1. Install Claude Code by following the [official guide](https://code.claude.com/docs/en/overview).
2. Plug in the phone with USB debugging on (see [Preparing the phone](#preparing-the-phone-step-by-step), steps 1-3).
3. Open a terminal in an empty folder, start `claude` and paste this prompt:

```text
Clone https://github.com/zakoten/deskdex and set up DeskDex for me by following its README.
1. Check that Python 3 with Pillow, the Android SDK, a JDK and adb are installed. If something is
   missing, tell me what and how to install it before going on.
2. Run tools/fetch_sprites.py, then tools/build_apk.py.
3. Check with `adb devices` that exactly one phone is connected and authorised, then run
   tools/device_setup.py. Ask me first whether I want --landscape. Do not use --no-lock or
   --debloat unless I ask for them.
4. At the end, tell me to keep `deskdex-debug.keystore` (without it, later updates mean uninstalling
   the app and losing my data) and explain how to set DeskDex as the Home app or pin it.
Do not publish or upload the APK or the web/sprites/ folder anywhere: they contain the game's graphics.
```

Claude Code asks for your permission before running commands, so you can follow and approve each step.
