# Changelog

## 2.4.0 (2026-12-13)

### Changed
- **New look.** One cream page with dark text instead of dark cards: no framed windows or boxes around things, thin lines and flat tints separate the groups. The same style on every page (Team, Pokédex, Bag, Goals, Journey, Day Care, Moves, Player, Filter, Settings); the battle and the reward card keep their dark look.
- **Readable text.** Descriptions, labels and lists use [Nunito](https://fonts.google.com/specimen/Nunito) (SIL Open Font License, bundled in the app, `web/fonts/OFL-Nunito.txt`); the pixel font stays for titles, the clock, levels and numbers. No text is smaller than 10 px.
- **A START button.** The bottom of the home has only the Focus timer, the streak and a big **START** that opens a popup with Goals, Bag, Team, Pokédex, Journey, Day Care, Moves and Settings (with the same counters on the icons). *Moves* moved from the companion card into this menu. The wild-encounter bubble no longer covers it.
- **The player box is always a square**, whatever the height of the weather card.
- **Same buttons everywhere**: yellow with a solid shadow, cream for the secondary ones, red X to close. Same header on every page (title, then the actions, then the X), the same pill style for tabs and chips, and a small *i* next to labels that explain themselves when tapped.
- **Search by name** in the Team and in the Pokédex (only the names you have already seen; the others stay a number).
- Day Care: *Recall* has more room around it.
- **Weather card without the type tags** (they pushed the home down): tap the weather to see the favoured types in a popup; a small arrow shows when there are some.
- **Number dots are readable**: yellow with a dark number and edge, in the menu, the bag and the Pokédex.
- **Portrait scene is 3:2** like the picture: the map, the walkers and the platform line up and nothing is cropped; the stats sit right under the name.
- **Companion card header**: the animated icon with the four perk dots on it, and right next to it the name followed by the level.
- **Solid bars**: strong green, orange, red and blue with a light edge, and they keep their colour during an expedition (they used to be half transparent).
- **The START menu darkens everything**: the layers of the scene could stay bright above the dimmed page.

## 2.3.0 (2026-12-13)

### Changed
- **No more Games page.** The home dock has the **Journey** and the **Day Care** straight away (the token count is on the Journey tile and its header, with the hint on how to earn them; the Day Care tile counts the eggs that wait to be hatched).
- **Team and Pokédex are two pages.** The Team has the Pokémon you own (companion, moves, Rare Candies, filter and order); the Pokédex has the species you have seen, the medals, the emblems and the shiny odds. Each has its own filter.
- **Eggs are on the Day Care page**, under the Pokémon that are staying: you choose which to hatch (6 at a time, 2 hours) there, not in the bag. The page stays open while there are eggs, even with nobody left at the Day Care.
- **Unlocking a region takes you there**: the Journey and your place become the new region at once.
- **Day Care at Lv. 100**: the list no longer promises levels it cannot give (the gain is capped at the levels left); at Lv. 100 it says *Max level*.
- **Close is a red X in a red box** on every page.
- **Neutral dark grey instead of the night blue** for the background, the cards and the lines of the whole app (and the WebView behind the page).
- **Overlaps fixed**: the weather box keeps its text and chips inside, the streak tile has two columns in portrait, the focus tile is wider in landscape so the 4 Poké Balls fit, the badges of the Journey sit under their label, and the Team and Pokédex tiles have one fixed height so the list does not jump while you scroll.
- **Portrait**: the page headers fit the screen (Close no longer falls off the edge in the bag and the Journey), the dock has six columns, the bag detail sits right under the items instead of at the bottom, the Team and Pokédex details are smaller, and the Day Care rows fit on three short lines.

## 2.2.3 (2026-12-12)

### Changed
- **The League costs 20 tokens only the first time.** Every other try (after a defeat, or after leaving the fight) costs 1 token, like a rematch, until you win the title. Each region pays the 20 for its own first try, and the price is paid when the fight starts, so only a fight you really start counts as the first try. A save from before this version that has the 8 badges and no title in some region gets 20 tokens back once (up to the cap of 30), for the try that was lost at the full price.

## 2.2.2 (2026-12-12)

### Fixed
- **Walkers in the overworld scenes squashed to nothing when they turned around.** The flip of the facing was part of the same `transform` that moves the sprite, so the transition of 2.2.1 interpolated it from 1 to -1 through 0. The movement now uses the `translate` property and only that is animated; the flip is a plain `transform` that changes at once. Checked on the S8: 600 samples of the walkers, always the same width, with 19 turns.
- **Walking is smooth again.** The two hops per step of 2.2.1 made the walkers look choppy, which felt like lag (the page itself ran at 60 frames a second, but with frames up to 50 ms apart). They glide again; the cost on the S8 stays well under 2.2.0 (about 85% of CPU for the app with the scene running, against 125%, and the rendering process at about 32%, against 86%).

## 2.2.1 (2026-12-12)

### Added
- **Rare Candies from the Pokédex.** Any Pokémon of the team can take Rare Candies from its Pokédex page, with the same quantity picker as the bag (not at Lv. 100, with no candies, or while it is at the Day Care).
- The WebView can be inspected from Chrome on the computer (`chrome://inspect`), to measure where the time goes.

### Fixed
- **The app was heavy on the phone** (it kept about 2.5 CPU cores busy even when idle). The page was composed again at 60 frames a second by the walking animation, and by a bouncing animation on every icon of the collection (1400 of them in the Pokédex). Now the walkers move with `transform` in two hops per step, on the beat of their walking frames; the rings on the water follow the same beat; the collection and the pickers show still icons and skip what is off screen; and nothing animates while the night screen is on. Measured on the S8: the home with an expedition went from about 125% to about 40% of CPU (the idle night screen to about 11%), and the Pokédex from a main thread busy 99.8% of the time to 9%.

## 2.2.0 (2026-12-12)

### Added
- **Day Care.** Up to 6 Pokémon (never the companion, who is also the explorer) stay in a fenced yard with the two old people of Emerald, free, from the Games page. They gain 2 levels an hour for 24 hours at most, at a fixed rate (no care bonus, no Exp Boost), and come back on their own after that. "Recall" lists them with the hours and minutes each has been there and recalls them one by one. A Pokémon at the Day Care cannot fight or be the companion.
- **Eggs.** Every 2 hours at the Day Care each Pokémon has a 50% chance to lay an egg of one of its types (12 at most, counting the ones hatching). The new Eggs tab of the bag puts up to 6 to hatch at once, 2 hours each. The hatchling is of the egg's type and of the generation of the player's place (a random unlocked one with "None"): a base species you do not have first, never a legendary, shiny only by the usual odds, and a Rare Candy when you have them all.
- **Sort and filters in the pickers.** The Pokédex filter is also in the fight team picker and in the Day Care picker, each with its own choices, plus a sort by Pokédex number, level or type (also in the Pokédex team).

### Changed
- The overworld engine of the expedition scene now serves any place, so the Day Care yard reuses it. The yard is drawn with Emerald's Route 117 tiles.

### Removed
- **Safari Zone and Training.** Tokens are now for the Journey and the regions.

## 2.1.0 (2026-12-11)

### Added
- **Rematches.** A new "Rematches" row in the Journey lets you fight again any gym you already beat, and the League once you are the Champion. They cost 1 token each and have no prizes: only the experience of the fight (the whole team gets it, as in every fight). They use the same teams and levels as the first time, and the same items (Hyper Potion, Ether, Revive).

### Changed
- **More experience from expeditions:** a level per hour instead of half a level (12 hours: 12 levels, 18 with the care bonus).
- **The sleep is gone.** There is no sleep button, no "Rest" bar, no tokens from sleeping and no bonus level for 8 hours of rest; the perfect day went with it. The night screen stays (it goes almost black in the night hours of the settings, and a tap lights it up for a minute). At night fullness and happiness fall more slowly, and expeditions can run through the night. Tokens now come from the daily goals (the first time each day), expeditions (one per hour) and focus (one per 4 hours).
- **Training is free and gives only experience.** No more items or type items for wins: with no cost, they would have brought back the endless Rare Candy loop of 2.0.

## 2.0.3 (2026-12-11)

### Changed
- **Team choice for battles, redone.** The trainer no longer takes the top of the screen: a narrow column on the right shows "VS" with the icons and levels of the opponent's Pokémon (a League or rival chain adds the trainer's place, like 2/5), a narrow column on the left lists the Pokémon you picked, in the order you picked them (the first one leads the fight; tap one to drop it), and the middle is all of the region's Pokémon, now in Pokédex order and no longer by level. The list used to show only a row and a half at a time, so it looked like Pokémon were missing; the title now says whose Pokémon can fight ("of Kanto").

## 2.0.2 (2026-12-11)

A review of the whole code base: bugs found and fixed.

### Fixed
- **The Journey could get stuck.** Some route trainers came out with no Pokémon (for example a Steel trainer in Kanto, where no Pokémon had the Steel type in the data), the fight failed and the next gym never opened. Route types are now chosen only among those the region has at least four evolution lines of, and a team that is still short is filled with any Pokémon of the generation. In the generated data Magnemite and Magneton were missing their Steel type, and Togetic, Togekiss, the Ralts line, Cottonee and Whimsicott their Fairy type (the generator did not read the macros that spell them); it does now.
- **The opponents stay in the region.** They no longer evolve into a later generation (Brock's Onix stays Onix), and a Pokémon of another generation in an original team (Gallade in the Hoenn rival) is replaced by one of the region's.
- **The Android Back key** left a fight or a Safari open in memory, and from then on no fight or Safari could be started until the app was restarted. Back now closes them.
- **Closing a fight during the animation of its last turn** no longer drops the result: the badge, the rewards and the loss still count.
- **A save that cannot be read** is no longer overwritten by a new game: a copy is kept (`deskdex.v2.bak`) and the app says so.
- The app no longer stays blank if the system gives back nothing to restore when the activity is recreated.
- The level-up card mixed up several Pokémon that levelled in the same fight, and the home Pokémon jumped when another one levelled.
- The noon rest check took 24 fullness and happiness off a companion that was away on an expedition.
- Winning the raid again gave a second normal copy of the legendary instead of a Rare Candy.
- Training: the type item came whenever the rank was a multiple of 5 (win, lose, win, win earned it again); it now comes every 5 wins.

### Battles
- **Experience from every Pokémon you defeat.** Each opposing Pokémon that faints (trainers, gyms, routes, the League, the rival, the raid, Training) gives experience to *every* Pokémon of the team you picked for the fight, as if it had fought: the whole amount to each, even those that never entered the field or fainted. It follows the games' formula (Generation V onwards), with the base experience of the defeated species (new `x` field in the generated data, from PokeAPI) and its level: a Lv. 100 foe gives a Lv. 5 about 23 levels but a Lv. 99 only 0.16 of a level, and a Lv. 100 gains nothing. The companion's multiplier (care bonus, weather) counts for the whole team and the Exp Boost doubles every level. It is paid after each turn in which a foe fainted (and when you leave early): a Pokémon can level up and evolve in the middle of the fight, which pauses it until the evolution card is closed, unless you already own the next form; the end message lists the levels. It replaces the fixed share of a level per trainer, so a very low level in the team is almost like one Pokémon less.
- Sleep makes the Pokémon lose 1 to 3 turns (it was 0 to 2).
- Struggle has no type (it hits Ghosts and gets no STAB) and costs a quarter of the user's max HP.
- The damage formula rounds `2 × level / 5` down, as the games do (it was up to 17% too high at levels that are not multiples of 5).
- Thunder Wave no longer paralyses a Ground type; accuracy and evasion stages stop at ±6; a Pokémon that has to recharge after a Hyper Beam no longer carries it into the next trainer of the League.

### Other
- README: the token rules are complete, the credits list pret/pokefirered and pret/pokecrystal, and the section about setting it up with an AI tool is gone. Token costs are plural ("20 tokens").
- Tools: a download that fails is retried and then stops the run instead of leaving files out; the generators no longer run with `-I` (it hid packages installed per user, such as Pillow); the badge cache includes the revision; CI also checks `tools/places`.
- Dead code removed (`Source.has`, a list of joined names nobody read, `battleReward().xp`, unused variables) and a few outdated comments fixed.

## 2.0.1 (2026-12-11)

This release includes everything planned for 2.0.0.

### Fixed
- Leaving a fight in the middle of a turn no longer leaves the buttons of the next fight switched off, so moves can be chosen again.

### Battles
- **Move animations**: every turn is played event by event (lunge, projectiles, beams, rain, bursts, flashes, bars going down, KOs, switches) with the Emerald battle particles chosen by type and move category, and about 50 moves with their own animation. A tap on the arena speeds the turn up. The particles come from `tools/make_battle_fx.py` and are not in the repository.

### Balance
- **The Journey is longer and harder.** Gym leaders, the League and the rival fight at the average level of your best six Pokémon *of that region's generation* (never below their original level), evolved to the form they have at that level, with teams of 3 to 6 Pokémon of their type (the same every try). The raid is Lv. 100. The League costs 20 tokens and your team is healed after each Elite Four member.
- **Routes.** Before each gym, before the League and before the raid there is a route with 3 trainers (5 levels below the opponents of the gyms): unlocking it costs 2 tokens, then the fights are free, and the gym only opens once the route is done. A trainer gives a type item. Saves from before this count the routes behind your badges as done.
- **Each region with its own Pokémon.** Gyms, routes, the League, the rival and the raid are fought only with Pokémon of the region's generation, and the opponents' level follows the best six of that generation.
- **No more Everstone.** It piled up and only chose the branch of multiple evolutions, which is now always random among those you do not own. Everstones in the bag become Hyper Potions.
- **Fight items.** Hyper Potion (full HP), Ether (full PP) and Revive (brings back a fainted Pokémon with half its HP) are used in the fights of the Journey, once each per fight, and they take the turn. Leftovers and the Oran Berry are gone; what was in the bag becomes Hyper Potions.
- **No more fainting or health.** The companion never faints, never loses levels, and the health bar is gone; the experience bonus is the average of fullness, happiness and cleanliness. Fainted Pokémon in old saves are back on their feet.
- **Berries and goals.** Expeditions bring a berry every 2 hours. Goals no longer fill fullness or happiness (berries and the doll do that); they still give a token, experience, a berry and an encounter or an item.
- **The "!"** shows up every 30 minutes. The Lv. 50 perk (Insight) now makes a quarter of them at least uncommon.
- Encounter items from levelling up: a quarter of the level in % per type (a sixteenth on automatic growth), Rare Candies included, plus one per type at every evolution and at every new ribbon (Lv. 25, 50, 75, 100).
- Expeditions no longer bring home a Pokémon you already own (same species, form and shiny state): you get a Rare Candy instead. A normal and a shiny of the same species can still both be kept. Extra copies already in a save are turned into Rare Candies once, keeping the best one.
- Exp Boost no longer doubles Rare Candies. Existing Rare Candies in the bag are reset once.
- Why: with a single region unlocked (Kanto) there was an endless loop. Type encounter items gave encounters, duplicate encounters turned into Rare Candies, and the candies (doubled by Exp Boost) gave levels, which gave more type items. Rare Candies could be farmed without limit; that is why the bag's candies are reset once.

### Added
- **All nine generations**: 1025 species, with sprites, icons and data from pokeemerald-expansion
  (Generations I-III use the original Emerald artwork). The 18 types, Fairy included, and the modern
  type chart.
- **Regions and the Journey**: Kanto to Paldea, unlocked step by step: every completed region lets you unlock exactly
  one more (5 tokens). The current region decides the encounters (90% its generation, 10% the other
  unlocked ones, legendaries only from the region). Eight gym leaders in order (3 tokens; 5 Rare
  Candies and 5 type items), the League (20 tokens), the rival rematch (3 tokens) and the Lv. 100
  legendary raid (free until the first win, then 1 token). Team data is stored as codes only.
- **Moves** and a new **battle engine**: damage formula of the main series, stats, STAB, accuracy, PP,
  priority, status conditions, stat stages, recoil, drain and multi-hit moves. A Moves page to
  choose four of the moves a Pokémon can learn at its level. The old type battle is now *Training*.
- **Trainer profile** with a name and an avatar.
- **Player page**: tap your avatar (Games or Journey). Choose the *location*, separate from the Journey region: 90% of the encounters come from its generation, 10% from the other unlocked ones, or pick *None* for every unlocked generation equally (legendaries included). It also lists the gym badges of every region: the real artwork of Kanto, Johto and Hoenn (downloaded from pret) and badges drawn by type for the others.
- **Expeditions have no fixed length**: one tap sends the companion, and you can recall it at any time. Rewards (experience, one item per full hour, a chance of an encounter) grow with the time away, up to 12 hours; under half an hour it brings nothing.
- **Expedition scene**: a piece of the overworld with Pokémon walking around, and wild
  Pokémon that may join every 30 minutes and enter the team when the expedition ends.
- **Places of every region**: each region has its own six scenes (meadow, forest, cave, volcano, tower, sea) and
  names them (Route 1, Mt. Moon, Ilex Forest, Mt. Coronet, Chargestone Cave...). Kanto comes from the real FireRed/LeafGreen
  maps, Hoenn from Emerald, and the other seven regions are drawn by hand with Emerald's metatiles (`tools/places/`, built by
  `tools/make_places.py`), with a colour tint where it helps (snow, ash, autumn, tropical...).
- **Animated scenes**: water, flowers, steam and lava move like they do in the games.
- The explorer's overworld sprite follows its evolution when it evolves while away.
- `python tools/fetch_sprites.py --emerald-only` for the original Emerald artwork, Generations I-III
  and three regions.

### Changed
- The token limit is 30. One token for every hour of expedition, one for every 2 hours of sleep and one for every 4 hours of focus, not necessarily in a row: the time left over is carried to the next expedition, night or focus session.
- The collection is grouped by generation.
- The collection "medals" are now **ribbons**, with a fourth (prismatic) at level 100. The collection has a filter by type, generation and shiny, and a details block.
- Saves from 1.x keep everything and start in Kanto with no badges.

## 1.0.0 (2026-12-09)

### Added
- **Care**: pat the companion, give it a berry, wash it by rubbing the scene, play with the doll,
  daily greeting and mood bubbles. New cleanliness bar.
- **Experience multiplier**: the average of fullness, happiness, cleanliness and health gives +50%
  experience above 75 and half below 25, from every source. The companion gets another +20% when
  the weather favours one of its types. A chip on the companion card shows the current multiplier.
- **Weather**: every one of the 17 types is now favoured by some condition. New conditions: cold
  below 5 °C (Ice, Steel) and wind from 30 km/h (Flying, Dragon). The weather request now also
  asks for the wind speed.
- **Medals** in the collection at level 25, 50 and 100, and **companion perks** unlocked by level
  (affinity, insight, foraging, luck).
- **Expeditions** of 1, 2 or 4 hours, by the companion's main type, with rewards on return.
- **Tokens and games**: one token per daily goal ticked for the first time in a day (max 10);
  **Safari Zone** minigame and **type battle** (Gen III type chart, trainers that grow with your
  streak, 3 against 3 turns, Emerald-style battle screen with back sprites).
- New home layout: companion in the centre, a dock with goals, focus, streak, bag, collection and
  games, and the companion's types shown on the card.
- Emerald icons for goals (the Letter) and for the toy (the Poké Doll).

### Changed
- One font everywhere (Press Start 2P), with the text sizes and layouts adjusted to fit.
- The sleep button is now an icon in the top right corner of the companion card.
- The breathing animation stretches once per cycle and more gently.
- Slim scrollbars in the app palette instead of the grey system ones.
- Bag grid and battle team picker reworked for the new font (the type badges sit in a right column).
- The old "cleanliness below 20 halves growth" rule is replaced by the experience multiplier.

### Removed
- "Base shiny odds" is no longer a setting (the base stays at 2%, plus the streak and perk bonuses).
