# Changelog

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
